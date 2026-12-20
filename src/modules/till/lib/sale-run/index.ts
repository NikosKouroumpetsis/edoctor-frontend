import { m } from '$paraglide/messages.js';
import { isTillSaleRunSettled, type TillSaleRun } from '$modules/till/api/attempts';
import { TILL_SALE_RUN_MISSES, TILL_SALE_RUN_NOPICK_MS } from '$modules/till/config';
import { tillAmountText } from '$modules/till/lib/items';
import { tillPaymentProviderName } from '$modules/till/lib/pay-methods';
import { tillSaleCountText } from '$modules/till/lib/sale';

type Locale = 'el' | 'en';

/**
 * 🔴 D-W62-C7 (`sale.js` `q13`): what the page of a running payment shows, a closed list — the web's states (`send`, `wait`,
 * `ask` at a WebECR terminal; `pick`, `nopick`, `open` on another device of the office), `away` for a payment that this
 * device of the application runs (the web only reads it), `answer` once paid and `ended` for every other end (114's, D-W62-CA).
 */
export type TillSaleRunState =
	| 'away'
	| 'send'
	| 'wait'
	| 'ask'
	| 'pick'
	| 'nopick'
	| 'open'
	| 'answer'
	| 'ended';

/** One step: passed (✓), the one that runs (bold, with «έως {λ:δδ}» or «ρωτάμε…») or one to come (empty). */
export type TillSaleRunStep = {
	id: string;
	label: string;
	status: 'done' | 'current' | 'next';
	aside: string | null;
};

/**
 * What a button of the page does: cancel, cancel for another way, wait on, back to the till, back to the receipt; 🔴
 * D-W64-44 (screen 133) «Μετρητά αντί για κάρτα · {ποσό}» of a card refund.
 */
export type TillSaleRunAction =
	| 'cancel'
	| 'other'
	| 'keep-waiting'
	| 'to-till'
	| 'to-cart'
	| 'cash';

/** The page in words (D-W62-C6), every word from the table; nothing of the answer beyond the payment's facts. */
export type TillSaleRunPage = {
	state: TillSaleRunState;
	eyebrow: string;
	number: string;
	title: string;
	lead: string | null;
	amount: string;
	where: string;
	summary: string;
	line: 'running' | 'done' | 'still';
	steps: TillSaleRunStep[];
	/** 🔴 D-W64-48 (screen 133): the steps' name for a screen reader when they are no payment's («Βήματα της επιστροφής»). */
	stepsLabel?: string;
	stop: { title: string; after: string } | null;
	delivery: string | null;
	offline: string | null;
	busy: boolean;
	actions: TillSaleRunAction[];
};

/** How the page stands beside the payment's facts: the live time left, «Συνέχεια αναμονής», the misses, the licence. */
export type TillSaleRunContext = {
	leftMs: number | null;
	keepWaiting: boolean;
	misses: number;
	readOnly: boolean;
};

/**
 * 🔴 D-W62-C7: the time the running wait has left NOW — the server's `expiresAt − serverNow` at its answer less the page's
 * monotonic time since (`performance.now()`, never the device's date); `null` when no wait runs.
 */
export function tillSaleRunLeft(run: TillSaleRun, now: number): number | null {
	return run.leftMs === null ? null : run.leftMs - Math.max(0, now - run.readAt);
}

