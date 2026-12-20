import { m } from '$paraglide/messages.js';
import { clampTextLength } from '$shared/lib/text';
import type {
	TillSaleBlocker,
	TillSaleCart,
	TillSaleCheckoutPlan,
	TillSaleDelivery,
	TillSaleDeliveryRefusal,
	TillSalePayRow
} from '$modules/till/api/cart';
import type {
	TillCardProvider,
	TillCardStation,
	TillWebEcrTerminal
} from '$modules/till/api/terminals';
import {
	TILL_SALE_PAY_CASH_GIVEN_MAX_CENTS,
	TILL_SALE_PAY_MOBILE_MAX_LENGTH,
	TILL_SALE_PAY_REFERENCE_MAX_LENGTH
} from '$modules/till/config';
import {
	tillCustomerEmailProblem,
	tillCustomerEmailTyped,
	tillCustomerTyped
} from '$modules/till/lib/customer';
import { tillAmountText } from '$modules/till/lib/items';
import { tillSaleMissingServices } from '$modules/till/lib/sale-appointment';
import {
	TILL_PAY_METHOD_KINDS,
	tillPayMethodLabel,
	tillPaymentProviderName,
	type TillPayMethodKind
} from '$modules/till/lib/pay-methods';
import {
	tillSaleAmountCents,
	tillSaleAmountTyped,
	tillSaleCountText,
	tillSaleItemCount,
	tillSaleSeriesLine
} from '$modules/till/lib/sale';

type Locale = 'el' | 'en';

export type TillSalePayDraft = {
	method: TillPayMethodKind | null;
	place: string | null;
	delivery: TillSaleDelivery | null;
	given: string;
	reference: string;
	sms: string;
	email: string;
	tried: boolean;
};

export const TILL_SALE_PAY_EMPTY_DRAFT: TillSalePayDraft = {
	method: null,
	place: null,
	delivery: null,
	given: '',
	reference: '',
	sms: '',
	email: '',
	tried: false
};

/**
 * 🔴 D-W63-23 · D-W63-27 (screen 125 ⇒ 112): this browser's own station in the receipt's office — its id (the WebECR terminals
 * it hides) and whether it prints («Τυπώνει αποδείξεις», `browserColorPrintEnabled`).
 */
export type TillSalePayOwn = { stationId: string; prints: boolean };

/**
 * The office of the receipt as 112 reads it: its devices with their cards (121's read), its WebECR terminals, and 🔴 D-W63-23
 * this browser's own station there (`null`/absent: none yet — the one made with the first payment prints and hides nothing).
 */
export type TillSalePayOffice = {
	stations: readonly TillCardStation[];
	terminals: readonly TillWebEcrTerminal[];
	own?: TillSalePayOwn | null;
};

export type TillSalePayRowView = {
	id: string;
	name: string;
	line: string | null;
	chosen: boolean;
	off: boolean;
};

export type TillSalePayView = {
	eyebrow: string | null;
	number: string | null;
	amount: string;
	summary: string;
	who: string;
	blocked: boolean;
	cardDown: boolean;
	methods: TillSalePayRowView[];
	method: TillPayMethodKind | null;
	given: { short: boolean; text: string } | null;
	cash: boolean;
	reference: boolean;
	where: { title: string; rows: TillSalePayRowView[] } | null;
	deliveries: TillSalePayRowView[];
	/**
	 * 🔴 D-W63-52: this device does not print and the doctor keeps Email and SMS off — «Εκτύπωση» unavailable, the note with
	 * its way to 128, «Πληρωμή» locked.
	 */
	deliveryClosed: boolean;
	field: { kind: 'sms' | 'email'; error: string | null } | null;
	foot: string | null;
	action: { label: string; short: string; disabled: boolean };
	reason: string | null;
	barReason: string | null;
};

type Target =
	| { kind: 'terminal'; terminalId: string }
	| { kind: 'device'; stationId: string; provider: TillCardProvider };

type Place = TillSalePayRowView & { target: Target; prints: boolean; device: string | null };

