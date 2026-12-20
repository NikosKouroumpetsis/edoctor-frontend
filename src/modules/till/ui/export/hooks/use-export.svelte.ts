import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { msUntilNextPlatformDay } from '$shared/lib/format-day-time';
import { ApiError } from '$shared/lib/http';
import { saveFile } from '$shared/lib/save-file';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	downloadTillExportPdf,
	saveTillExportAutoMonthly,
	saveTillExportEmail,
	sendTillExport,
	tillExportPreviewQuery,
	tillExportSendsQuery,
	tillExportSettingsQuery
} from '$modules/till/api/accountant-export';
import { readTillWriteFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillReadinessOfficesQuery } from '$modules/till/api/readiness';
import { tillReportQuery } from '$modules/till/api/reports';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	tillExportEmailProblem,
	tillExportFailure,
	tillExportInstantOf,
	tillExportIsEmpty,
	tillExportNoteOf,
	tillExportPdfName,
	tillExportPeriodOf,
	tillExportPeriods,
	tillExportQueryOf,
	tillExportSentAt,
	tillExportStart,
	tillExportSummarySpan,
	tillExportDefault,
	type TillExportAddress,
	type TillExportDone,
	type TillExportKind
} from '$modules/till/lib/export';
import { tillHomeDay, tillHomeOffices } from '$modules/till/lib/home';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import { tillReportOfficeOf } from '$modules/till/lib/reports';

/** What 138 draws: its wait, a read that got no answer, or the page. */
export type TillExportView = 'loading' | 'failed' | 'ready';

/** «Τι θα πάρει»: its wait (no count), «Καμία απόδειξη», or the period's contents. */
export type TillExportWhat = 'loading' | 'empty' | 'ready';

/** 🔴 D-W64-96: the window that is open — the accountant's email, or «Αποστολή στον λογιστή;» (`null` none). */
export type TillExportSheet = 'email' | 'confirm' | null;

/** What a press ended in: done, refused (its words said), or skipped (another on its way). */
type Press = 'done' | 'refused' | 'skipped';

// 🔴 D-W64-92 / D-W64-93 (`w64-b9` §8): the server's words of a refusal that the page answers in its own way.
const EMAIL_MISSING = 'ACCOUNTANT_EMAIL_MISSING';
const TOO_LARGE = 'ACCOUNTANT_EXPORT_TOO_LARGE';
const says = (error: unknown, word: string) =>
	error instanceof ApiError &&
	error.status === 422 &&
	(error.errorCode === word || error.message.includes(word));

/**
 * Wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» (D-W64-91 … 97; `review/wave6/docs.js` `expPage`, `expSheet`):
 * - the period the address names (137's month, 136's link), else the previous whole month (D-W64-96); then the page's
 *   memory alone — «Μήνας · Τρίμηνο · Έτος», the row chosen, «Παλαιότεροι μήνες», the office;
 * - 🔴 D-W64-95: the rows' counts and money from ONE summary of 137 by month (every row of the three kinds, summed here),
 *   «Στάλθηκε στις» from the history; «Τι θα πάρει» from the preview of the period chosen (again for each period / office);
 * - 🔴 D-W64-92: the accountant ONLY masked; the email's window checks its form here and the server checks it again;
 *   «Κάθε μήνα αυτόματα» writes at once ⇒ «Αποθηκεύτηκε.»;
 * - 🔴 D-W64-93: «Αποστολή στον λογιστή» asks first (the masked address, an optional note ≤ 500); without an email it asks
 *   the email first and goes on; ONE send a press ⇒ «Στάλθηκε στον λογιστή» and the history read again;
 * - 🔴 D-W64-91 «Λήψη PDF»: «Ετοιμάζεται το PDF…», ONE download a press with the server's name (131's way);
 * - 🔴 D-W64-97: an ended licence downloads, sends and sets as an active one — only the note above says it.
 */
