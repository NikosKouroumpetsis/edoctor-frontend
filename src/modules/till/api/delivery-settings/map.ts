import { tillSaleQrLinkOf } from '$modules/till/api/issued';
import { tillReceiptLogoOf, tillReceiptMessageOf } from '$modules/till/api/receipt-print';
import type {
	TillDeliveryMail,
	TillDeliveryPreview,
	TillDeliverySettings,
	TillDeliverySigning,
	TillDeliverySms,
	TillDeliveryWaysBody
} from './types';

// The bounds of the words the page draws (an answer longer than them is none of it): a line of the email, a code of the
// transmission, the SMS's text, a masked address.
const MAX_LINE = 300;
const MAX_SHORT = 120;
const MAX_SMS = 1_000;
const MAX_MASKED = 320;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A word of the answer, trimmed, within its bound; else none. */
function text(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= max ? read : null;
}

/** A whole number from `min`, else none. */
function whole(value: unknown, min: number): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= min ? value : null;
}

/**
 * 🔴 D-W63-50 · D-W63-51 · U-65.6 (screen 128): the doctor's settings as FACTS — Email and SMS each on only when the list
 * names it (PRINT is always the server's), who sends the SMS (a word off the closed two is the provider: no count is
 * claimed), the units ONLY when eDoctor sends it (a whole number ≥ 0); everything else of the answer (its ids, the colour
 * design, the dates) is dropped. An answer that is none is `null`.
 */
export function mapTillDeliverySettings(view: unknown): TillDeliverySettings | null {
	const answer = record(view);
	if (!answer) return null;
	const ways = Array.isArray(answer.enabledDeliveryMethods) ? answer.enabledDeliveryMethods : [];
	const sms = record(answer.receiptSms);
	const smsSender = sms?.sender === 'PLATFORM' ? 'PLATFORM' : 'PROVIDER';
	return {
		email: ways.includes('EMAIL'),
		sms: ways.includes('SMS'),
		smsSender,
		unitsLeft: smsSender === 'PLATFORM' ? whole(sms?.unitsLeft, 0) : null
	};
}

/** 🔴 D-W63-53: the transmission's small line, each part a word within its bound. */
function signingOf(email: Record<string, unknown>): TillDeliverySigning {
	return {
		mark: text(email.mark, MAX_SHORT),
		uid: text(email.uid, MAX_SHORT),
		authenticationCode: text(email.authenticationCode, MAX_SHORT)
	};
}

/**
 * 🔴 D-W63-56 · D-W62-E9 · U-65.6: the email as the page may draw it — every value a word within its bound, the logo ONLY a
 * `data:` image of PNG / JPEG / WebP of the A4 rendition's size (127's rule), the button only with a provider's `https:` link
 * (whether there is one; the link is dropped). Without its sender, subject, number, amount, way or PDF it is none.
 */
function mailOf(value: unknown): TillDeliveryMail | null {
	const email = record(value);
	if (!email) return null;
	const subject = text(email.subject, MAX_LINE);
	const fromName = text(email.fromName, MAX_SHORT);
	const documentNumber = text(email.documentNumber, MAX_SHORT);
	const amount = text(email.amount, MAX_SHORT);
	const paymentMethod = text(email.paymentMethod, MAX_SHORT);
	const attachmentName = text(email.attachmentName, MAX_SHORT);
	if (!subject || !fromName || !documentNumber || !amount || !paymentMethod || !attachmentName) {
		return null;
	}
	return {
		subject,
		fromName,
		logo: tillReceiptLogoOf(email.logo),
		documentNumber,
		issuerLine: text(email.issuerLine, MAX_LINE),
		amount,
		paymentMethod,
		button: tillSaleQrLinkOf(email.documentUrl) !== null,
		signing: signingOf(email),
		message: tillReceiptMessageOf(email.message),
		address: text(email.address, MAX_LINE),
		phone: text(email.phone, MAX_SHORT),
		attachmentName
	};
}

/**
 * 🔴 D-W63-56: the SMS eDoctor sends — its text (its line breaks kept) and its units (1 or more); the server writes none of
 * them when the provider sends it. Who sends it is the page's own read alone (D-W63-59: `receiptSms.sender`).
 */
function smsOf(value: unknown): TillDeliverySms {
	const sms = record(value);
	return { text: text(sms?.text, MAX_SMS), units: whole(sms?.units, 1) };
}

/**
 * 🔴 D-W63-56 (screen 128 «Τι παίρνει ο ασθενής»): the office's latest receipt (or the sample) as the patient gets it — the
 * email and the SMS as FACTS (never the server's HTML: there is none). An answer that is none is `null`.
 */
export function mapTillDeliveryPreview(view: unknown): TillDeliveryPreview | null {
	const answer = record(view);
	if (!answer) return null;
	return { email: mailOf(answer.email), sms: smsOf(answer.sms) };
}

/**
 * 🔴 D-W63-55 · U-169: where the test went — ONLY as the server masked it (a value without a mask is never kept); none
 * otherwise.
 */
export function mapTillDeliveryTestSentTo(view: unknown): string | null {
	const sentTo = text(record(view)?.sentTo, MAX_MASKED);
	return sentTo && /[•*]/u.test(sentTo) ? sentTo : null;
}

/**
 * 🔴 D-W63-51 (the card: «εγγραφή μόνο Email / SMS»): a switch's write — the open ones of the two, never PRINT (the server
 * keeps it always); none open is «Μόνο τυπωμένη».
 */
export function toTillDeliveryWaysBody(ways: {
	email: boolean;
	sms: boolean;
}): TillDeliveryWaysBody {
	return {
		enabledDeliveryMethods: [
			...(ways.email ? (['EMAIL'] as const) : []),
			...(ways.sms ? (['SMS'] as const) : [])
		]
	};
}