type Method = { key: TillPayMethodKind; available: boolean; places: Place[] };

type Choice = {
	methods: Method[];
	method: Method | null;
	place: Place | null;
	delivery: TillSaleDelivery | null;
	printable: boolean;
	stored: { sms: boolean; email: boolean };
};

const TERMINAL_WAYS: readonly TillPayMethodKind[] = ['pos', 'iris'];

/** 🔴 D-W62-BA · D-W62-D6: the id of a place of «Πού» — a WebECR terminal's, or a device's of the office, by its id. */
export function tillSalePayPlaceId(kind: 'terminal' | 'device', id: string): string {
	return `${kind}:${id}`;
}
const GREEK_MOBILE = /^(?:\+?30)?(69\d{8})$/u;

// 🔴 D-W62-GA (`sale.js:136-138` `why` / `whyShort`): the receipt's own rules — a service of the appointment without an item
// is said before them (the empty receipt of an appointment whose one service has no item asks for the item, not for one).
const RECEIPT_RULES: readonly TillSaleBlocker[] = [
	'CART_EMPTY',
	'COUNTERPART_REQUIRED',
	'TAX_ANSWER_MISSING',
	'CART_RULES'
];

/**
 * 🔴 D-W62-B7 · D-W62-GA: the ONE lock said — the server's first, except that `APPOINTMENT_ITEM_MISSING` comes before the
 * receipt's own rules; `null` none.
 */
function firstBlocker(blockers: readonly TillSaleBlocker[]): TillSaleBlocker | null {
	if (!blockers.includes('APPOINTMENT_ITEM_MISSING')) return blockers[0] ?? null;
	const before = blockers.find(
		(blocker) => blocker !== 'APPOINTMENT_ITEM_MISSING' && !RECEIPT_RULES.includes(blocker)
	);
	return before ?? 'APPOINTMENT_ITEM_MISSING';
}

/** 🔴 D-W62-GA: «Διαλέξτε είδος για την «{υπηρεσία}».» of the first service without an item; the bar's words without one. */
function missingItemWords(cart: TillSaleCart, locale: Locale): string {
	const [service] = tillSaleMissingServices(cart);
	return service
		? m.payments_sale_appointment_reason({ service: service.title }, { locale })
		: m.payments_sale_pay_bar_item({}, { locale });
}

/** 🔴 D-W62-B7 (`sale.js` `why`): the long words of each lock of «Πληρωμή» — those of 107 … 110, the old till's for the rest. */
function blockerWords(blocker: TillSaleBlocker, cart: TillSaleCart, locale: Locale): string {
	const options = { locale };
	switch (blocker) {
		case 'APPOINTMENT_ITEM_MISSING':
			return missingItemWords(cart, locale);
		case 'ACCOUNT_BLOCKED':
			// Rewritten by w64-w6c (D-W64-6H): a blocked account is told by its title (before: «… θέλει έλεγχο»).
			return m.till_attention_provider_title({}, options);
		case 'SERIES_BUSY':
			return m.payments_checkout_blocker_series_busy({}, options);
		case 'CART_NOT_ACTIVE':
			return m.payments_checkout_blocker_cart_not_active({}, options);
		case 'SERIES_MISSING':
			return m.payments_checkout_blocker_series_missing({}, options);
		case 'CART_EMPTY':
			return m.payments_sale_lines_hint({}, options);
		case 'COUNTERPART_REQUIRED':
			return m.payments_sale_customer_required({}, options);
		case 'TAX_ANSWER_MISSING':
			return m.payments_sale_taxes_reason({}, options);
		case 'CART_RULES':
			return m.payments_sale_lines_over_reason({}, options);
	}
}

