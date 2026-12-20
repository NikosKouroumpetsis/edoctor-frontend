import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { zonedDay } from '$shared/lib/format';
import { isUuid } from '$shared/lib/ids';
import type { TillSaleRun, TillSaleRunProviderSays } from '$modules/till/api/attempts';
import type { TillSaleCart, TillSaleCheckoutPlan } from '$modules/till/api/cart';
import { tillHomeClock, tillHomeWhen } from '$modules/till/lib/home';
import { tillAmountText } from '$modules/till/lib/items';
import { tillPaymentProviderName } from '$modules/till/lib/pay-methods';
import { tillSaleCountText } from '$modules/till/lib/sale';
import {
	TILL_SALE_PAY_EMPTY_DRAFT,
	tillSalePayPlaceId,
	tillSalePayPlan,
	type TillSalePayDraft,
	type TillSalePayOffice
} from '$modules/till/lib/sale-pay';
import { tillSaleRunEyebrow, tillSaleRunWhere } from '$modules/till/lib/sale-run';

type Locale = 'el' | 'en';

/**
 * 🔴 D-W62-DD: where ONE rule sends the page of a payment — its outcome first: the doctor's own cancel before anything
 * opened ⇒ 112 with «Η χρέωση ακυρώθηκε…» (`pay-cancelled`), stated «Δεν πληρώθηκε» ⇒ 112 with «Το τερματικό
 * ελευθερώθηκε…» (`pay-freed`), any other ⇒ 114 (`fail`); else its issued receipt ⇒ 115 (`done`, 113's «Πληρώθηκε» until
 * 115); else 113 (`run`).
 */
export type TillSaleRunRoute = 'run' | 'fail' | 'done' | 'pay-cancelled' | 'pay-freed';

export function tillSaleRunRoute(run: TillSaleRun): TillSaleRunRoute {
	if (run.outcome === 'cancelled-before-start') return 'pay-cancelled';
	if (run.outcome === 'declared-not-paid') return 'pay-freed';
	if (run.outcome !== null) return 'fail';
	return run.documentId !== null ? 'done' : 'run';
}

/**
 * 🔴 D-W62-D4: the earlier payment's address (113 / 114's, in the page's language) with the receipt that waits open as
 * `?from` — another receipt's server id alone (anything else is never written); the ONE writer of an address's search in
 * the till.
 */
export function tillSaleHeldAddress(runAddress: string, fromCartId: string): string {
	return isUuid(fromCartId) ? `${runAddress}?from=${encodeURIComponent(fromCartId)}` : runAddress;
}

/**
 * 🔴 D-W62-D5 … D9 (`sale.js` `q14`): which case of 114 the page shows — NOT PAID (`declined`, `failed`, `cancelled`,
 * `timeout`, `noanswer`), NOT KNOWN (`uncertain`; `held` when it is the earlier payment that holds the terminal), the web's
 * device that has not answered yet (`devwait`), support's (`review`), and the connection lost at the charge (`lost`, 112).
 */
export type TillSaleFailKind =
	| 'declined'
	| 'failed'
	| 'cancelled'
	| 'timeout'
	| 'noanswer'
	| 'uncertain'
	| 'held'
	| 'devwait'
	| 'review'
	| 'lost';

/** What a button of 114 does; 🔴 D-W64-44 (screen 133) `cash`: «Μετρητά αντί για κάρτα · {ποσό}» of a card refund. */
export type TillSaleFailAction =
	| 'cash'
	| 'again'
	| 'other'
	| 'to-cart'
	| 'declare'
	| 'ask'
	| 'later'
	| 'to-pay'
	| 'to-till'
	| 'continue';

export type TillSaleFailButton = {
	action: TillSaleFailAction;
	label: string;
	tone: 'contrast' | 'outline';
};

/** What the doctor says the terminal showed. */
export type TillSaleFailPick = 'paid' | 'not';

export type TillSaleFailChoice = {
	title: string;
	options: { value: TillSaleFailPick; label: string; note: string }[];
	value: TillSaleFailPick | null;
	error: string | null;
};

/**
 * 🔴 D-W62-D5: the page in words — the series and its number, the title and its sentence, the card (amount, where,
 * «{ν} είδη · {πελάτης} · {ώρα}», the line only while it waits), «Τι έδειξε το τερματικό;», the box «Μη χρεώσετε ξανά.»
 * (before or after the buttons), the buttons, one line of the state (the provider's check, the wait), the way back.
 */