export function useTillExport(options: {
	locale: () => SupportedLocale;
	address: () => TillExportAddress;
	places: () => readonly TillOfficePlace[] | null;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const words = () => ({ locale: options.locale() });
	const say = (message: string) => toasts?.show({ message });

	let now = $state(readServerNow());
	// S-34.1: the day turns at the platform's midnight (what «έως σήμερα» means with it); the chosen row stays.
	$effect(() => {
		const timer = setTimeout(() => (now = readServerNow()), msUntilNextPlatformDay(now));
		return () => clearTimeout(timer);
	});
	const today = $derived(tillHomeDay(now));

	// The address is read once, as the page opens (D-W64-96); the choices after it are the page's memory alone.
	const opened = untrack(() => ({
		start: tillExportStart(options.address(), tillHomeDay(now)),
		office: tillReportOfficeOf(options.address().officeId)
	}));
	let kind = $state<TillExportKind>(opened.start.kind);
	let key = $state(opened.start.key);
	let more = $state(opened.start.more);
	let officeId = $state<string | null>(opened.office);
	let sheet = $state<TillExportSheet>(null);
	let then = $state<'send' | null>(null);
	let draft = $state('');
	let draftFailed = $state(false);
	let note = $state('');
	let done = $state<TillExportDone | null>(null);
	let downloading = $state(false);
	// 🔴 D-W64-94: the switch shows what was asked while its write is on its way (128's way).
	let asked = $state<boolean | null>(null);

	const readiness = createQuery(() => ({ ...tillReadinessOfficesQuery(), enabled: browser }));
	const facts = $derived({ data: readiness.data, isError: readiness.isError });
	const offices = $derived.by(() => {
		const places = options.places();
		return places && facts.data ? tillHomeOffices(places, facts.data.offices) : null;
	});
	const many = $derived((offices?.length ?? 0) > 1);
	// An office of the address that is none of the doctor's offices with a till counts for nothing (137's way).
	const chosen = $derived.by(() => {
		if (officeId === null) return null;
		if (offices === null) return officeId;
		return offices.some((office) => office.id === officeId) ? officeId : null;
	});
	const ready = $derived(officeId === null || offices !== null || facts.isError);

	const periods = $derived(tillExportPeriods(kind, today, more));
	const period = $derived(tillExportPeriodOf(kind, key, today));
	const query = $derived(tillExportQueryOf(period, chosen));
	const span = $derived(tillExportSummarySpan(today));

	const summaryRead = createQuery(() => ({
		...tillReportQuery({
			from: span.from,
			to: span.to,
			unit: 'month',
			officeId: chosen,
			compare: null
		}),
		enabled: browser && ready
	}));
	const settingsRead = createQuery(() => ({ ...tillExportSettingsQuery(), enabled: browser }));
	const sendsRead = createQuery(() => ({ ...tillExportSendsQuery(), enabled: browser }));
	const previewRead = createQuery(() => ({
		...tillExportPreviewQuery(query),
		enabled: browser && ready
	}));
	// 🔴 Every read's `data`, `isError` and `error` are READ every time, never behind a `&&` (the `use-today` way).
	const reads = $derived({
		summary: { data: summaryRead.data, isError: summaryRead.isError, error: summaryRead.error },
		settings: { data: settingsRead.data, isError: settingsRead.isError, error: settingsRead.error },
		sends: { data: sendsRead.data, isError: sendsRead.isError, error: sendsRead.error },
		preview: { data: previewRead.data, isError: previewRead.isError, error: previewRead.error }
	});

	const view = $derived.by((): TillExportView => {
		const all = [reads.summary, reads.settings, reads.sends, reads.preview];
		if (all.some((read) => read.isError && read.data === undefined)) return 'failed';
		if ([reads.summary, reads.settings, reads.sends].some((read) => read.data === undefined))
			return 'loading';
		return 'ready';
	});
	const what = $derived.by((): TillExportWhat => {
		const preview = reads.preview.data;
		if (preview === undefined) return 'loading';
		return tillExportIsEmpty(preview) ? 'empty' : 'ready';
	});

	// One refusal of the session ends it once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [
			reads.summary.error,
			reads.settings.error,
			reads.sends.error,
			reads.preview.error
		].find((entry) => entry instanceof ApiError && entry.status === 401);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const settings = $derived(reads.settings.data ?? null);
	const email = $derived(settings?.emailMasked ?? null);
	const auto = $derived(asked ?? settings?.autoMonthly ?? false);
	const sends = $derived(reads.sends.data ?? []);
	const failure = $derived(tillExportFailure(sends));
	// 🔴 D-W64-96 (`docs.js` `acts`): «Ξανά αποστολή» once this very period went out, until the note of a send shows.
	const sentBefore = $derived(
		(reads.preview.data?.sentAt ?? tillExportSentAt(period, sends, chosen)) !== null
	);

	const emailSaver = createMutation<
		Awaited<ReturnType<typeof saveTillExportEmail>>,
		unknown,
		string
	>(() => ({ networkMode: 'always' as const, mutationFn: (typed) => saveTillExportEmail(typed) }));
	const autoSaver = createMutation<
		Awaited<ReturnType<typeof saveTillExportAutoMonthly>>,
		unknown,
		boolean
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: (next) => saveTillExportAutoMonthly(next)
	}));
	const sender = createMutation<
		Awaited<ReturnType<typeof sendTillExport>>,
		unknown,
		{ query: typeof query; note: string | null }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: (input) => sendTillExport(input.query, input.note)
	}));

	/** The accountant and the history read again (a write of one makes both old), and the period's «Στάλθηκε». */
	async function refresh(): Promise<void> {
		await Promise.all([
			client.invalidateQueries({ queryKey: tillQueryKeys.exportAccountant() }),
			client.invalidateQueries({ queryKey: [...tillQueryKeys.documents(), 'export'] })
		]);
	}

	/**
	 * A refused write or download — the session's end ends it; too many says its bound; a period too large for one PDF says
	 * so; anything else says what was not done (the application's words: the change, the send, the PDF).
	 */
	function refuse(error: unknown, what: 'save' | 'send' | 'pdf'): Press {
		const reason = readTillWriteFailure(error);
		if (reason === 'session') {
			session?.expire({});
			return 'refused';
		}
		if (says(error, TOO_LARGE)) {
			say(m.till_export_too_large({}, words()));
			return 'refused';
		}
		if (reason === 'rate-limited') {
			say(tillWriteFailureText('rate-limited', options.locale()));
			return 'refused';
		}
		say(
			what === 'send'
				? m.till_export_send_failed({}, words())
				: what === 'pdf'
					? m.till_export_pdf_failed({}, words())
					: m.till_export_save_failed({}, words())
		);
		return 'refused';
	}

	/** «Αποθήκευση» of the accountant's window (and «… και συνέχεια»: the question of the send right after). */
	async function saveEmail(): Promise<Press> {
		if (emailSaver.isPending) return 'skipped';
		if (tillExportEmailProblem(draft)) {
			draftFailed = true;
			return 'refused';
		}
		try {
			await emailSaver.mutateAsync(draft.trim());
		} catch (error) {
			// 🔴 D-W64-92: the server's check of the form (422) — the window's words, the window stays.
			if (error instanceof ApiError && error.status === 422) {
				draftFailed = true;
				return 'refused';
			}
			return refuse(error, 'save');
		}
		await refresh();
		say(m.doctor_photos_saved({}, words()));
		draft = '';
		draftFailed = false;
		sheet = then === 'send' ? 'confirm' : null;
		then = null;
		return 'done';
	}

	return {
		get view() {
			return view;
		},
		get what() {
			return what;
		},
		get today() {
			return today;
		},
		get readOnly() {
			return readOnly;
		},
		/** The ended licence's last day (`null` none). */
		get endsAt() {
			return standing?.till.endsAt ?? null;
		},
		get kind() {
			return kind;
		},
		get more() {
			return more;
		},
		/** The rows of the kind (the summary by month: `null` on its way). */
		get periods() {
			return periods;
		},
		get period() {
			return period;
		},
		/** 137's ONE summary by month of every row (`null` on its way). */
		get summary() {
			return reads.summary.data ?? null;
		},
		get preview() {
			return reads.preview.data ?? null;
		},
		get sends() {
			return sends;
		},
		/** 🔴 D-W64-96: the send that did not reach the accountant and was not sent again (`null` none). */
		get failure() {
			return failure;
		},
		get done() {
			return done;
		},
		/** 🔴 U-169: the accountant ONLY masked (`null` none yet). */
		get email() {
			return email;
		},
		get auto() {
			return auto;
		},
		get sentBefore() {
			return sentBefore;
		},
		get offices() {
			return offices;
		},
		get many() {
			return many;
		},
		/** The office the export keeps (`null` every office). */
		get office() {
			return chosen;
		},
		get sheet() {
			return sheet;
		},
		get then() {
			return then;
		},
		get draft() {
			return draft;
		},
		get draftFailed() {
			return draftFailed;
		},
		get note() {
			return note;
		},
		get downloading() {
			return downloading;
		},
		get sending() {
			return sender.isPending;
		},
		get savingEmail() {
			return emailSaver.isPending;
		},
		/** 🔴 D-W64-96 (`docs.js` `z-xt`): a kind opens on its previous whole period; the note of a send goes. */
		chooseKind(next: TillExportKind) {
			if (next === kind) return;
			kind = next;
			key = tillExportDefault(next, today).key;
			done = null;
		},
		/** 🔴 D-W64-96 (`docs.js` `z-xpick`): one row; the note of a send goes. */
		pick(next: string) {
			if (next === key) return;
			key = next;
			done = null;
		},
		/** «Παλαιότεροι / Λιγότεροι μήνες» (`docs.js` `z-xmore`). */
		toggleMore() {
			more = !more;
		},
		/** 🔴 D-W64-8D: «Ιατρείο» — one office, or every office (`null`). */
		pickOffice(id: string | null) {
			officeId = id;
			done = null;
		},
		/** «Αλλαγή» / «Προσθήκη» (`docs.js` `z-xemail`): the accountant's window, empty. */
		openEmail() {
			sheet = 'email';
			then = null;
			draft = '';
			draftFailed = false;
		},
		setDraft(value: string) {
			draft = value;
			draftFailed = false;
		},
		setNote(value: string) {
			note = value;
		},
		closeSheet() {
			sheet = null;
			then = null;
			draftFailed = false;
		},
		saveEmail,
		/**
		 * 🔴 D-W64-94 (`docs.js` `z-xauto`): «Κάθε μήνα αυτόματα» — ONE write a press ⇒ «Αποθηκεύτηκε.»; without an email the
		 * server refuses it (422) and the accountant's window opens.
		 */
		async toggleAuto(): Promise<Press> {
			if (autoSaver.isPending) return 'skipped';
			const next = !auto;
			asked = next;
			try {
				await autoSaver.mutateAsync(next);
			} catch (error) {
				asked = null;
				if (says(error, EMAIL_MISSING)) {
					sheet = 'email';
					draft = '';
					draftFailed = false;
					return 'refused';
				}
				return refuse(error, 'save');
			}
			await refresh();
			asked = null;
			say(m.doctor_photos_saved({}, words()));
			return 'done';
		},
		/** 🔴 D-W64-93 (`docs.js` `z-xsend`): the question first — or, without an email, the email first and then it. */
		askSend() {
			draftFailed = false;
			if (email) {
				sheet = 'confirm';
				then = null;
				return;
			}
			sheet = 'email';
			then = 'send';
			draft = '';
		},
		/**
		 * 🔴 D-W64-93 (`docs.js` `z-xgo`): «Αποστολή» — ONE send of the period chosen with its note; then «Στάλθηκε στον
		 * λογιστή» and the history read again. Without an email the server refuses it and the accountant's window opens.
		 */
		async send(): Promise<Press> {
			if (sender.isPending) return 'skipped';
			try {
				const sent = await sender.mutateAsync({ query, note: tillExportNoteOf(note) });
				done = {
					from: sent?.from ?? period.from,
					to: sent?.to ?? period.to,
					sentAt: sent?.sentAt ?? tillExportInstantOf(readServerNow()),
					recipientMasked: sent?.recipientMasked ?? email ?? '•••'
				};
			} catch (error) {
				if (says(error, EMAIL_MISSING)) {
					sheet = 'email';
					then = 'send';
					draft = '';
					return 'refused';
				}
				return refuse(error, 'send');
			}
			sheet = null;
			note = '';
			await refresh();
			return 'done';
		},
		/**
		 * 🔴 D-W64-91 · D-W64-96 (`docs.js` `z-xpdfdl`, 131's way): «Λήψη PDF» — «Ετοιμάζεται το PDF…», ONE download a press
		 * (a second while it runs is none), handed to the browser with the server's name (its own rule when the browser may
		 * not read it).
		 */
		async download(): Promise<Press> {
			if (downloading) return 'skipped';
			downloading = true;
			const asking = query;
			try {
				const file = await downloadTillExportPdf(asking);
				saveFile(file.blob, file.fileName ?? tillExportPdfName(asking, options.locale()));
				return 'done';
			} catch (error) {
				return refuse(error, 'pdf');
			} finally {
				downloading = false;
			}
		},
		/** The reads that got no answer, asked again (the page's «Δοκιμάστε ξανά»). */
		retry() {
			for (const read of [summaryRead, settingsRead, sendsRead, previewRead]) {
				if (read.isError) void read.refetch();
			}
		}
	};
}

export type TillExport = ReturnType<typeof useTillExport>;