/** 🔴 D-W62-BG · D-W62-BJ (`sale.js` `whyShort`): the same lock in the bar's short words — every lock has its own. */
function blockerShort(blocker: TillSaleBlocker, locale: Locale): string {
	const options = { locale };
	switch (blocker) {
		case 'ACCOUNT_BLOCKED':
			return m.payments_sale_pay_bar_provider({}, options);
		case 'SERIES_BUSY':
			return m.payments_sale_pay_bar_busy({}, options);
		case 'CART_NOT_ACTIVE':
			return m.payments_sale_pay_bar_closed({}, options);
		case 'SERIES_MISSING':
			return m.payments_sale_pay_bar_series({}, options);
		case 'CART_EMPTY':
			return m.payments_sale_pay_bar_empty({}, options);
		case 'COUNTERPART_REQUIRED':
			return m.payments_sale_pay_bar_customer({}, options);
		case 'TAX_ANSWER_MISSING':
			return m.payments_sale_pay_bar_tax({}, options);
		case 'CART_RULES':
			return m.payments_sale_pay_bar_line({}, options);
		case 'APPOINTMENT_ITEM_MISSING':
			return m.payments_sale_pay_bar_item({}, options);
	}
}

/**
 * 🔴 D-W62-B7 (`sale.js` `why`): why «Πληρωμή» (107) and the issue (112) are locked — ONE reason: no connection first, then
 * the receipt's first `checkoutBlocker` in the server's order; `null` when nothing locks them.
 */
export function tillSalePayReason(
	cart: TillSaleCart,
	offline: boolean,
	locale: Locale
): string | null {
	if (offline) return m.till_home_offline_title({}, { locale });
	const blocker = firstBlocker(cart.blockers);
	return blocker ? blockerWords(blocker, cart, locale) : null;
}

/** 🔴 D-W62-BG: the same ONE reason in the short words of the bar below 744 («Άδεια απόδειξη», «Λείπει ο πελάτης» …). */
export function tillSalePayBarReason(
	cart: TillSaleCart,
	offline: boolean,
	locale: Locale
): string | null {
	if (offline) return m.payments_sale_pay_bar_offline({}, { locale });
	const blocker = firstBlocker(cart.blockers);
	return blocker ? blockerShort(blocker, locale) : null;
}

/** 🔴 D-W62-B9 · D-W62-17: a pair of the menu that works — at a visible place, switched on, set up for the office. */
function works(row: TillSalePayRow): boolean {
	return row.priority > 0 && row.enabled && row.configured;
}

/**
 * 🔴 D-W62-BA (web, U-246.3): where a card / an IRIS is paid — each active WebECR terminal of a WebECR pair (🔴 D-W63-23:
 * never one this browser's station hides, U-292.1), then each device of the office whose card is a working pair's, by its
 * name and provider (never «Στο κινητό μου»).
 */
function placesOf(
	pairs: readonly TillSalePayRow[],
	office: TillSalePayOffice,
	locale: Locale
): Place[] {
	const options = { locale };
	const places: Place[] = [];
	const webEcr = pairs.find((pair) => pair.provider === 'webecr');
	if (webEcr) {
		const own = office.own?.stationId ?? null;
		for (const terminal of office.terminals) {
			if (terminal.state !== 'active') continue;
			if (own && (terminal.hiddenStations ?? []).includes(own)) continue;
			const name = terminal.name ?? m.till_terminals_webecr_unnamed({ tid: terminal.tid }, options);
			places.push({
				id: tillSalePayPlaceId('terminal', terminal.id),
				name: m.payments_sale_pay_where_terminal({ terminal: name }, options),
				line: m.payments_sale_pay_where_terminal_hint({}, options),
				chosen: false,
				off: !webEcr.available,
				target: { kind: 'terminal', terminalId: terminal.id },
				prints: false,
				device: null
			});
		}
	}
	for (const station of office.stations) {
		const card = station.card;
		const pair = card && station.cardWorks && pairs.find((row) => row.provider === card.provider);
		if (!card || !pair) continue;
		places.push({
			id: tillSalePayPlaceId('device', station.id),
			name: m.payments_sale_pay_where_device(
				{ device: station.name, provider: tillPaymentProviderName(card.provider) },
				options
			),
			line:
				station.platform === 'ios'
					? m.payments_sale_pay_where_phone_hint({}, options)
					: m.payments_sale_pay_where_device_hint({}, options),
			chosen: false,
			off: !pair.available,
			target: { kind: 'device', stationId: station.id, provider: card.provider },
			prints: station.prints,
			device: station.name
		});
	}
	return places;
}