export type TillSaleFailPage = {
	kind: TillSaleFailKind;
	eyebrow: string | null;
	number: string | null;
	title: string;
	lead: string;
	amount: string;
	where: string | null;
	summary: string;
	line: boolean;
	choice: TillSaleFailChoice | null;
	notice: { title: string; line: string; at: 'before' | 'after' } | null;
	primary: TillSaleFailButton[];
	status: string | null;
	back: TillSaleFailButton | null;
};

/**
 * How the page stands beside the payment: the doctor's pick and whether «Δήλωση» was pressed without one, a question to
 * the provider on its way, 🔴 D-W62-D4 · D7 the receipt of `?from` that waits open (its amount) when this is the earlier
 * payment that holds the terminal, and 🔴 D-W62-D9 the answer of «Δοκιμάστε ξανά» that never came (`lost`).
 */
export type TillSaleFailContext = {
	pick: TillSaleFailPick | null;
	tried: boolean;
	asking: boolean;
	held: { amountInCents: number } | null;
	lost: boolean;
};

/** 🔴 D-W62-D5 (`sale.js` `failText`): the case of a payment's outcome (`held` for the earlier one of `?from`). */
export function tillSaleFailKind(run: TillSaleRun, held: boolean): TillSaleFailKind {
	switch (run.outcome) {
		case 'declined':
			return 'declined';
		case 'cancelled-at-terminal':
		case 'cancelled-in-provider-app':
		case 'cancelled-on-device':
			return 'cancelled';
		case 'timed-out':
			return 'timeout';
		case 'closed-without-answer':
			return 'noanswer';
		case 'uncertain':
			return held ? 'held' : 'uncertain';
		case 'manual-review':
			return 'review';
		case 'awaiting-target-answer':
			return 'devwait';
		default:
			return 'failed';
	}
}

/**
 * 🔴 D-W62-DA (precedent 96, D-118): an instant of the server on the platform's clock — «15:08» on the server's day, its
 * date on another; «σήμερα 15:08» for the earlier payment (`today`).
 */
export function tillSaleFailWhen(
	at: number | null,
	serverAt: number | null,
	today: boolean,
	locale: Locale
): string {
	if (at === null) return '';
	const iso = new Date(at).toISOString();
	const day = zonedDay(serverAt ?? at, PLATFORM_TIME_ZONE);
	const when = tillHomeWhen(iso, day, locale);
	return today && zonedDay(at, PLATFORM_TIME_ZONE) === day
		? m.payments_sale_fail_today({ time: when }, { locale })
		: when;
}

/** 🔴 D-W62-DA: «15:12» of an instant of the server on the platform's clock; `''` for none. */
function clockOf(at: number | null): string {
	return at === null ? '' : tillHomeClock(new Date(at).toISOString());
}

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

/**
 * 🔴 D-W62-CD · CF · DE (`sale.js:398` `{Συσκευή}`): who a sentence names — another device of the office by its name
 * («η συσκευή «{όνομα}»»), else the provider (the application's own device, a nameless place; never a WebECR terminal).
 */
function deviceOf(run: TillSaleRun): string | null {
	return run.place.kind === 'target-device' && run.place.name ? run.place.name : null;
}

const providerOf = (run: TillSaleRun) => tillPaymentProviderName(run.place.provider);

/** The terminal's name in «Το τερματικό «{τερματικό}» …», else its provider's. */
const terminalOf = (run: TillSaleRun) => run.place.name ?? providerOf(run);

