import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { msUntilNextPlatformDay } from '$shared/lib/format-day-time';
import { ApiError } from '$shared/lib/http';
import { readServerNow } from '$shared/lib/server-clock';
import { personalQueryMeta } from '$shared/query';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	abandonTillSaleCart,
	addTillSaleLine,
	addTillSaleServiceLine,
	answerTillSaleTax,
	changeTillSaleLine,
	removeTillSaleLine,
	setTillSaleCounterpart,
	setTillSalePatient,
	setTillSaleQuantity,
	setTillSaleSeries,
	tillSaleCartQuery,
	writeTillSaleNote,
	type TillSaleCart,
	type TillSaleCounterpartChoice,
	type TillSaleLineChange,
	type TillSaleNewLine,
	type TillSalePatientKey,
	type TillSaleServiceLine,
	type TillSaleTaxAnswer
} from '$modules/till/api/cart';
import {
	isTillRegistryReceiptRefusal,
	readTillCustomerHolder,
	readTillSaleFailure,
	type TillSaleFailure
} from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillAccountBlockQuery } from '$modules/till/api/provider';
import { tillReadinessOfficesQuery } from '$modules/till/api/readiness';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillHomeDay, tillHomeOffices, tillHomeProviderNeedsCheck } from '$modules/till/lib/home';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import {
	tillSaleHeadLine,
	tillSaleLineOfItem,
	tillSaleNextQuantity,
	tillSaleNoteOf,
	tillSaleNoteTyped
} from '$modules/till/lib/sale';
import {
	tillSaleBusinessWrite,
	tillSaleCustomerDone,
	tillSalePatientWrite
} from '$modules/till/lib/sale-customer';
import { tillSaleMissingServices } from '$modules/till/lib/sale-appointment';
import { tillSaleSeriesDone } from '$modules/till/lib/sale-series';
import { tillSaleTaxAnswerOf } from '$modules/till/lib/sale-taxes';
import type { TillSaleLinks } from '../types';

export type TillSaleView = 'loading' | 'failed' | 'ready';

type TillSaleWrite =
	| { kind: 'add'; line: TillSaleNewLine; version: number }
	| { kind: 'service'; line: TillSaleServiceLine; version: number }
	| { kind: 'quantity'; line: number; quantity: number; version: number }
	| { kind: 'line'; line: number; change: TillSaleLineChange; version: number }
	| { kind: 'remove'; line: number; version: number }
	| { kind: 'note'; notes: string | null; version: number }
	| { kind: 'series'; seriesId: string; version: number }
	| { kind: 'tax'; taxId: string; proceed: TillSaleTaxAnswer; version: number }
	| {
			kind: 'patient';
			patient: TillSalePatientKey | null;
			seriesId: string | null;
			version: number;
	  }
	| {
			kind: 'counterpart';
			choice: TillSaleCounterpartChoice;
			seriesId: string | null;
			version: number;
	  }
	| { kind: 'abandon'; version: number };

export type TillSaleOutcome = 'done' | 'skipped' | TillSaleFailure;

/** 🔴 D-W62-AA · D-W62-AB: a choice of 111 — written (or the same: nothing written), refused, or the doctor's holder. */
export type TillSaleCustomerOutcome =
	| 'done'
	| 'failed'
	| 'expired'
	| { traderId: string; archived: boolean };

/** One write sent to the server — the whole receipt back (`null`: none, an abandon). */
function send(cartId: string, write: TillSaleWrite): Promise<TillSaleCart | null> {
	switch (write.kind) {
		case 'add':
			return addTillSaleLine(cartId, write.line, write.version);
		case 'service':
			return addTillSaleServiceLine(cartId, write.line, write.version);
		case 'quantity':
			return setTillSaleQuantity(cartId, write.line, write.quantity, write.version);
		case 'line':
			return changeTillSaleLine(cartId, write.line, write.change, write.version);
		case 'remove':
			return removeTillSaleLine(cartId, write.line, write.version);
		case 'note':
			return writeTillSaleNote(cartId, write.notes, write.version);
		case 'series':
			return setTillSaleSeries(cartId, write.seriesId, write.version);
		case 'tax':
			return answerTillSaleTax(cartId, write.taxId, write.proceed, write.version);
		case 'patient':
			return setTillSalePatient(cartId, write.patient, write.seriesId, write.version);
		case 'counterpart':
			return setTillSaleCounterpart(cartId, write.choice, write.seriesId, write.version);
		default:
			return abandonTillSaleCart(cartId, write.version).then(() => null);
	}
}

const SILENT: readonly TillSaleOutcome[] = ['done', 'skipped', 'changed', 'session', 'gone'];