/** 🔴 D-W62-C7 (`sale.js` `mmss`): «2:41»; under 0 «0:00» until the next answer. */
export function tillSaleRunClock(ms: number): string {
	const seconds = Math.max(0, Math.ceil(ms / 1000));
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * 🔴 D-W62-C7 · CC: the state from the server's `phase` + `place` alone — a WebECR terminal sends, waits, asks; a device of
 * the office has the payment sent (and «δεν την άνοιξε ακόμη» at 30″ or less before its acceptance ends, unless «Συνέχεια
 * αναμονής»), then open; paid (🔴 D-W62-DD: or its receipt issued on a statement), or any other end.
 */
export function tillSaleRunState(
	run: TillSaleRun,
	leftMs: number | null,
	keepWaiting: boolean
): TillSaleRunState {
	if (run.phase === 'approved' || run.documentId !== null) return 'answer';
	if (isTillSaleRunSettled(run.phase)) return 'ended';
	if (run.place.kind === 'webecr') {
		if (run.phase === 'asking-provider') return 'ask';
		return run.phase === 'at-provider' ? 'wait' : 'send';
	}
	if (run.place.kind === 'this-device') return 'away';
	if (run.phase === 'awaiting-target') {
		return !keepWaiting && leftMs !== null && leftMs <= TILL_SALE_RUN_NOPICK_MS ? 'nopick' : 'pick';
	}
	return run.phase === 'started' ? 'pick' : 'open';
}

/** The names a sentence takes: the provider as its maker writes it, the terminal's and the device's own names. */
function namesOf(run: TillSaleRun) {
	const provider = tillPaymentProviderName(run.place.provider);
	return {
		provider,
		terminal: run.place.name ?? tillPaymentProviderName('webecr'),
		device: run.place.name ?? provider
	};
}

/** 🔴 D-W62-C6 (`sale.js` `runView`): the steps of each place, the one that runs and what stands on its right. */
function stepsOf(
	run: TillSaleRun,
	state: TillSaleRunState,
	leftMs: number | null,
	locale: Locale
): TillSaleRunStep[] {
	if (state === 'ended') return [];
	const options = { locale };
	const { provider, device } = namesOf(run);
	const pay =
		run.method === 'iris'
			? m.payments_sale_run_step_scan({}, options)
			: m.payments_sale_run_step_tap({}, options);
	const issue = m.payments_sale_run_step_issue({}, options);
	const labels =
		run.place.kind === 'webecr'
			? [m.payments_sale_run_step_terminal({}, options), pay, issue]
			: run.place.kind === 'target-device'
				? [
						m.payments_sale_run_step_device({ device }, options),
						m.payments_sale_run_step_device_opens({ provider }, options),
						pay,
						issue
					]
				: [m.payments_sale_run_step_opens({ provider }, options), pay, issue];
	const at: Record<Exclude<TillSaleRunState, 'ended'>, number> = {
		away: 1,
		send: 0,
		wait: 1,
		ask: 1,
		pick: 1,
		nopick: 1,
		open: 2,
		answer: labels.length - 1
	};
	const current = at[state];
	const timed = state === 'away' || state === 'wait' || state === 'open';
	const aside =
		timed && leftMs !== null
			? m.payments_sale_run_step_until({ time: tillSaleRunClock(leftMs) }, options)
			: state === 'ask'
				? m.payments_sale_run_step_asking({}, options)
				: null;
	return labels.map((label, index) => ({
		id: String(index),
		label,
		status: index < current ? 'done' : index === current ? 'current' : 'next',
		aside: index === current ? aside : null
	}));
}

/** 🔴 D-W62-C6 (`sale.js` `runView` `V`): the title and its one sentence of each state. */
function wordsOf(run: TillSaleRun, state: TillSaleRunState, locale: Locale) {
	const options = { locale };
	const { provider, terminal, device } = namesOf(run);
	switch (state) {
		case 'away':
			return {
				title: m.payments_sale_run_away_title({ provider }, options),
				lead: m.payments_sale_run_away_lead_web({}, options)
			};
		case 'send':
			return {
				title: m.payments_sale_run_send_title({}, options),
				lead: m.payments_sale_pay_where_terminal({ terminal }, options)
			};
		case 'wait':
			return {
				title: m.payments_sale_run_wait_title({}, options),
				lead: m.payments_sale_run_wait_lead({ terminal }, options)
			};
		case 'ask':
			return {
				title: m.payments_sale_run_ask_title({}, options),
				lead: m.payments_sale_run_ask_lead({}, options)
			};
		case 'pick':
			return {
				title: m.payments_sale_run_pick_title({ device }, options),
				lead: m.payments_sale_run_pick_lead({}, options)
			};
		case 'nopick':
			return {
				title: m.payments_sale_run_nopick_title({ device }, options),
				lead: m.payments_sale_run_nopick_lead({}, options)
			};
		case 'open':
			return {
				title: m.payments_sale_run_open_title({ device }, options),
				lead: m.payments_sale_run_open_lead({ provider }, options)
			};
		case 'answer':
			return {
				title: m.payments_sale_run_answer_title({}, options),
				lead: m.payments_sale_run_answer_lead(
					{ code: run.series.code, number: run.series.number },
					options
				)
			};
		default:
			return { title: m.payments_payment_failed_title({}, options), lead: null };
	}
}

/**
 * 🔴 D-W62-C6 (`sale.js` `runView` `where`, the application's `readPlace`): «{τερματικό} · WebECR», «{συσκευή} · {πάροχος}»,
 * «Στην εφαρμογή · {πάροχος}» (D-W62-CF), with « · IRIS» for the QR; a terminal or a device without a name is its provider alone.
 * 🔴 D-W64-4H (w64-w4d, D-W64-2Q): the application's own device by the name of its station when the server names it
 * («Ταμείο ιατρείου · Viva»); «Στην εφαρμογή» only without one.
 */
export function tillSaleRunWhere(run: TillSaleRun, locale: Locale): string {
	const options = { locale };
	const provider = tillPaymentProviderName(run.place.provider);
	const iris = run.method === 'iris' ? [m.payments_method_iris({}, options)] : [];
	const { name } = run.place;
	if (run.place.kind === 'webecr') {
		return name ? m.payments_sale_pay_where_terminal({ terminal: name }, options) : provider;
	}
	const device = name
		? m.payments_sale_pay_where_device({ device: name, provider }, options)
		: run.place.kind === 'target-device'
			? provider
			: m.payments_sale_run_where_app({ provider }, options);
	return [device, ...iris].join(' · ');
}

/** 🔴 D-W62-C6 · D5: the receipt's series by name and code («Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α»), else its code. */
export function tillSaleRunEyebrow(run: TillSaleRun, locale: Locale): string {
	return run.series.name
		? m.payments_sale_add_series({ series: run.series.name, code: run.series.code }, { locale })
		: run.series.code;
}

/**
 * 🔴 D-W62-C6 · B1 · B2 (`sale.js` `runDel`): the one line of the receipt — by SMS or email to the recipient the server
 * masked (never whole, U-169), or printed on the device that pays when the server says it prints there, else from the
 * browser. None once the payment ended without a receipt, and none for this device of the application (its printer is
 * its own).
 */
function deliveryOf(run: TillSaleRun, state: TillSaleRunState, locale: Locale): string | null {
	if (state === 'ended') return null;
	const options = { locale };
	const { method, recipientMasked, printsOnTarget } = run.delivery;
	if (method === 'SMS') {
		return recipientMasked
			? m.payments_sale_run_delivery_sms({ mobile: recipientMasked }, options)
			: null;
	}
	if (method === 'EMAIL') {
		return recipientMasked
			? m.payments_sale_run_delivery_email({ email: recipientMasked }, options)
			: null;
	}
	if (method !== 'PRINT' || run.place.kind === 'this-device') return null;
	return printsOnTarget && run.place.kind === 'target-device'
		? m.payments_sale_run_delivery_device({ device: namesOf(run).device }, options)
		: m.payments_sale_run_delivery_browser({}, options);
}

/** 🔴 D-W62-C6 · CC (`sale.js` `stop`): where «Άκυρο» is once the terminal, the provider or the device opened it. */
function stopOf(run: TillSaleRun, state: TillSaleRunState, locale: Locale) {
	const options = { locale };
	const { provider, device } = namesOf(run);
	const title =
		state === 'wait'
			? m.payments_sale_run_stop_terminal({}, options)
			: state === 'away'
				? m.payments_sale_run_stop_provider({ provider }, options)
				: state === 'open'
					? m.payments_sale_run_stop_device({ device }, options)
					: null;
	return title ? { title, after: m.payments_sale_run_stop_body({}, options) } : null;
}

/**
 * 🔴 D-W62-C9 · CA · CC · D-W62-01: the buttons — «Ακύρωση» only while the server says `cancellable` (before the device
 * accepted it; never at a WebECR terminal, never for a payment this device of the application holds); «Άλλος τρόπος
 * πληρωμής» (the same cancel) with «Συνέχεια αναμονής» when the device has not opened it; back to the till once paid,
 * back to the receipt after any other end. An ended licence of the till writes nothing (U-245.7).
 */
function actionsOf(
	run: TillSaleRun,
	state: TillSaleRunState,
	readOnly: boolean
): TillSaleRunAction[] {
	const cancels = run.cancellable && !readOnly && run.place.kind !== 'this-device';
	switch (state) {
		case 'pick':
		case 'send':
			return cancels ? ['cancel'] : [];
		case 'nopick':
			return cancels ? ['other', 'keep-waiting'] : ['keep-waiting'];
		case 'answer':
			return ['to-till'];
		case 'ended':
			return ['to-cart'];
		default:
			return [];
	}
}

/**
 * 🔴 D-W62-C6 … CC (screen 113 «Κάρτα σε εξέλιξη»): ONE running payment as its page in words — the receipt's series with
 * its number, the title and its one sentence, the card (amount, where, «{ν} είδη · {πελάτης}», the line), the steps, where
 * «Άκυρο» is, the receipt's line, «Χωρίς σύνδεση…» after three misses in a row and the buttons.
 */
export function tillSaleRunPage(
	run: TillSaleRun,
	context: TillSaleRunContext,
	locale: Locale
): TillSaleRunPage {
	const options = { locale };
	const state = tillSaleRunState(run, context.leftMs, context.keepWaiting);
	const { title, lead } = wordsOf(run, state, locale);
	const settled = state === 'answer' || state === 'ended';
	return {
		state,
		eyebrow: tillSaleRunEyebrow(run, locale),
		number: String(run.series.number),
		title,
		lead,
		amount: tillAmountText(run.amountInCents, locale),
		where: tillSaleRunWhere(run, locale),
		summary: `${tillSaleCountText(run.itemCount, locale)} · ${
			run.customerName ?? m.payments_customer_type_citizen({}, options)
		}`,
		line:
			state === 'answer' ? 'done' : state === 'nopick' || state === 'ended' ? 'still' : 'running',
		steps: stepsOf(run, state, context.leftMs, locale),
		stop: stopOf(run, state, locale),
		delivery: deliveryOf(run, state, locale),
		offline:
			!settled && context.misses >= TILL_SALE_RUN_MISSES
				? m.payments_sale_run_offline({}, options)
				: null,
		busy: !settled && state !== 'nopick',
		actions: actionsOf(run, state, context.readOnly)
	};
}