/** 🔴 D-W62-D5 · D6 · D7 · D9 · DD (`sale.js` `failText`): the title and its sentence of each case. */
function wordsOf(
	run: TillSaleRun,
	kind: TillSaleFailKind,
	context: TillSaleFailContext,
	locale: Locale
) {
	const options = { locale };
	const provider = providerOf(run);
	const device = deviceOf(run);
	switch (kind) {
		case 'declined':
			return {
				title: m.payments_sale_fail_declined_title({}, options),
				lead: m.payments_sale_fail_declined_lead({}, options)
			};
		case 'failed':
			return {
				title: m.payments_sale_fail_declined_title({}, options),
				lead: m.payments_sale_fail_none({}, options)
			};
		case 'cancelled': {
			const lead =
				run.outcome === 'cancelled-at-terminal'
					? m.payments_sale_fail_cancelled_lead_terminal({}, options)
					: run.outcome === 'cancelled-on-device' && device
						? m.payments_sale_fail_cancelled_lead_device({ device }, options)
						: m.payments_sale_fail_cancelled_lead_provider({ provider }, options);
			return { title: m.payments_sale_fail_cancelled_title({}, options), lead };
		}
		case 'timeout':
			return {
				title: m.payments_sale_fail_timeout_title({}, options),
				lead:
					run.place.kind === 'webecr'
						? m.payments_sale_fail_none({}, options)
						: device
							? m.payments_sale_fail_timeout_lead_device({ device }, options)
							: m.payments_sale_fail_timeout_lead_provider({ provider }, options)
			};
		case 'noanswer':
			return {
				title: m.payments_sale_fail_noanswer_title({}, options),
				lead: device
					? m.payments_sale_fail_noanswer_lead_device({ device }, options)
					: m.payments_sale_fail_noanswer_lead_provider({ provider }, options)
			};
		case 'held':
			return {
				title: m.payments_sale_fail_held_title({}, options),
				lead: m.payments_sale_fail_held_lead(
					{
						terminal: terminalOf(run),
						amount: tillAmountText(context.held?.amountInCents ?? 0, locale)
					},
					options
				)
			};
		case 'uncertain': {
			const answer = saidOf(run.providerSays, locale);
			return {
				title: m.payments_sale_fail_uncertain_title({}, options),
				lead: answer
					? m.payments_sale_fail_uncertain_lead_said({ answer }, options)
					: m.payments_sale_fail_uncertain_lead({}, options)
			};
		}
		case 'devwait':
			return {
				title: m.payments_sale_fail_devwait_title({ device: device ?? provider }, options),
				lead: m.payments_sale_fail_devwait_lead({ provider, device: device ?? provider }, options)
			};
		case 'review':
			return {
				title: m.payments_sale_fail_review_title({}, options),
				lead: m.payments_sale_fail_review_lead({}, options)
			};
		default:
			return {
				title: m.payments_sale_fail_lost_title({}, options),
				lead: m.payments_sale_fail_lost_lead({}, options)
			};
	}
}

/**
 * 🔴 D-W62-D7 (`sale.js` `failBody`): «Τι έδειξε το τερματικό;» — two rows, the second line of each changing once it is
 * picked (what will happen: the receipt issued with its number, or open again — cancelled for the earlier payment); with
 * no pick after «Δήλωση», «Διαλέξτε τι έδειξε το τερματικό.».
 */
function choiceOf(
	run: TillSaleRun,
	held: boolean,
	context: TillSaleFailContext,
	locale: Locale
): TillSaleFailChoice {
	const options = { locale };
	const { pick } = context;
	return {
		title: m.payments_sale_fail_decide_title({}, options),
		options: [
			{
				value: 'paid',
				label: m.payments_sale_fail_decide_paid({}, options),
				note:
					pick === 'paid'
						? m.payments_sale_fail_decide_paid_picked(
								{ code: run.series.code, number: run.series.number },
								options
							)
						: m.payments_sale_fail_decide_paid_hint({}, options)
			},
			{
				value: 'not',
				label: m.payments_sale_fail_decide_not_paid({}, options),
				note:
					pick !== 'not'
						? m.payments_sale_fail_decide_not_paid_hint({}, options)
						: held
							? m.payments_sale_fail_decide_not_paid_picked_held({}, options)
							: m.payments_sale_fail_decide_not_paid_picked({}, options)
			}
		],
		value: pick,
		error: context.tried && pick === null ? m.payments_sale_fail_decide_missing({}, options) : null
	};
}

/** 🔴 D-W62-D7 (`sale.js` `ask`): the provider's check — asking now, its word with its time, or no answer yet. */
function checkOf(run: TillSaleRun, asking: boolean, locale: Locale): string | null {
	const options = { locale };
	if (asking) return m.payments_sale_fail_ask_asking({}, options);
	const time = clockOf(run.providerCheckedAt);
	if (!time) return null;
	const answer = saidOf(run.providerSays, locale);
	return answer
		? m.payments_sale_fail_ask_said({ time, answer }, options)
		: m.payments_sale_fail_ask_none({ time }, options);
}

const button = (
	action: TillSaleFailAction,
	label: string,
	tone: TillSaleFailButton['tone'] = 'outline'
): TillSaleFailButton => ({ action, label, tone });

