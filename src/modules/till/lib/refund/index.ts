import { m } from '$paraglide/messages.js';
import type { TillRefundRun, TillSaleRunProviderSays } from '$modules/till/api/attempts';
import type { TillCreditPlan, TillCreditPreview } from '$modules/till/api/credit';
import { TILL_SALE_RUN_MISSES } from '$modules/till/config';
import { tillCreditCardWay } from '$modules/till/lib/credit';
import { tillHomeClock } from '$modules/till/lib/home';
import { tillAmountText } from '$modules/till/lib/items';
import { tillPaymentProviderName } from '$modules/till/lib/pay-methods';
import {
	tillSaleFailKind,
	type TillSaleFailButton,
	type TillSaleFailPage,
	type TillSaleFailPick
} from '$modules/till/lib/sale-fail';
import {
	tillSaleRunClock,
	tillSaleRunState,
	tillSaleRunWhere,
	type TillSaleRunAction,
	type TillSaleRunPage,
	type TillSaleRunState,
	type TillSaleRunStep
} from '$modules/till/lib/sale-run';

/*
 * Wave 6.4 · screen 133 «Επιστροφή σε εξέλιξη» (D-W64-41 … 4E; `review/wave6/docs.js` `rfBody`, `133-refund.html` «Νέα
 * κείμενα»): 113 / 114 of the payment for money that goes back — the same pages, pure, no runes, with the refund's words.
 * ONE card refund as the server tells it (`api/attempts`, D-W64-42); the credit note is cut only on the card's «yes».
 */

type Locale = 'el' | 'en';

/**
 * 🔴 D-W64-43 · D-W64-46 · D-W64-4C: where ONE rule sends the page of a card refund — the doctor's own cancel before anything
 * opened ⇒ back to 132 with «Η επιστροφή ακυρώθηκε…» (`credit`), stated «Δεν επιστράφηκε» ⇒ the original's 131 with
 * «Δηλώθηκε…» (`document`), any other «no» ⇒ «Δεν έγινε» (`fail`); its credit note issued ⇒ the credit note's 131 after
 * «Επιστράφηκε» (`done`); else the refund that runs (`run`).
 */
export type TillRefundRoute = 'run' | 'fail' | 'done' | 'credit' | 'document';

export function tillRefundRoute(run: TillRefundRun): TillRefundRoute {
	if (run.outcome === 'cancelled-before-start') return 'credit';
	if (run.outcome === 'declared-not-paid') return 'document';
	if (run.outcome !== null) return 'fail';
	return run.documentId !== null ? 'done' : 'run';
}

/** The page beside the refund: the original's kind and number (131's read), the live time, the wait, the misses, the licence. */
export type TillRefundContext = {
	invoice: boolean;
	original: string;
	leftMs: number | null;
	keepWaiting: boolean;
	misses: number;
	readOnly: boolean;
};

/** The names a sentence takes: the provider as its maker writes it, the terminal's and the device's own names. */
function namesOf(run: TillRefundRun) {
	const provider = tillPaymentProviderName(run.place.provider);
	return {
		provider,
		terminal: run.place.name ?? tillPaymentProviderName('webecr'),
		device: run.place.name ?? provider
	};
}

/** 🔴 D-W64-48 (`docs.js` `crCode`): «Πιστωτικά λιανικής · ΠΣΛ-Α» (an invoice's «Πιστωτικά τιμολογίων»), 132's words. */
function eyebrowOf(run: TillRefundRun, invoice: boolean, locale: Locale): string {
	const code = run.refund.creditNote.code;
	return invoice
		? m.till_credit_eyebrow_invoice({ code }, { locale })
		: m.till_credit_eyebrow_retail({ code }, { locale });
}

/** 🔴 D-W64-48 (`docs.js` `rfBody` `card`): «Επιστροφή στην κάρτα · {πού}» and «Ακυρώνει την {αριθμός} · {πελάτης}». */
function cardOf(run: TillRefundRun, context: TillRefundContext, locale: Locale) {
	const options = { locale };
	const customer = run.customerName ?? m.payments_customer_type_citizen({}, options);
	return {
		amount: tillAmountText(Math.abs(run.amountInCents), locale),
		where: m.till_refund_where({ where: tillSaleRunWhere(run, locale) }, options),
		summary: context.invoice
			? m.till_refund_summary_invoice({ number: context.original, customer }, options)
			: m.till_refund_summary({ number: context.original, customer }, options)
	};
}

