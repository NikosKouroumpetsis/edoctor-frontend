import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { tillBranchesQuery } from '$modules/till/api/branches';
import { readTillWebEcrFailure, type TillWebEcrFailure } from '$modules/till/api/failure';
import {
	registerTillWebEcrTerminal,
	tillWebEcrDoctorTerminalsQuery,
	tillWebEcrRoutesQuery,
	tillWebEcrTerminalQuery,
	updateTillWebEcrTerminal,
	type TillWebEcrChange,
	type TillWebEcrRegistration,
	type TillWebEcrTerminalFacts
} from '$modules/till/api/webecr';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import { tillSeriesOfficeOf } from '$modules/till/lib/series';
import { tillWebEcrAcquirerName } from '$modules/till/lib/terminals';
import {
	tillWebEcrBankChoices,
	tillWebEcrCorrection,
	tillWebEcrDuplicate,
	tillWebEcrExistsText,
	tillWebEcrNameOf,
	tillWebEcrNameTyped,
	tillWebEcrRouteOf,
	tillWebEcrTidProblem,
	tillWebEcrTidProblemText,
	tillWebEcrTidTyped,
	type TillWebEcrTidProblem
} from '$modules/till/lib/webecr';
import type { TillWebEcrLinks } from '../types';
import { refreshAfterWebEcrWrite } from './refresh';

/** The server's own word of the TID as it was sent, until it is written again: a problem, or «υπάρχει ήδη». */
type Refused = {
	bank: string | null;
	tid: string;
	problem: TillWebEcrTidProblem | 'exists';
};

// 🔴 D-W62-30: the server's refusals that belong under the TID's field (its four codes, and the same terminal twice).
const SERVER_TID: Partial<Record<TillWebEcrFailure, Refused['problem']>> = {
	'tid-required': 'required',
	'tid-spaces': 'spaces',
	'tid-characters': 'characters',
	'tid-length': 'length',
	exists: 'exists'
};

/** Where Step 1 / the correction stands: its reads on their way, one without an answer, an office without a till, or the form. */
export type TillWebEcrDetailsView = 'loading' | 'failed' | 'no-till' | 'form';

/**
 * Wave 6.2 · screen 122, Step 1 «Νέο τερματικό WebECR» and «Διόρθωση στοιχείων» (U-292; D-W62-30, 31, 32, 3A; `sale.js`
 * `tmEcrPage` new / edit, `tmTidErr`, `q-tmecrsave`): the bank (the server's routed banks, its network sent with it), the
 * TID as written, and for a new one its name.
 * - New: its office is 121's (`?office=<id>`, 102's rule); an office without a till has none (102's note). «Συνέχεια» ⇒
 *   `POST` ⇒ Step 2 of the new terminal (the page leaves the history: «πίσω» never registers it again).
 * - Correction: only while it waits for its code (an activated one goes to its page); «Αποθήκευση» sends ONLY what changed
 *   ⇒ «Αποθηκεύτηκε.» ⇒ its «Ενεργοποίηση» again (the prototype's).
 * - Every problem under its field: the bank, the four of the TID (at once, and as the server's `WEBECR_TID_*`), «Αυτό το
 *   τερματικό υπάρχει ήδη: «{όνομα}».» (the doctor's own list names it, before the press and after the server's 409).
 *   Any other refusal in a toast, never the server's words. The values live in these runes only.
 */