/**
 * 🔴 D-W62-D5 … D9 · U-282 (`sale.js` `failBody`): what stands under the card of each case — NOT PAID «Δοκιμάστε ξανά»,
 * «Άλλος τρόπος πληρωμής» and «Πίσω στην απόδειξη» (with «Αν … έδειξε έγκριση, μη χρεώσετε ξανά.» above them when the
 * server closed it with no answer); NOT KNOWN the rows, «Δήλωση», «Ρωτήστε ξανά τον πάροχο», its check, «Μη χρεώσετε
 * ξανά.» and «Δήλωση αργότερα» («Πίσω στην πληρωμή» for the earlier payment); the device's wait until the server closes
 * it and «Πίσω στο ταμείο»; support's box and «Πίσω στο ταμείο». The way back is always a framed button.
 */
function bodyOf(
	run: TillSaleRun,
	kind: TillSaleFailKind,
	context: TillSaleFailContext,
	locale: Locale
): Pick<TillSaleFailPage, 'choice' | 'notice' | 'primary' | 'status' | 'back'> {
	const options = { locale };
	const none = { choice: null, notice: null, primary: [], status: null, back: null };
	const toTill = button('to-till', m.payments_sale_run_back_to_till({}, options));
	switch (kind) {
		case 'declined':
		case 'failed':
		case 'cancelled':
		case 'timeout':
		case 'noanswer': {
			const device = run.place.kind !== 'this-device';
			const notice =
				kind === 'noanswer'
					? {
							title: device
								? m.payments_sale_fail_noanswer_warn_device({}, options)
								: m.payments_sale_fail_noanswer_warn_provider(
										{ provider: providerOf(run) },
										options
									),
							line: m.payments_sale_fail_noanswer_body({}, options),
							at: 'before' as const
						}
					: null;
			return {
				...none,
				notice,
				primary: [
					button('again', m.payments_sale_fail_retry({}, options), 'contrast'),
					button('other', m.payments_sale_run_other_method({}, options))
				],
				back: button('to-cart', m.payments_sale_add_back({}, options))
			};
		}
		case 'uncertain':
		case 'held': {
			const held = kind === 'held';
			const declare =
				context.pick === 'paid'
					? m.payments_sale_fail_decide_action_paid({}, options)
					: context.pick === 'not'
						? m.payments_sale_fail_decide_action_not_paid({}, options)
						: m.payments_sale_fail_decide_action({}, options);
			return {
				choice: choiceOf(run, held, context, locale),
				notice: {
					title: m.payments_sale_fail_hold_title({}, options),
					line: m.payments_sale_fail_hold_body({ terminal: terminalOf(run) }, options),
					at: 'after'
				},
				primary: [
					button('declare', declare, 'contrast'),
					button('ask', m.payments_sale_fail_ask_action({}, options))
				],
				status: checkOf(run, context.asking, locale),
				back: held
					? button('to-pay', m.payments_sale_fail_held_back({}, options))
					: button('later', m.payments_sale_fail_later({}, options))
			};
		}
		case 'devwait':
			return {
				...none,
				status: run.closesAt
					? m.payments_sale_fail_devwait_until({ time: clockOf(run.closesAt) }, options)
					: null,
				back: toTill
			};
		case 'review':
			return {
				...none,
				notice: {
					title: m.payments_sale_fail_hold_title({}, options),
					line: m.payments_sale_fail_review_body(
						{ code: run.series.code, number: run.series.number },
						options
					),
					at: 'before'
				},
				back: toTill
			};
		default:
			return {
				...none,
				primary: [button('continue', m.payments_sale_fail_lost_action({}, options), 'contrast')]
			};
	}
}

/**
 * 🔴 D-W62-D5 … D9 · DA (screen 114 «Η πληρωμή δεν ολοκληρώθηκε», `sale.js` `failPage`): ONE payment that did not end in
 * «Πληρώθηκε» as its page in words — 113's column and card WITHOUT the steps (the line runs only while a device's answer
 * is awaited), the title and its sentence of the case, NO red (the title says it), the case's body; every time the
 * server's, on the platform's clock.
 */
