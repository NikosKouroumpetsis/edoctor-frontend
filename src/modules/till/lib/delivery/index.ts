import { m } from '$paraglide/messages.js';
import { formatClock } from '$shared/lib/format';
import type {
	TillDeliverySettings,
	TillDeliverySigning,
	TillDeliverySmsSender
} from '$modules/till/api/delivery-settings';

/*
 * Wave 6.3 · screen 128 «Αποστολή με email και SMS» (U-304; D-W63-50 … 58; `review/wave6/print.js` `sendBody`, `mailPreview`,
 * `smsPreview`): the page's words and rules — pure, no runes. Two switches for every office (PRINT is each device's, 125),
 * who sends the SMS as the server says it, the test to the account's own email, and what the patient gets.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W63-58: a way of this page — Email or SMS (the preview's tabs and the switches). */
export type TillDeliveryWay = 'email' | 'sms';

/**
 * 🔴 D-W63-51 (`print.js` `sw`): what a switch says under its name now — on, what the patient gets (the SMS as its sender
 * sends it: eDoctor with the document's link, the provider with the transmission); off, that «Πληρωμή» does not show it.
 */
export function tillDeliverySwitchLine(
	way: TillDeliveryWay,
	on: boolean,
	sender: TillDeliverySmsSender,
	locale: Locale
): string {
	const options = { locale };
	if (way === 'email') {
		return on ? m.till_delivery_email_on({}, options) : m.till_delivery_email_off({}, options);
	}
	if (!on) return m.till_delivery_sms_off({}, options);
	return sender === 'PROVIDER'
		? m.till_delivery_sms_on_provider({}, options)
		: m.till_delivery_sms_on({}, options);
}

/** 🔴 D-W63-51 (`print.js` `both`): «Μόνο τυπωμένη» — Email and SMS both off. */
export function isTillDeliveryPrintOnly(
	settings: Pick<TillDeliverySettings, 'email' | 'sms'>
): boolean {
	return !settings.email && !settings.sms;
}

/**
 * 🔴 D-W63-50 (`print.js` `zero`): «Τελείωσαν τα SMS» — the SMS on, sent by eDoctor, and no unit left (the page's one
 * source of the units).
 */
export function isTillDeliverySmsSpent(settings: TillDeliverySettings): boolean {
	return settings.sms && settings.smsSender === 'PLATFORM' && settings.unitsLeft === 0;
}

/** 🔴 D-W63-57 (`print.js` `smsSec`): «Υπόλοιπο: {ν} SMS · κάθε απόδειξη με SMS χρησιμοποιεί μονάδες» (`''` no count). */
export function tillDeliveryUnitsLine(unitsLeft: number | null, locale: Locale): string {
	if (unitsLeft === null) return '';
	const count = new Intl.NumberFormat(locale).format(unitsLeft);
	return m.till_delivery_sms_units({ count }, { locale });
}

/** 🔴 D-W63-58 (`print.js` `tabs`): the preview's tabs — the open ways alone, Email first. */
export function tillDeliveryTabs(
	settings: Pick<TillDeliverySettings, 'email' | 'sms'>,
	locale: Locale
): { value: TillDeliveryWay; label: string }[] {
	const options = { locale };
	return [
		...(settings.email
			? [{ value: 'email' as const, label: m.payments_delivery_method_email({}, options) }]
			: []),
		...(settings.sms
			? [{ value: 'sms' as const, label: m.payments_delivery_method_sms({}, options) }]
			: [])
	];
}

/** A tab a press names, read against the closed two. */
export function isTillDeliveryWay(value: string): value is TillDeliveryWay {
	return value === 'email' || value === 'sms';
}

/** 🔴 D-W63-58 (`print.js` `cur`): the tab shown — the one chosen while it is open, else the first open one; none. */
export function tillDeliveryShownTab(
	chosen: TillDeliveryWay,
	settings: Pick<TillDeliverySettings, 'email' | 'sms'>
): TillDeliveryWay | null {
	const open = (['email', 'sms'] as const).filter((way) => settings[way]);
	return open.includes(chosen) ? chosen : (open[0] ?? null);
}

/**
 * 🔴 D-W63-56 (`print.js` `smsPreview`): «Περίπου {ν} μονάδες: με ελληνικά, μία μονάδα χωράει 70 χαρακτήρες.» (one: «μονάδα»);
 * `''` without a count.
 */
export function tillDeliverySmsUnitsLine(units: number | null, locale: Locale): string {
	if (units === null) return '';
	const options = { locale };
	const count = new Intl.NumberFormat(locale).format(units);
	return units === 1
		? m.till_delivery_sms_units_one({ count }, options)
		: m.till_delivery_sms_units_other({ count }, options);
}

/**
 * 🔴 D-W63-53 · D-W63-56 (`print.js` `.y-msig`): the email's small line — «MARK … · UID … · Κωδικός αυθεντικοποίησης …», each
 * part only when there (the server's own order); `''` none.
 */
export function tillDeliverySigningLine(signing: TillDeliverySigning, locale: Locale): string {
	return [
		signing.mark ? `MARK ${signing.mark}` : '',
		signing.uid ? `UID ${signing.uid}` : '',
		signing.authenticationCode
			? `${m.till_delivery_mail_code({}, { locale })} ${signing.authenticationCode}`
			: ''
	]
		.filter(Boolean)
		.join(' · ');
}

/** 🔴 D-W63-53 (`print.js` `.y-mfoot`): the office's line at the foot of the email — its address and its phone. */
export function tillDeliveryOfficeLine(address: string | null, phone: string | null): string {
	return [address, phone].filter((part): part is string => Boolean(part)).join(' · ');
}

/**
 * 🔴 D-W63-55 (`print.js` `y-dtested`): «Στάλθηκε δοκιμή στο {κρυμμένο}, σήμερα {ώρα}.» — the device's own clock when the
 * answer came (ms since the epoch; never kept, never the server's), the address only as the server masked it.
 */
export function tillDeliveryTestLine(sentTo: string, at: number, locale: Locale): string {
	const clock = new Date(at);
	const time = formatClock(clock.getHours() * 60 + clock.getMinutes()) ?? '';
	return m.till_delivery_test_sent_line({ email: sentTo, time }, { locale });
}