/**
 * 🔴 D-W62-B9 · D-W62-17: the ways 112 offers — the office's working ones in its order, ONE «Κάρτα» / «IRIS» for all their
 * pairs, never `free`; a card or an IRIS with nowhere to be paid is not offered at all.
 */
function methodsOf(cart: TillSaleCart, office: TillSalePayOffice, locale: Locale): Method[] {
	const working = cart.payment.methods.filter(works).sort((a, b) => a.priority - b.priority);
	const keys = [
		...new Set(
			working.flatMap((row) => TILL_PAY_METHOD_KINDS.filter((kind) => kind === row.method))
		)
	];
	return keys.flatMap((key): Method[] => {
		const pairs = working.filter((row) => row.method === key);
		const terminal = TERMINAL_WAYS.includes(key);
		const places = terminal ? placesOf(pairs, office, locale) : [];
		if (terminal && places.length === 0) return [];
		return [{ key, available: pairs.some((pair) => pair.available), places }];
	});
}

/** The receipt holds the patient's mobile / the business's email — masked by the server (U-169, D-W62-B2). */
function storedOf(cart: TillSaleCart): Choice['stored'] {
	return {
		sms: cart.patient !== null && cart.payment.smsMasked !== null,
		email: cart.customer?.kind === 'business' && cart.payment.emailMasked !== null
	};
}

/**
 * 🔴 D-W62-BB: how the receipt goes by default — a patient with a mobile ⇒ SMS (while an SMS goes), a business with an email
 * ⇒ Email, else «Εκτύπωση»; 🔴 D-W63-27 (D-W62-BI's «SMS που δεν φεύγει ⇒ Εκτύπωση» only while something prints): with no
 * «Εκτύπωση» the SMS while one goes, else the Email. 🔴 D-W63-52: only among the doctor's open ways — none left is none
 * («Πληρωμή» locked).
 */
function defaultDelivery(cart: TillSaleCart, printable: boolean): TillSaleDelivery | null {
	const stored = storedOf(cart);
	const open = cart.payment.enabled;
	const smsGoes = open.sms && cart.payment.sms.available;
	if (stored.sms && smsGoes) return 'SMS';
	if (stored.email && open.email) return 'EMAIL';
	if (printable) return 'PRINT';
	if (smsGoes) return 'SMS';
	return open.email ? 'EMAIL' : null;
}

/**
 * 🔴 D-W63-27 · D-W63-26: whether «Εκτύπωση» is offered — this browser prints (its «Τυπώνει αποδείξεις», or no station yet:
 * the first one prints), or the card is paid on a device of the office that prints (its «Τυπώνει αποδείξεις»: «… και όταν ο
 * υπολογιστής στέλνει την πληρωμή σε αυτή τη συσκευή»).
 */
function printableOf(
	office: TillSalePayOffice,
	method: Method | null,
	place: Place | null
): boolean {
	const browserPrints = !office.own || office.own.prints;
	const onDevice = method !== null && TERMINAL_WAYS.includes(method.key) && place?.prints === true;
	return browserPrints || onDevice;
}

/** 112 as the doctor left it: the way (else the first that takes a payment now), where, and how the receipt goes. */
function choiceOf(
	cart: TillSaleCart,
	office: TillSalePayOffice,
	draft: TillSalePayDraft,
	locale: Locale
): Choice {
	const methods = methodsOf(cart, office, locale);
	const method =
		methods.find((each) => each.key === draft.method) ??
		methods.find((each) => each.available) ??
		methods[0] ??
		null;
	const place =
		method?.places.find((each) => each.id === draft.place && !each.off) ??
		method?.places.find((each) => !each.off) ??
		method?.places[0] ??
		null;
	const open = cart.payment.enabled;
	const smsOff = !cart.payment.sms.available || !open.sms;
	const printable = printableOf(office, method, place);
	const refused =
		(draft.delivery === 'SMS' && smsOff) ||
		(draft.delivery === 'EMAIL' && !open.email) ||
		(draft.delivery === 'PRINT' && !printable);
	const delivery = draft.delivery && !refused ? draft.delivery : defaultDelivery(cart, printable);
	return { methods, method, place, delivery, printable, stored: storedOf(cart) };
}