export function tillSaleFailPage(
	run: TillSaleRun,
	context: TillSaleFailContext,
	locale: Locale
): TillSaleFailPage {
	const options = { locale };
	const held = context.held !== null && run.outcome === 'uncertain';
	const kind = context.lost ? 'lost' : tillSaleFailKind(run, held);
	const { title, lead } = wordsOf(run, kind, context, locale);
	const when = context.lost ? '' : tillSaleFailWhen(run.startedAt, run.serverAt, held, locale);
	return {
		kind,
		eyebrow: tillSaleRunEyebrow(run, locale),
		number: String(run.series.number),
		title,
		lead,
		amount: tillAmountText(run.amountInCents, locale),
		where: tillSaleRunWhere(run, locale),
		summary: [
			tillSaleCountText(run.itemCount, locale),
			run.customerName ?? m.payments_customer_type_citizen({}, options),
			when
		]
			.filter(Boolean)
			.join(' · '),
		line: kind === 'devwait',
		...bodyOf(run, kind, context, locale)
	};
}

/** What 112 knows of the payment whose answer never came (D-W62-D4 · D9): its words as 112 shows them. */
export type TillSaleLostFacts = {
	eyebrow: string | null;
	number: string | null;
	amount: string;
	where: string | null;
	summary: string;
};

/**
 * 🔴 D-W62-D4 · D9 (`q14=lost`, inside 112's address): «Η σύνδεση χάθηκε τη στιγμή της χρέωσης» — 112's receipt on 114's
 * card and ONE «Συνέχεια» (the same checkout with the same key). No time: no answer of the server gave one (D-W62-DA).
 */
export function tillSaleLostPage(facts: TillSaleLostFacts, locale: Locale): TillSaleFailPage {
	const options = { locale };
	return {
		kind: 'lost',
		...facts,
		title: m.payments_sale_fail_lost_title({}, options),
		lead: m.payments_sale_fail_lost_lead({}, options),
		line: false,
		choice: null,
		notice: null,
		primary: [button('continue', m.payments_sale_fail_lost_action({}, options), 'contrast')],
		status: null,
		back: null
	};
}

/**
 * 🔴 D-W62-D6 · DE (round B of 115): the place of the payment among the office's places now — by the server's id of the
 * place (`place.id`, `w62-b14b`): an ACTIVE terminal of that id, or a device of that id with a card of the same provider;
 * else none (a place no longer there, a payment without its id).
 */
function placeIdOf(run: TillSaleRun, office: TillSalePayOffice): string | null {
	const { kind, id, provider } = run.place;
	if (!id) return null;
	const same = (other: string) => other.toLowerCase() === id.toLowerCase();
	if (kind === 'webecr') {
		const found = office.terminals.find(
			(terminal) => terminal.state === 'active' && same(terminal.id)
		);
		return found ? tillSalePayPlaceId('terminal', found.id) : null;
	}
	if (kind !== 'target-device') return null;
	const found = office.stations.find(
		(station) => same(station.id) && station.card?.provider === provider
	);
	return found ? tillSalePayPlaceId('device', found.id) : null;
}

/**
 * 🔴 D-W62-D6 · DB · EC («Δοκιμάστε ξανά»): the NEW checkout with the same way, the same place (by its id) and the same
 * receipt's way as the payment says — through 112's ONE plan, with the receipt as it is now and this browser's station.
 * `null` when anything is missing or changed (a recipient typed by hand and not kept, a terminal or a device no longer
 * there or not taking a payment, another receipt, no station of this browser yet): then 112 opens.
 */
export function tillSaleFailAgainPlan(
	run: TillSaleRun,
	cart: TillSaleCart,
	office: TillSalePayOffice,
	printStationId: string | null,
	locale: Locale
): TillSaleCheckoutPlan | null {
	const delivery = run.delivery.method;
	const place = placeIdOf(run, office);
	if (!printStationId || !delivery || !place) return null;
	if (cart.id.toLowerCase() !== run.cartId?.toLowerCase()) return null;
	const method = run.method === 'iris' ? 'iris' : 'pos';
	const draft: TillSalePayDraft = { ...TILL_SALE_PAY_EMPTY_DRAFT, method, place, delivery };
	const plan = tillSalePayPlan(cart, office, draft, printStationId, locale);
	if (!plan || plan.method !== method || plan.delivery !== delivery) return null;
	const chosen = plan.terminalId
		? tillSalePayPlaceId('terminal', plan.terminalId)
		: plan.targetStationId
			? tillSalePayPlaceId('device', plan.targetStationId)
			: null;
	return chosen === place ? plan : null;
}