/** 🔴 D-W64-48 (`docs.js` `rfBody` `steps`): the steps of each place, the one that runs and what stands on its right. */
function stepsOf(
	run: TillRefundRun,
	state: TillSaleRunState,
	leftMs: number | null,
	locale: Locale
): TillSaleRunStep[] {
	if (state === 'ended') return [];
	const options = { locale };
	const { provider, device } = namesOf(run);
	const back =
		run.method === 'iris'
			? m.till_refund_step_bank({}, options)
			: m.till_refund_step_tap({}, options);
	const issue = m.till_refund_step_issue({}, options);
	const labels =
		run.place.kind === 'webecr'
			? [m.payments_sale_run_step_terminal({}, options), back, issue]
			: run.place.kind === 'target-device'
				? [
						m.payments_sale_run_step_device({ device }, options),
						m.payments_sale_run_step_device_opens({ provider }, options),
						back,
						issue
					]
				: [m.payments_sale_run_step_opens({ provider }, options), back, issue];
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

/**
 * 🔴 D-W64-48 (`docs.js` `rfBody` `T`): the title and its one sentence of each state, the refund's words. 🔴 w64-w4e W-F2
 * (D-W62-CD): a device inside a sentence is «στη συσκευή «{συσκευή}»», a terminal «του τερματικού «{τερματικό}»» — the
 * very keys of 113 where the words are the same («Στάλθηκε …», «… δεν την άνοιξε ακόμη», the step, «Άκυρο»).
 */
function wordsOf(run: TillRefundRun, state: TillSaleRunState, locale: Locale) {
	const options = { locale };
	const { provider, terminal, device } = namesOf(run);
	switch (state) {
		case 'away':
			return {
				title: m.till_refund_away_title({ provider }, options),
				lead: m.till_refund_away_lead_web({}, options)
			};
		case 'send':
			return {
				title: m.payments_sale_run_send_title({}, options),
				lead: m.payments_sale_pay_where_terminal({ terminal }, options)
			};
		case 'wait':
			return {
				title: m.till_refund_wait_title({}, options),
				lead: m.till_refund_wait_lead({ terminal }, options)
			};
		case 'ask':
			return {
				title: m.payments_sale_run_ask_title({}, options),
				lead: m.till_refund_ask_lead({}, options)
			};
		case 'pick':
			return {
				title: m.payments_sale_run_pick_title({ device }, options),
				lead: m.till_refund_pick_lead({}, options)
			};
		case 'nopick':
			return {
				title: m.payments_sale_run_nopick_title({ device }, options),
				lead: m.till_refund_nopick_lead({}, options)
			};
		case 'open':
			return {
				title: m.till_refund_open_title({ device }, options),
				lead: m.payments_sale_run_open_lead({ provider }, options)
			};
		case 'answer':
			return {
				title: m.till_refund_answer_title({}, options),
				lead: m.till_refund_answer_lead(
					{ code: run.refund.creditNote.code, number: run.refund.creditNote.number },
					options
				)
			};
		default:
			return { title: m.till_refund_fail_declined_title({}, options), lead: null };
	}
}

/**
 * 🔴 D-W64-48 (`docs.js` `rfBody` `delTxt`): the credit note's one line — by SMS to the mobile the server masked, by email,
 * printed on the device of the refund when the server says it prints there (U-246.4), else from the browser; none once
 * it ended, and none for a refund this device of the application holds.
 */
function deliveryOf(run: TillRefundRun, state: TillSaleRunState, locale: Locale): string | null {
	if (state === 'ended') return null;
	const options = { locale };
	const { method, recipientMasked, printsOnTarget } = run.delivery;
	if (method === 'SMS') {
		return recipientMasked
			? m.till_refund_delivery_sms({ mobile: recipientMasked }, options)
			: null;
	}
	if (method === 'EMAIL') return m.till_refund_delivery_email({}, options);
	if (method !== 'PRINT' || run.place.kind === 'this-device') return null;
	return printsOnTarget && run.place.kind === 'target-device'
		? m.till_refund_delivery_device({ device: namesOf(run).device }, options)
		: m.till_refund_delivery_browser({}, options);
}

/** 🔴 D-W64-48 (`docs.js` `rfBody` `stop`): where «Άκυρο» is once the terminal, the provider or the device opened it. */
function stopOf(run: TillRefundRun, state: TillSaleRunState, locale: Locale) {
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
	return title ? { title, after: m.till_refund_stop_body({}, options) } : null;
}

/**
 * 🔴 D-W64-48 · D-W64-44 · U-245.7 (`docs.js` `rfBody` `acts`): «Ακύρωση» only while the server says `cancellable` (before
 * the device took it; never at a WebECR terminal, never for a refund this device of the application holds); «Μετρητά αντί
 * για κάρτα» with «Συνέχεια αναμονής» when the device has not opened it; nothing once paid back (its 131 opens). An ended
 * licence of the till writes nothing: «Συνέχεια αναμονής» alone.
 */
function actionsOf(
	run: TillRefundRun,
	state: TillSaleRunState,
	readOnly: boolean
): TillSaleRunAction[] {
	const cancels = run.cancellable && !readOnly && run.place.kind !== 'this-device';
	switch (state) {
		case 'pick':
		case 'send':
			return cancels ? ['cancel'] : [];
		case 'nopick':
			return readOnly ? ['keep-waiting'] : ['cash', 'keep-waiting'];
		default:
			return [];
	}
}

/**
 * 🔴 D-W64-48 (screen 133 «Επιστροφή σε εξέλιξη», `docs.js` `rfBody`): ONE card refund that runs as 113's page in words —
 * «Πιστωτικά λιανικής · ΠΣΛ-Α 4», the title and its one sentence of the state, the card (the amount, «Επιστροφή στην κάρτα
 * · {πού}», «Ακυρώνει την {αριθμός} · {πελάτης}», the line of the wait, the steps), where «Άκυρο» is, the credit note's
 * line, «Χωρίς σύνδεση…» after three misses in a row and the buttons.
 */
export function tillRefundRunPage(
	run: TillRefundRun,
	context: TillRefundContext,
	locale: Locale
): TillSaleRunPage {
	const options = { locale };
	const state = tillSaleRunState(run, context.leftMs, context.keepWaiting);
	const { title, lead } = wordsOf(run, state, locale);
	const settled = state === 'answer' || state === 'ended';
	return {
		state,
		eyebrow: eyebrowOf(run, context.invoice, locale),
		number: String(run.refund.creditNote.number),
		title,
		lead,
		...cardOf(run, context, locale),
		line:
			state === 'answer' ? 'done' : state === 'nopick' || state === 'ended' ? 'still' : 'running',
		steps: stepsOf(run, state, context.leftMs, locale),
		stepsLabel: m.till_refund_steps({}, options),
		stop: stopOf(run, state, locale),
		delivery: deliveryOf(run, state, locale),
		offline:
			!settled && context.misses >= TILL_SALE_RUN_MISSES
				? m.till_refund_offline({}, options)
				: null,
		busy: !settled && state !== 'nopick',
		actions: actionsOf(run, state, context.readOnly)
	};
}

/** How «Δεν έγινε» stands beside the refund: the doctor's pick, «Δήλωση» pressed without one, a question on its way. */
export type TillRefundFailContext = TillRefundContext & {
	pick: TillSaleFailPick | null;
	tried: boolean;
	asking: boolean;
};

/** The provider's word as the table writes it: «Εγκρίθηκε», «Απορρίφθηκε», «Ακυρώθηκε»; none for no answer. */
function saidOf(says: TillSaleRunProviderSays | null, locale: Locale): string | null {
	const options = { locale };
	switch (says) {
		case 'approved':
			return m.payments_sale_fail_says_approved({}, options);
		case 'declined':
			return m.payments_sale_fail_says_declined({}, options);
		case 'cancelled':
			return m.payments_sale_fail_says_cancelled({}, options);
		default:
			return null;
	}
}

/** A device of the office by its name — never the application's own device, a nameless place or a WebECR terminal. */
function deviceOf(run: TillRefundRun): string | null {
	return run.place.kind === 'target-device' && run.place.name ? run.place.name : null;
}

/** 🔴 D-W64-48 · D-W64-43 (`docs.js` `rfBody` `fail`): the title and its sentence of each «no» of a refund. */
function failWordsOf(run: TillRefundRun, kind: TillSaleFailPage['kind'], locale: Locale) {
	const options = { locale };
	const { provider } = namesOf(run);
	const device = deviceOf(run);
	switch (kind) {
		case 'declined':
			return {
				title: m.till_refund_fail_declined_title({}, options),
				lead: m.till_refund_fail_declined_lead({}, options)
			};
		case 'cancelled':
			return {
				title: m.till_refund_fail_cancelled_title({}, options),
				lead:
					run.place.kind === 'webecr' || run.outcome === 'cancelled-at-terminal'
						? m.till_refund_fail_cancelled_lead_terminal({}, options)
						: device
							? m.till_refund_fail_cancelled_lead_device({ device }, options)
							: m.till_refund_fail_cancelled_lead_provider({ provider }, options)
			};
		case 'timeout':
		case 'noanswer':
			return {
				title: m.till_refund_fail_timeout_title({}, options),
				lead:
					run.place.kind === 'webecr'
						? m.till_refund_fail_timeout_lead_terminal({}, options)
						: device
							? m.till_refund_fail_timeout_lead_device({ device }, options)
							: m.till_refund_fail_timeout_lead_provider({ provider }, options)
			};
		case 'uncertain': {
			const answer = saidOf(run.providerSays, locale);
			return {
				title: m.till_refund_fail_uncertain_title({}, options),
				lead: answer
					? m.payments_sale_fail_uncertain_lead_said({ answer }, options)
					: m.till_refund_fail_uncertain_lead({}, options)
			};
		}
		case 'devwait':
			return {
				title: m.till_refund_fail_devwait_title({}, options),
				lead: m.till_refund_fail_devwait_lead({}, options)
			};
		case 'review':
			return {
				title: m.till_refund_fail_review_title({}, options),
				lead: m.till_refund_fail_review_lead({}, options)
			};
		default:
			return {
				title: m.till_refund_fail_declined_title({}, options),
				lead: m.till_refund_fail_none({}, options)
			};
	}
}

/** 🔴 D-W62-D7 (`sale.js` `ask`): the provider's check — asking now, its word with its time, or no answer yet. */
function checkOf(run: TillRefundRun, asking: boolean, locale: Locale): string | null {
	const options = { locale };
	if (asking) return m.payments_sale_fail_ask_asking({}, options);
	const time =
		run.providerCheckedAt === null
			? ''
			: tillHomeClock(new Date(run.providerCheckedAt).toISOString());
	if (!time) return null;
	const answer = saidOf(run.providerSays, locale);
	return answer
		? m.till_refund_fail_ask_said({ time, answer }, options)
		: m.payments_sale_fail_ask_none({ time }, options);
}

const button = (
	action: TillSaleFailButton['action'],
	label: string,
	tone: TillSaleFailButton['tone'] = 'outline'
): TillSaleFailButton => ({ action, label, tone });

/**
 * 🔴 D-W64-48 · D-W64-44 · D-W64-45 (`docs.js` `rfBody` `body`): what stands under the card of each «no» — «Δοκιμάστε
 * ξανά», «Μετρητά αντί για κάρτα · {ποσό}» and «Πίσω στην απόδειξη»; NOT KNOWN (WebECR) «Τι έδειξε το τερματικό;» with
 * «Επιστράφηκε» / «Δεν επιστράφηκε», «Δήλωση», «Ρωτήστε ξανά τον πάροχο», its check, «Μην επιστρέψετε ξανά.» and «Δήλωση
 * αργότερα»; the answer left on the device and support's with «Πίσω στην απόδειξη» alone. An ended licence (U-245.7)
 * writes nothing: the way back alone.
 */
function failBodyOf(
	run: TillRefundRun,
	kind: TillSaleFailPage['kind'],
	context: TillRefundFailContext,
	locale: Locale
): Pick<TillSaleFailPage, 'choice' | 'notice' | 'primary' | 'status' | 'back'> {
	const options = { locale };
	const back = button('to-cart', m.payments_sale_add_back({}, options));
	const none = { choice: null, notice: null, primary: [], status: null, back };
	const amount = tillAmountText(Math.abs(run.amountInCents), locale);
	switch (kind) {
		case 'declined':
		case 'failed':
		case 'cancelled':
		case 'timeout':
		case 'noanswer':
			return context.readOnly
				? none
				: {
						...none,
						primary: [
							button('again', m.payments_sale_fail_retry({}, options), 'contrast'),
							button('cash', m.till_refund_cash({ amount }, options))
						]
					};
		case 'uncertain': {
			const { pick } = context;
			const { creditNote } = run.refund;
			const declare =
				pick === 'paid'
					? m.till_refund_fail_declare_paid({}, options)
					: pick === 'not'
						? m.till_refund_fail_declare_not({}, options)
						: m.payments_sale_fail_decide_action({}, options);
			const paidNote = m.till_refund_fail_decide_paid_note(
				{ code: creditNote.code, number: creditNote.number },
				options
			);
			const notNote = m.till_refund_fail_decide_not_note({}, options);
			return {
				choice: {
					title: m.payments_sale_fail_decide_title({}, options),
					options: [
						{ value: 'paid', label: m.till_refund_answer_title({}, options), note: paidNote },
						{ value: 'not', label: m.till_refund_fail_decide_not({}, options), note: notNote }
					],
					value: pick,
					error:
						context.tried && pick === null ? m.payments_sale_fail_decide_missing({}, options) : null
				},
				notice: {
					title: m.till_refund_fail_hold_title({}, options),
					line: m.till_refund_fail_hold_body({ terminal: namesOf(run).terminal }, options),
					at: 'after'
				},
				primary: context.readOnly
					? []
					: [
							button('declare', declare, 'contrast'),
							button('ask', m.payments_sale_fail_ask_action({}, options))
						],
				status: checkOf(run, context.asking, locale),
				back: button('later', m.payments_sale_fail_later({}, options))
			};
		}
		case 'devwait':
			return { ...none, status: null };
		default:
			return none;
	}
}

/**
 * 🔴 D-W64-48 · D-W64-43 (screen 133 «Δεν έγινε», `docs.js` `rfBody` `fail`): ONE card refund that ended without «yes» as
 * 114's page in words — 113's column and card WITHOUT the steps (the line runs only while the device's answer is awaited),
 * the title and its sentence of the case, NO red, the case's body. «Δεν επιστράφηκε τίποτα· το πιστωτικό δεν κόπηκε και
 * η απόδειξη μένει όπως ήταν.»
 */
export function tillRefundFailPage(
	run: TillRefundRun,
	context: TillRefundFailContext,
	locale: Locale
): TillSaleFailPage {
	const kind = tillSaleFailKind(run, false);
	const { title, lead } = failWordsOf(run, kind, locale);
	const card = cardOf(run, context, locale);
	return {
		kind,
		eyebrow: eyebrowOf(run, context.invoice, locale),
		number: String(run.refund.creditNote.number),
		title,
		lead,
		amount: card.amount,
		where: card.where,
		summary: card.summary,
		line: kind === 'devwait',
		...failBodyOf(run, kind, context, locale)
	};
}

/** 🔴 D-W64-44: the reservation key of ONE «Μετρητά αντί για κάρτα» — the payment's id and a new random one, never a word of a person. */
export function tillRefundCashKey(attemptId: string, random: string): string {
	return `till-refund-cash:${attemptId}:${random}`;
}

/**
 * 🔴 D-W64-48 · D-W62-D6 (precedent 114 «Δοκιμάστε ξανά»): the NEW refund of the original with the same way (card or IRIS,
 * its provider), the same device (`targetStationId`: the device it ran on, the one it was paid on) and the same way to the
 * patient — through the preview as it is now (D-W64-33): it must take a credit note, its series free, the card / IRIS of
 * that provider still taking the money back, a mobile / an email kept by the server. `null` when anything is missing or
 * changed: then 132 opens.
 */
export function tillRefundAgainPlan(
	run: TillRefundRun,
	preview: TillCreditPreview,
	printStationId: string | null
): TillCreditPlan | null {
	const card = tillCreditCardWay(preview);
	const method: 'pos' | 'iris' = run.method === 'iris' ? 'iris' : 'pos';
	const delivery = run.delivery.method;
	if (!preview.allowed || preview.notices.busy !== null || !delivery) return null;
	if (!card?.available || card.method !== method || card.provider !== run.place.provider)
		return null;
	if (delivery !== 'PRINT') {
		const kept = preview.delivery.method === delivery && preview.delivery.recipientMasked !== null;
		if (!kept) return null;
	}
	const target = run.place.kind === 'target-device' ? run.place.id : null;
	return {
		method,
		...(card.provider ? { provider: card.provider } : {}),
		...(target ? { targetStationId: target } : {}),
		delivery,
		...(printStationId ? { printStationId } : {})
	};
}