/** 🔴 D-W62-BB (the server's `PhonePolicy`): a Greek mobile typed for the SMS as the server takes it, else `null`. */
export function tillSalePayMobile(typed: string): string | null {
	const match = GREEK_MOBILE.exec(
		typed.slice(0, TILL_SALE_PAY_MOBILE_MAX_LENGTH).replace(/\s+/gu, '')
	);
	return match ? (match[1] as string) : null;
}

/** 🔴 D-W62-BB · D-W62-50: an email typed for the receipt as it is sent, else `null` (the 119's rule, 254 at most). */
export function tillSalePayEmail(typed: string): string | null {
	const email = tillCustomerEmailTyped(typed);
	return email && !tillCustomerEmailProblem(email) ? email : null;
}

/** 🔴 D-W62-B3 · U-65.6: «Αναφορά της τράπεζας» as it is sent — plain, trimmed, 40 at most; none when nothing is left. */
export function tillSalePayReference(typed: string): string | null {
	const plain = tillCustomerTyped(typed, typed.length).trim();
	return clampTextLength(plain, TILL_SALE_PAY_REFERENCE_MAX_LENGTH).trim() || null;
}

/**
 * 🔴 D-W62-B9: «Δόθηκαν» as the field keeps it — the amount rules of 108. Rewritten by D-W64-2C (U-318): what is sent is
 * `tillSalePayCashGiven`'s.
 */
export function tillSalePayGivenTyped(raw: string, locale: Locale): string {
	return tillSaleAmountTyped(raw, locale);
}

/**
 * 🔴 D-W64-2C · D-W64-2J (U-318 over D-W62-B9 / E5: «Δόθηκαν» is kept by the server now): what the checkout sends of it —
 * whole cents from the payable up to the server's 1 000 000; none with nothing typed, less than the payable or past the
 * bound (the server refuses those, 422, and the receipt must still be issued).
 */
export function tillSalePayCashGiven(payable: number, draft: TillSalePayDraft): number | null {
	const given = tillSaleAmountCents(draft.given);
	return given !== null &&
		given >= payable &&
		given > 0 &&
		given <= TILL_SALE_PAY_CASH_GIVEN_MAX_CENTS
		? given
		: null;
}

/** «Ρέστα {ποσό}», or «Λιγότερα από το πληρωτέο ({ποσό}).»; nothing until an amount is typed. */
function changeOf(typed: string, payable: number, locale: Locale): TillSalePayView['given'] {
	const given = tillSaleAmountCents(typed);
	if (given === null) return null;
	const options = { locale };
	return given < payable
		? {
				short: true,
				text: m.payments_sale_pay_given_less({ amount: tillAmountText(payable, locale) }, options)
			}
		: {
				short: false,
				text: m.payments_sale_pay_given_change(
					{ amount: tillAmountText(given - payable, locale) },
					options
				)
			};
}

/** The line under the way chosen (`sale.js` `PM_DEF`): IRIS's of 112, the 120's for the others that have one. */
function methodLine(key: TillPayMethodKind, locale: Locale): string | null {
	const options = { locale };
	switch (key) {
		case 'iris':
			return m.payments_sale_pay_method_iris({}, options);
		case 'deposit':
			return m.till_pay_methods_deposit_line({}, options);
		case 'iris-remote':
			return m.till_pay_methods_iris_remote_line({}, options);
		case 'web-banking':
			return m.till_pay_methods_web_banking_line({}, options);
		case 'credit':
			return m.till_pay_methods_credit_line({}, options);
		default:
			return null;
	}
}

/**
 * The words of a refusal of a send the server reports now (112's `receiptSms.reason`; 🔴 D-W62-E8: 115's «Στείλτε ξανά»).
 */