/**
 * Screen 107 «Νέα απόδειξη» (D-W62-66 … 6B): ONE open receipt by its id — 🔴 D-W62-67 reads only on opening (a receipt no
 * longer open and an ended licence ⇒ «Ταμείο»); 🔴 D-W62-69 one writer, each write after the one before with the version of
 * the last answer, a 409 read again with no word and what waited dropped; «−» on 1 removes, «Τέλος», «Ακύρωση» (U-255).
 */
export function useTillSale(options: {
	locale: () => SupportedLocale;
	cartId: () => string;
	places: () => readonly TillOfficePlace[] | null;
	links: () => TillSaleLinks;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);

	let now = $state(readServerNow());
	$effect(() => {
		const timer = setTimeout(() => (now = readServerNow()), msUntilNextPlatformDay(now));
		return () => clearTimeout(timer);
	});
	const day = $derived(tillHomeDay(now));

	const cartRead = createQuery(() => ({
		...tillSaleCartQuery(options.cartId()),
		enabled: browser && !readOnly
	}));
	const readinessRead = createQuery(() => ({
		...tillReadinessOfficesQuery(),
		enabled: browser && !readOnly
	}));
	const reads = $derived({
		cart: { data: cartRead.data, error: cartRead.error, isSuccess: cartRead.isSuccess },
		readiness: { data: readinessRead.data }
	});
	const cart = $derived(reads.cart.data ?? null);
	// 🔴 w64-w6c (D-W64-6H): the account the provider blocks (the receipt's readiness, or its `ACCOUNT_BLOCKED`) — its
	// reason and since when read from the bundle, only then; a block not read yet, or of no reason, is «anything else».
	const accountBlocked = $derived(
		(cart?.accountBlocked ?? false) || (cart?.blockers.includes('ACCOUNT_BLOCKED') ?? false)
	);
	const blockRead = createQuery(() => ({
		...tillAccountBlockQuery(cart?.officeId ?? null),
		enabled: browser && !readOnly && accountBlocked
	}));
	const block = $derived(
		accountBlocked ? (blockRead.data ?? { reason: 'other' as const, since: null }) : null
	);
	const gone = $derived(
		(reads.cart.error instanceof ApiError && [403, 404].includes(reads.cart.error.status)) ||
			(reads.cart.isSuccess && reads.cart.data === null)
	);
	const view = $derived.by((): TillSaleView => {
		if (reads.cart.data) return 'ready';
		return reads.cart.data === undefined && reads.cart.error && !gone ? 'failed' : 'loading';
	});

	let leaving = false;
	function toTill() {
		if (leaving) return;
		leaving = true;
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().till, { replaceState: true });
	}
	$effect(() => {
		if (gone || readOnly) untrack(() => toTill());
	});
	let ended: unknown = null;
	$effect(() => {
		const error = reads.cart.error;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const writer = createMutation<TillSaleCart | null, unknown, TillSaleWrite>(() => ({
		networkMode: 'always' as const,
		mutationFn: (write) => send(options.cartId(), write)
	}));
	const keyOf = () => tillQueryKeys.saleCart(options.cartId());
	const latest = () => client.getQueryData<TillSaleCart | null>(keyOf()) ?? null;

	/**
	 * 🔴 D-W62-69: a refused write — the session's ends it, a receipt not there leaves; anything else reads the receipt again
	 * (a 409 says nothing; a receipt that is no longer open leaves with the read).
	 */
	async function refuse(error: unknown): Promise<TillSaleFailure> {
		const reason = readTillSaleFailure(error);
		if (reason === 'session') {
			session?.expire({});
			return reason;
		}
		if (reason === 'gone') {
			toTill();
			return reason;
		}
		await client.invalidateQueries({ queryKey: keyOf() });
		return latest() === null ? 'gone' : reason;
	}

	let queue: Promise<unknown> = Promise.resolve();
	let epoch = 0;
	let closed = false;
	let refusal: unknown = null;
	/**
	 * 🔴 D-W62-69: the one writer — a write waits for the one before, is planned on the receipt the last answer left and
	 * states its version; a refusal drops what was asked before it (the doctor presses again on what he sees).
	 */
	function write(plan: (current: TillSaleCart) => TillSaleWrite | null): Promise<TillSaleOutcome> {
		const asked = epoch;
		const step = queue.then(async (): Promise<TillSaleOutcome> => {
			const current = latest();
			if (leaving || closed || asked !== epoch || !current) return 'skipped';
			const next = plan(current);
			if (!next) return 'skipped';
			try {
				const answer = await writer.mutateAsync(next);
				if (next.kind === 'abandon') {
					closed = true;
				} else {
					const key = keyOf();
					client.setQueryDefaults(key, { meta: personalQueryMeta });
					client.setQueryData(key, answer);
				}
				return 'done';
			} catch (error) {
				epoch += 1;
				refusal = error;
				return refuse(error);
			}
		});
		queue = step.catch(() => undefined);
		return step;
	}

	/** A refusal said in the page's words: too many writes its bound, anything else «Η αλλαγή δεν αποθηκεύτηκε…». */
	const failureText = (outcome: TillSaleOutcome) =>
		tillWriteFailureText(outcome === 'rate-limited' ? 'rate-limited' : 'unknown', options.locale());

	function say(outcome: TillSaleOutcome) {
		if (!SILENT.includes(outcome)) toasts?.show({ message: failureText(outcome) });
	}

	const officeTitle = $derived.by(() => {
		const places = options.places();
		const facts = reads.readiness.data;
		if (!places || !facts || !cart) return null;
		if (tillHomeOffices(places, facts.offices).length < 2) return null;
		return places.find((place) => place.id === cart.officeId)?.title ?? null;
	});

	/** 🔴 D-W62-AB: back to 107 in place of 111 (its toasts stay over it). */
	function toCart() {
		if (leaving) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().cart, { replaceState: true });
	}

	/**
	 * 🔴 D-W62-AB · D-W62-AA: ONE write of 111 after the writes before it ⇒ 107 and its toast; the choice the receipt has
	 * already ⇒ 107, nothing written; a 409 read again with no word, the doctor's holder of a tax number given back.
	 */
	async function customer(
		plan: (current: TillSaleCart) => TillSaleWrite | null,
		business: boolean,
		saved: boolean
	): Promise<TillSaleCustomerOutcome> {
		if (readOnly || leaving) return 'failed';
		const before = latest();
		let same = false;
		refusal = null;
		const outcome = await write((current) => {
			const next = plan(current);
			same = next === null;
			return next;
		});
		const after = latest();
		if (outcome === 'done' && after) {
			toasts?.show({
				message: tillSaleCustomerDone(before, after, business, saved, options.locale())
			});
			toCart();
			return 'done';
		}
		if (outcome === 'skipped' && same) {
			toCart();
			return 'done';
		}
		const holder = readTillCustomerHolder(refusal);
		if (holder) return holder;
		if (isTillRegistryReceiptRefusal(refusal)) {
			toasts?.show({ message: failureText('unknown') });
			return 'expired';
		}
		say(outcome);
		return 'failed';
	}

	/** A write of 108 told in the page's words when it is refused; `true` when it is done. */
	async function added(asked: Promise<TillSaleOutcome>): Promise<boolean> {
		const outcome = await asked;
		say(outcome);
		return outcome === 'done';
	}

	let noteOpen = $state(false);
	let noteDraft = $state('');
	let noteError = $state<string | null>(null);
	let noteSaving = $state(false);
	let asking = $state(false);
	let cancelling = $state(false);

	return {
		get view() {
			return view;
		},
		get cart() {
			return cart;
		},
		/** «Σάββατο 14 Νοεμβρίου», the office before it when the till has more than one (D-W62-68). */
		get headLine() {
			return tillSaleHeadLine(day, officeTitle, options.locale());
		},
		/** The platform's today by the server's clock (`YYYY-MM-DD`): «Σήμερα» of the appointment's line (D-W62-G9). */
		get day() {
			return day;
		},
		/** 🔴 D-W62-68 (96's words): the provider's connection needs a check — `ESP_UNVERIFIED`, or its account blocked. */
		get providerNeedsCheck() {
			return tillHomeProviderNeedsCheck(
				reads.readiness.data?.blockers ?? [],
				cart?.accountBlocked ?? false
			);
		},
		/**
		 * 🔴 w64-w6c (D-W64-6H): the provider's block of the account with its reason (`null` none) — 107 and 112 tell it with
		 * «Ο πάροχος δεν δέχεται αποδείξεις», not with the check of the connection.
		 */
		get providerBlock() {
			return block;
		},
		/** The server's «now» (D-118): the block's «από {πότε}». */
		get now() {
			return now;
		},
		get noteOpen() {
			return noteOpen;
		},
		get noteDraft() {
			return noteDraft;
		},
		get noteError() {
			return noteError;
		},
		get noteSaving() {
			return noteSaving;
		},
		/** U-255: the window «Ακύρωση απόδειξης;» is open. */
		get asking() {
			return asking;
		},
		get cancelling() {
			return cancelling;
		},
		retry() {
			if (cartRead.isError) void cartRead.refetch();
			if (readinessRead.isError) void readinessRead.refetch();
		},
		/**
		 * 🔴 D-W62-69 (`q-qminus` / `q-qplus`): one more, one less — or, on 1 or less, the line leaves («Το είδος αφαιρέθηκε»);
		 * asked on the receipt as the last answer left it, after the writes before it.
		 */
		press(lineId: string, delta: 1 | -1) {
			if (readOnly || leaving) return;
			let removed = false;
			void write((current) => {
				const line = current.lines.find((entry) => entry.id === lineId);
				if (!line) return null;
				const quantity = tillSaleNextQuantity(line.quantity, delta);
				removed = quantity === null;
				return quantity === null
					? { kind: 'remove', line: line.number, version: current.version }
					: { kind: 'quantity', line: line.number, quantity, version: current.version };
			}).then((outcome) => {
				if (outcome === 'done' && removed) {
					toasts?.show({
						message: m.payments_sale_lines_removed({}, { locale: options.locale() })
					});
				}
				say(outcome);
			});
		},
		/**
		 * 🔴 D-W62-76 (`q-aplus`): «+» of an item — one of it as a new line, or, when the receipt the last answer left holds
		 * it already (a press before the answer came), one more on its first line; `null` refused.
		 */
		async addItem(itemId: string): Promise<'added' | 'more' | null> {
			if (readOnly || leaving) return null;
			let more = false;
			const done = await added(
				write((current) => {
					const line = tillSaleLineOfItem(current.lines, itemId);
					more = line !== null;
					if (!line) return { kind: 'add', line: { itemId }, version: current.version };
					const quantity = tillSaleNextQuantity(line.quantity, 1) ?? line.quantity;
					return { kind: 'quantity', line: line.number, quantity, version: current.version };
				})
			);
			if (!done) return null;
			return more ? 'more' : 'added';
		},
		/**
		 * 🔴 D-W62-76 … 78: a new line always — at the price of this receipt (the price window, «Ποσό») and with the goods'
		 * series when the receipt moves to it (D-W62-72: one write); `true` when the server took it.
		 */
		async addLine(line: TillSaleNewLine): Promise<boolean> {
			if (readOnly || leaving) return false;
			return added(write((current) => ({ kind: 'add', line, version: current.version })));
		},
		/**
		 * 🔴 D-W62-G1 · GA (screen 117 «Διαλέξτε είδος»): the line of a service of the appointment by the item chosen — ONE
		 * `POST lines` (with «Να κόβεται πάντα» the tie in the same write), only while the receipt the last answer left still
		 * waits for it (another device did it: nothing written); `true` when the server took it.
		 */
		async addServiceLine(line: TillSaleServiceLine): Promise<boolean> {
			if (readOnly || leaving) return false;
			return added(
				write((current) =>
					tillSaleMissingServices(current).some((service) => service.serviceId === line.serviceId)
						? { kind: 'service', line, version: current.version }
						: null
				)
			);
		},
		/**
		 * 🔴 D-W62-8B (screen 109 `q-lsave`): «Αποθήκευση» of a line — ONE `PATCH` with its quantity and price, planned on the
		 * receipt as the last answer left it (`plan`: nothing to write is `skipped`); a refusal said in 107's words, a 409 never.
		 */
		async changeLine(
			lineNumber: number,
			plan: (current: TillSaleCart) => TillSaleLineChange | null
		): Promise<TillSaleOutcome> {
			if (readOnly || leaving) return 'skipped';
			const outcome = await write((current) => {
				const change = plan(current);
				if (!change) return null;
				return { kind: 'line', line: lineNumber, change, version: current.version };
			});
			say(outcome);
			return outcome;
		},
		/** 🔴 D-W62-8B (screen 109 `q-lrm`): «Αφαίρεση από την απόδειξη» — the line out, no question; `skipped` when it is gone. */
		async removeLine(lineNumber: number): Promise<TillSaleOutcome> {
			if (readOnly || leaving) return 'skipped';
			const outcome = await write((current) =>
				current.lines.some((line) => line.number === lineNumber)
					? { kind: 'remove', line: lineNumber, version: current.version }
					: null
			);
			say(outcome);
			return outcome;
		},
		/**
		 * 🔴 D-W62-97 (screen 110 `q-serpick`): the series of THIS receipt — one `PUT series` after the writes before it, then
		 * «Αυτή η απόδειξη: {όνομα} ({κωδικός})» of the answer; the series it has already is `skipped` (nothing written). A
		 * refusal said in 107's words, a 409 never.
		 */
		async chooseSeries(seriesId: string): Promise<TillSaleOutcome> {
			if (readOnly || leaving) return 'skipped';
			const outcome = await write((current) =>
				current.series?.id === seriesId
					? null
					: { kind: 'series', seriesId, version: current.version }
			);
			const chosen = latest()?.series;
			if (outcome === 'done' && chosen) {
				toasts?.show({ message: tillSaleSeriesDone(chosen, options.locale()) });
			}
			say(outcome);
			return outcome;
		},
		/**
		 * 🔴 D-W62-90 · D-W62-98 (`q-taxans`): «Ναι» / «Όχι» to a tax that asks — its id and the version of the LAST answer (the
		 * ids are new at every write), found by its series' rule; the same answer, or a tax that no longer asks, writes nothing.
		 */
		async answerTax(key: string, answer: 'yes' | 'no'): Promise<TillSaleOutcome> {
			if (readOnly || leaving) return 'skipped';
			const outcome = await write((current) => {
				const asked = tillSaleTaxAnswerOf(current, key, answer);
				return asked ? { kind: 'tax', ...asked, version: current.version } : null;
			});
			say(outcome);
			return outcome;
		},
		/** 🔴 D-W62-AB (screen 111 «Ιδιώτης»): «Χωρίς όνομα» (`null`) or a patient — ONE `PATCH`, then 107. */
		choosePatient(patient: TillSalePatientKey | null): Promise<TillSaleCustomerOutcome> {
			return customer(
				(current) => {
					const asked = tillSalePatientWrite(current, patient);
					return asked ? { kind: 'patient', ...asked, version: current.version } : null;
				},
				false,
				false
			);
		},
		/**
		 * 🔴 D-W62-AB · D-W62-A3 (screen 111 «Επιχείρηση», «Νέος πελάτης»): a business — ONE `PUT …/counterpart` (on a receipt
		 * with its invoice series), then 107; `saved` one kept among the customers now («… · μπήκε στους πελάτες σας»).
		 */
		chooseBusiness(
			choice: TillSaleCounterpartChoice,
			saved = false
		): Promise<TillSaleCustomerOutcome> {
			return customer(
				(current) => {
					const asked = tillSaleBusinessWrite(current, choice);
					return asked ? { kind: 'counterpart', ...asked, version: current.version } : null;
				},
				true,
				saved
			);
		},
		/** 🔴 D-W62-89: the receipt read again (back from «Αλλαγή ορίων»: the item's limits are the new ones). */
		reread() {
			void client.invalidateQueries({ queryKey: keyOf() });
		},
		/** 🔴 D-W62-68 (`q-note`): «Προσθήκη» / «Αλλαγή» of «Σημείωση» — its field, with the note it has. */
		openNote() {
			if (readOnly || !cart) return;
			noteDraft = tillSaleNoteTyped(cart.notes ?? '');
			noteError = null;
			noteOpen = true;
		},
		typeNote(raw: string) {
			noteDraft = tillSaleNoteTyped(raw);
			noteError = null;
		},
		/** 🔴 D-W62-69 (`q-notedone`): «Τέλος» — the note written (`PATCH`, empty is none); unchanged, nothing is sent. */
		async doneNote() {
			if (noteSaving || readOnly) return;
			const notes = tillSaleNoteOf(noteDraft);
			if (notes === (latest()?.notes ?? null)) {
				noteOpen = false;
				return;
			}
			noteSaving = true;
			const outcome = await write((current) => ({
				kind: 'note',
				notes,
				version: current.version
			}));
			noteSaving = false;
			if (outcome === 'done') {
				noteOpen = false;
				noteDraft = '';
				return;
			}
			if (!SILENT.includes(outcome)) noteError = failureText(outcome);
		},
		/** U-255 (`q-cancel`): the window first; nothing changes before its first button. */
		askCancel() {
			if (readOnly || !cart) return;
			asking = true;
		},
		closeCancel() {
			if (cancelling) return;
			asking = false;
		},
		/** 🔴 D-W62-69 (`q-cancelok`): `DELETE` ⇒ «Ταμείο» + «Η απόδειξη ακυρώθηκε». */
		async cancel() {
			if (cancelling || readOnly) return;
			cancelling = true;
			const outcome = await write((current) => ({ kind: 'abandon', version: current.version }));
			cancelling = false;
			asking = false;
			if (outcome !== 'done') {
				say(outcome);
				return;
			}
			void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
			toasts?.show({ message: m.payments_sale_cancel_done({}, { locale: options.locale() }) });
			toTill();
		}
	};
}

export type TillSale = ReturnType<typeof useTillSale>;