export function useTillWebEcrDetails(options: {
	locale: () => SupportedLocale;
	/** The terminal it corrects; `null` a new one. */
	terminalId: () => string | null;
	officeId: () => string | null;
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	readOnly: () => boolean;
	links: () => TillWebEcrLinks;
	onRetryPlaces: () => void;
	/** Step 1 made a terminal: its Step 2 follows. */
	onMade?: (terminalId: string) => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const isNew = $derived(options.terminalId() === null);

	const branchesRead = createQuery(() => ({ ...tillBranchesQuery(), enabled: browser && isNew }));
	const routesRead = createQuery(() => ({ ...tillWebEcrRoutesQuery(), enabled: browser }));
	const listRead = createQuery(() => ({ ...tillWebEcrDoctorTerminalsQuery(), enabled: browser }));
	const terminalRead = createQuery(() => ({
		...tillWebEcrTerminalQuery(options.terminalId() ?? ''),
		enabled: browser && !isNew
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const branches = $derived({
		data: branchesRead.data,
		isError: branchesRead.isError,
		error: branchesRead.error
	});
	const routes = $derived({ data: routesRead.data, error: routesRead.error });
	const list = $derived({ data: listRead.data, error: listRead.error });
	const terminal = $derived({
		data: terminalRead.data,
		error: terminalRead.error,
		isSuccess: terminalRead.isSuccess
	});

	const offices = $derived.by(() => {
		const places = options.places();
		return places && branches.data ? joinTillOffices(places, branches.data) : null;
	});
	const office = $derived(offices ? tillSeriesOfficeOf(options.officeId(), offices) : null);

	const view = $derived.by((): TillWebEcrDetailsView => {
		const reads = [routes, list, ...(isNew ? [] : [terminal])];
		if (isNew) {
			if (options.placesFailed() || (branches.data === undefined && branches.isError)) {
				return 'failed';
			}
			if (!offices) return 'loading';
			if (!office) return 'failed';
			if (!office.branch) return 'no-till';
		}
		if (reads.every((read) => read.data !== undefined && read.data !== null)) return 'form';
		return reads.some((read) => read.data === undefined && read.error) ? 'failed' : 'loading';
	});

	// The page leaves once: a terminal that is gone (121), or one activated meanwhile (its page: nothing to correct).
	let leaving = false;
	function leave(to: string) {
		if (leaving) return;
		leaving = true;
		// The address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(to, { replaceState: true });
	}
	$effect(() => {
		if (isNew) return;
		const id = options.terminalId() ?? '';
		const gone =
			(terminal.error instanceof ApiError && terminal.error.status === 404) ||
			(terminal.isSuccess && terminal.data === null);
		const activated = terminal.data ? terminal.data.state !== 'waiting' : false;
		if (!gone && !activated) return;
		const links = untrack(() => options.links());
		const officeId = untrack(() => options.officeId());
		untrack(() => leave(gone ? links.terminals(officeId) : links.terminal(id, officeId)));
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [branches.error, routes.error, list.error, terminal.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	// What the doctor chose or typed; until then a correction's values ARE the terminal's.
	let bankChosen = $state<string | null>(null);
	let tidTyped = $state<string | null>(null);
	let name = $state('');
	let tried = $state(false);
	let picking = $state(false);
	let refused = $state<Refused | null>(null);

	const saved = $derived<TillWebEcrTerminalFacts | null>(isNew ? null : (terminal.data ?? null));
	const routed = $derived(routes.data ?? []);
	// The pair a write sends: the bank chosen now (a correction keeps its own when the bank did not change).
	const chosen = $derived(tillWebEcrRouteOf(routed, bankChosen));
	const bank = $derived(chosen?.acquirer ?? saved?.acquirer ?? null);
	const tid = $derived(tidTyped ?? saved?.tid ?? '');
	const route = $derived(chosen ?? (isNew ? null : tillWebEcrRouteOf(routed, bank)));
	const identity = $derived(
		route ??
			(saved && saved.nsp && saved.acquirer ? { nsp: saved.nsp, acquirer: saved.acquirer } : null)
	);
	const duplicate = $derived(
		tillWebEcrDuplicate(list.data ?? [], identity, tid, options.terminalId())
	);
	const bankMissing = $derived(tried && bank === null);
	const tidProblem = $derived.by((): TillWebEcrTidProblem | 'exists' | null => {
		const written = tid.trim();
		if (refused && refused.bank === bank && refused.tid === written) return refused.problem;
		if (!tried) return null;
		return tillWebEcrTidProblem(tid) ?? (duplicate ? 'exists' : null);
	});
	const change = $derived<TillWebEcrChange | null>(
		saved ? tillWebEcrCorrection(saved, chosen, tid) : null
	);

	const creator = createMutation<TillWebEcrTerminalFacts | null, unknown, TillWebEcrRegistration>(
		() => ({
			networkMode: 'always' as const,
			mutationFn: (registration) => registerTillWebEcrTerminal(registration)
		})
	);
	const updater = createMutation<TillWebEcrTerminalFacts | null, unknown, TillWebEcrChange>(() => ({
		networkMode: 'always' as const,
		mutationFn: (next) => updateTillWebEcrTerminal(options.terminalId() ?? '', next)
	}));

	/** A refusal: the TID's own under its field, the same terminal named from the doctor's list, anything else a toast. */
	async function refuse(error: unknown, sent: Omit<Refused, 'problem'>) {
		const reason = readTillWebEcrFailure(error);
		const locale = options.locale();
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'rate-limited') {
			toasts?.show({ message: tillWriteFailureText('rate-limited', locale) });
			return;
		}
		await refreshAfterWebEcrWrite(client, options.onWrite);
		const problem = SERVER_TID[reason];
		if (problem) {
			refused = { ...sent, problem };
			return;
		}
		toasts?.show({ message: tillWriteFailureText('unknown', locale) });
	}

	return {
		get view() {
			return view;
		},
		get isNew() {
			return isNew;
		},
		/** The office a new terminal is for (`null` while read). */
		get office() {
			return office;
		},
		/** The terminal a correction is of (`null` new, or while read). */
		get terminal() {
			return saved;
		},
		/** «Τράπεζα του τερματικού»: the routed banks by name, the chosen one, its name (`null` none yet). */
		get bankChoices() {
			return tillWebEcrBankChoices(routed, options.locale());
		},
		get bank() {
			return bank;
		},
		get bankName() {
			return bank === null ? null : tillWebEcrAcquirerName(bank, options.locale());
		},
		get picking() {
			return picking;
		},
		get tid() {
			return tid;
		},
		get name() {
			return name;
		},
		/** «Διαλέξτε την τράπεζα του τερματικού.» (`null` none). */
		get bankError() {
			return bankMissing ? m.till_webecr_bank_required({}, { locale: options.locale() }) : null;
		},
		/** The TID's problem in the page's words (`null` none). */
		get tidError() {
			const locale = options.locale();
			if (tidProblem === null) return null;
			return tidProblem === 'exists'
				? tillWebEcrExistsText(duplicate, tid, locale)
				: tillWebEcrTidProblemText(tidProblem, locale);
		},
		/** «Αποθήκευση» of a correction lights up with a change; «Συνέχεια» always. */
		get changed() {
			return isNew || change !== null;
		},
		get saving() {
			return creator.isPending || updater.isPending;
		},
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (branchesRead.isError) void branchesRead.refetch();
			if (routesRead.isError) void routesRead.refetch();
			if (listRead.isError) void listRead.refetch();
			if (terminalRead.isError) void terminalRead.refetch();
		},
		openBanks(next: boolean) {
			picking = next && !options.readOnly();
		},
		pickBank(value: string) {
			if (options.readOnly() || !tillWebEcrRouteOf(routed, value)) return;
			bankChosen = value;
		},
		typeTid(raw: string) {
			if (options.readOnly()) return;
			tidTyped = tillWebEcrTidTyped(raw);
		},
		typeName(raw: string) {
			if (options.readOnly()) return;
			name = tillWebEcrNameTyped(raw);
		},
		/** «Άκυρο» (and «‹»): a new one back to 121, a correction back to its «Ενεργοποίηση» — nothing sent. */
		cancel() {
			const links = options.links();
			const id = options.terminalId();
			leave(
				id === null ? links.terminals(options.officeId()) : links.activate(id, options.officeId())
			);
		},
		/** «Συνέχεια» / «Αποθήκευση»: nothing while a field is wrong; else the write, then Step 2. */
		async save() {
			if (creator.isPending || updater.isPending || options.readOnly() || view !== 'form') return;
			tried = true;
			const written = tid.trim();
			if (bank === null || tillWebEcrTidProblem(tid) !== null || duplicate) return;
			if (refused && refused.bank === bank && refused.tid === written) return;
			const sent = { bank, tid: written };
			const links = options.links();
			const officeId = options.officeId();
			if (isNew) {
				if (!route || !office?.branch) return;
				let made: TillWebEcrTerminalFacts | null;
				try {
					made = await creator.mutateAsync({
						officeId: office.id,
						route,
						tid: written,
						name: tillWebEcrNameOf(name)
					});
				} catch (error) {
					await refuse(error, sent);
					return;
				}
				await refreshAfterWebEcrWrite(client, options.onWrite);
				if (!made) {
					leave(links.terminals(officeId ?? office.id));
					return;
				}
				options.onMade?.(made.id);
				leave(links.activate(made.id, officeId ?? office.id));
				return;
			}
			const id = options.terminalId();
			if (id === null || change === null) return;
			try {
				await updater.mutateAsync(change);
			} catch (error) {
				await refuse(error, sent);
				return;
			}
			await refreshAfterWebEcrWrite(client, options.onWrite);
			toasts?.show({ message: m.doctor_photos_saved({}, { locale: options.locale() }) });
			leave(links.activate(id, officeId));
		}
	};
}

export type TillWebEcrDetails = ReturnType<typeof useTillWebEcrDetails>;