export function tillSaleDeliveryRefusalText(
	refusal: TillSaleDeliveryRefusal,
	locale: Locale
): string {
	const options = { locale };
	switch (refusal) {
		case 'DELIVERY_METHOD_NOT_ENABLED':
			return m.payments_delivery_refusal_delivery_method_not_enabled({}, options);
		case 'DELIVERY_METHOD_UNAVAILABLE':
			return m.payments_delivery_refusal_delivery_method_unavailable({}, options);
		case 'DELIVERY_RECIPIENT_MISSING':
			return m.payments_delivery_refusal_delivery_recipient_missing({}, options);
		case 'NO_SMS_UNITS':
			return m.payments_delivery_refusal_no_sms_units({}, options);
		case 'RECEIPT_NOT_TRANSMITTED':
			return m.payments_delivery_refusal_receipt_not_transmitted({}, options);
		case 'RECEIPT_NOT_DELIVERABLE':
			return m.payments_delivery_refusal_receipt_not_deliverable({}, options);
	}
}

/**
 * 🔴 D-W62-BB · D-W62-BJ: the SMS row's line — why it cannot go now; else the patient's mobile masked, with «μένουν {ν} SMS»
 * ONLY when the platform counts the units (`unitsLeft` a number; `null`: the receipt provider sends it, none is spent).
 */
function smsLineOf(cart: TillSaleCart, choice: Choice, locale: Locale): string | null {
	const options = { locale };
	const sms = cart.payment.sms;
	if (!sms.available && sms.refusal) return tillSaleDeliveryRefusalText(sms.refusal, locale);
	const count = sms.unitsLeft === null ? null : new Intl.NumberFormat(locale).format(sms.unitsLeft);
	if (choice.stored.sms && cart.patient) {
		const to = { name: cart.patient.name, mobile: cart.payment.smsMasked ?? '' };
		return count === null
			? m.payments_sale_pay_delivery_sms_to_plain(to, options)
			: m.payments_sale_pay_delivery_sms_to({ ...to, count }, options);
	}
	return count === null ? null : m.payments_sale_pay_delivery_sms_left({ count }, options);
}

/**
 * 🔴 D-W62-BB (`sale.js` `payBody`): the three ways the receipt reaches the patient — «Εκτύπωση» from the browser or on the
 * device paying that prints (D-W62-BJ: by its name in «»), SMS (`smsLineOf`), Email (the business's masked). 🔴 D-W63-27:
 * «Εκτύπωση» only while something prints (`printableOf`). 🔴 D-W63-52 (screen 128): SMS and Email only while the doctor
 * keeps them open; nothing prints and both are off — «Εκτύπωση» stays, unavailable (`isTillSalePayDeliveryClosed`).
 */
function deliveriesOf(cart: TillSaleCart, choice: Choice, locale: Locale): TillSalePayRowView[] {
	const options = { locale };
	const onDevice =
		choice.method && TERMINAL_WAYS.includes(choice.method.key) && choice.place?.prints
			? choice.place.device
			: null;
	const sms = cart.payment.sms;
	const rows: TillSalePayRowView[] = [
		{
			id: 'PRINT',
			name: m.payments_sale_pay_delivery_print({}, options),
			line: onDevice
				? m.payments_sale_pay_delivery_on_device({ device: onDevice }, options)
				: m.payments_sale_pay_delivery_browser({}, options),
			chosen: choice.delivery === 'PRINT',
			off: false
		},
		{
			id: 'SMS',
			name: m.payments_delivery_method_sms({}, options),
			line: smsLineOf(cart, choice, locale),
			chosen: choice.delivery === 'SMS',
			off: !sms.available
		},
		{
			id: 'EMAIL',
			name: m.payments_delivery_method_email({}, options),
			line: choice.stored.email
				? m.payments_sale_pay_delivery_email_to({ email: cart.payment.emailMasked ?? '' }, options)
				: null,
			chosen: choice.delivery === 'EMAIL',
			off: false
		}
	];
	if (isTillSalePayDeliveryClosed(cart, choice)) {
		return [{ ...rows[0], line: null, chosen: false, off: true }];
	}
	const open = cart.payment.enabled;
	return rows.filter(
		(row) =>
			(row.id === 'PRINT' && choice.printable) ||
			(row.id === 'SMS' && open.sms) ||
			(row.id === 'EMAIL' && open.email)
	);
}

/**
 * 🔴 D-W63-52 (screen 128 ⇒ 112): nothing prints for this payment and the doctor keeps Email and SMS off — «Αυτή η συσκευή
 * δεν τυπώνει, και η αποστολή με email και SMS είναι κλειστή.» (the server refuses such a payment anyway).
 */
function isTillSalePayDeliveryClosed(cart: TillSaleCart, choice: Choice): boolean {
	return !choice.printable && !cart.payment.enabled.sms && !cart.payment.enabled.email;
}

/** 🔴 D-W62-BB · BC: the field's error once the issue was tried — a mobile that is no Greek one, an email that is none. */
function fieldOf(
	choice: Choice,
	draft: TillSalePayDraft,
	locale: Locale
): TillSalePayView['field'] {
	const options = { locale };
	if (choice.delivery === 'SMS' && !choice.stored.sms) {
		const wrong = draft.tried && tillSalePayMobile(draft.sms) === null;
		return {
			kind: 'sms',
			error: wrong ? m.payments_sale_pay_delivery_mobile_error({}, options) : null
		};
	}
	if (choice.delivery === 'EMAIL' && !choice.stored.email) {
		const wrong = draft.tried && tillSalePayEmail(draft.email) === null;
		return {
			kind: 'email',
			error: wrong ? m.payments_sale_pay_delivery_email_error({}, options) : null
		};
	}
	return null;
}

/**
 * 🔴 D-W62-B8 … BD (`sale.js` `payPage` / `payBody`): 112 in words — the series with its number, the payable with «{ν} είδη ·
 * {πελάτης}», the ways, «Δόθηκαν», «Αναφορά της τράπεζας», where, the receipt's way and its field, the foot, the button —
 * «Χρέωση» for a card / IRIS, else «Έκδοση», locked by a reason, a card down or nowhere to pay (D-W62-EC: no gate).
 */
export function tillSalePayView(
	cart: TillSaleCart,
	office: TillSalePayOffice,
	draft: TillSalePayDraft,
	offline: boolean,
	locale: Locale
): TillSalePayView {
	const options = { locale };
	const choice = choiceOf(cart, office, draft, locale);
	const { method, place } = choice;
	const terminal = method !== null && TERMINAL_WAYS.includes(method.key);
	const payable = cart.totals.totalInCents;
	const amount = tillAmountText(payable, locale);
	const who =
		cart.customer?.name ?? cart.patient?.name ?? m.payments_customer_type_citizen({}, options);
	const reason = tillSalePayReason(cart, offline, locale);
	const card = choice.methods.find((each) => each.key === 'pos');
	const series = cart.series;
	const locked =
		reason !== null ||
		method === null ||
		!method.available ||
		(terminal && (place === null || place.off)) ||
		choice.delivery === null;
	return {
		eyebrow: tillSaleSeriesLine(series, locale),
		number: series?.nextNumber ? String(series.nextNumber) : null,
		amount,
		summary: `${tillSaleCountText(tillSaleItemCount(cart.lines), locale)} · ${who}`,
		who,
		blocked: cart.blockers.includes('ACCOUNT_BLOCKED'),
		cardDown: card !== undefined && !card.available,
		methods: choice.methods.map((each) => ({
			id: each.key,
			name: tillPayMethodLabel(each.key, locale),
			line: each.key === method?.key ? methodLine(each.key, locale) : null,
			chosen: each.key === method?.key,
			off: !each.available
		})),
		method: method?.key ?? null,
		cash: method?.key === 'cash',
		given: method?.key === 'cash' ? changeOf(draft.given, payable, locale) : null,
		reference: method?.key === 'iris-remote',
		where:
			terminal && method
				? {
						title:
							method.key === 'iris'
								? m.payments_sale_pay_where_qr({}, options)
								: m.payments_sale_pay_where_card({}, options),
						rows: method.places.map(({ id, name, line, off }) => ({
							id,
							name,
							line,
							off,
							chosen: id === place?.id
						}))
					}
				: null,
		deliveries: deliveriesOf(cart, choice, locale),
		deliveryClosed: isTillSalePayDeliveryClosed(cart, choice),
		field: fieldOf(choice, draft, locale),
		foot:
			series && series.nextNumber
				? m.payments_sale_pay_foot({ series: series.code, number: series.nextNumber }, options)
				: null,
		action: {
			label: terminal
				? m.payments_sale_pay_charge_amount({ amount }, options)
				: m.payments_sale_pay_issue_receipt({}, options),
			short: terminal
				? m.payments_sale_pay_charge({}, options)
				: m.payments_sale_pay_issue({}, options),
			disabled: locked
		},
		reason,
		barReason: tillSalePayBarReason(cart, offline, locale)
	};
}

/**
 * 🔴 D-W62-BD · B0 … B3: the ONE checkout of a press, or `null` while a field is wrong or nothing can be paid — the way (a
 * WebECR terminal, or a device of the office as the target), the receipt's way with a mobile / an email typed now (the
 * stored one otherwise), «Αναφορά της τράπεζας» with «IRIS από απόσταση» alone, this browser's station; «Δόθηκαν» never.
 */
export function tillSalePayPlan(
	cart: TillSaleCart,
	office: TillSalePayOffice,
	draft: TillSalePayDraft,
	printStationId: string | null,
	locale: Locale
): TillSaleCheckoutPlan | null {
	const { method, place, delivery, stored } = choiceOf(cart, office, draft, locale);
	if (!method || !method.available || !delivery) return null;
	const sms = delivery === 'SMS' && !stored.sms ? tillSalePayMobile(draft.sms) : null;
	const email = delivery === 'EMAIL' && !stored.email ? tillSalePayEmail(draft.email) : null;
	if (delivery === 'SMS' && !stored.sms && sms === null) return null;
	if (delivery === 'EMAIL' && !stored.email && email === null) return null;
	const reference = method.key === 'iris-remote' ? tillSalePayReference(draft.reference) : null;
	// 🔴 D-W64-2C · D-W64-2J: «Δόθηκαν» rides with a payment in cash when it covers the payable.
	const given =
		method.key === 'cash' ? tillSalePayCashGiven(cart.totals.totalInCents, draft) : null;
	const base: TillSaleCheckoutPlan = {
		expectedVersion: cart.version,
		method: method.key,
		delivery,
		...(sms ? { smsRecipient: sms } : {}),
		...(email ? { email } : {}),
		...(printStationId ? { printStationId } : {}),
		...(given !== null ? { cashGivenInCents: given } : {})
	};
	if (!TERMINAL_WAYS.includes(method.key)) return reference ? { ...base, reference } : base;
	if (!place || place.off) return null;
	return place.target.kind === 'terminal'
		? { ...base, provider: 'webecr', terminalId: place.target.terminalId }
		: { ...base, provider: place.target.provider, targetStationId: place.target.stationId };
}

/** 🔴 D-W62-BD: the reservation key of ONE payment of a receipt — its id and a new random one, never a word of a person. */
export function tillSalePayKey(cartId: string, random: string): string {
	return `till-sale:${cartId}:${random}`;
}

/**
 * 🔴 D-W62-B7 · D-W62-EC (107's «Πληρωμή», in «Σύνολο» and in the bar): it opens 112 when nothing locks it; locked, ONE
 * reason under it (long in the card, 🔴 D-W62-BG short in the bar below 744).
 */
export function tillSalePayEntry(
	cart: TillSaleCart,
	offline: boolean,
	locale: Locale
): { opens: boolean; reason: string | null; short: string | null } {
	const reason = tillSalePayReason(cart, offline, locale);
	return {
		opens: reason === null,
		reason,
		short: tillSalePayBarReason(cart, offline, locale)
	};
}
