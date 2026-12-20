import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import type { TillPaymentPlace } from '$modules/till/api/attempts';
import type {
	TillAttention,
	TillAttentionFacts,
	TillAttentionProvider
} from '$modules/till/api/documents';
import { TILL_HOME_ATTENTION_CARDS } from '$modules/till/config';
import { tillCardStateName, tillRejectionTitle } from '$modules/till/lib/documents';
import {
	tillHomeAttentionLine,
	tillHomeAttentionTitle,
	tillHomeCustomer
} from '$modules/till/lib/home';
import { tillAmountText } from '$modules/till/lib/items';

/*
 * Wave 6.4 · screen 135 «Θέλουν προσοχή» and 96's section of it (D-W64-61 … 6D; `review/wave6/docs.js` Screen 135
 * `attnGroups` / `attnPage`, `135-attention.html` «Νέα κείμενα»): the rules of both — pure, no runes. Which group each
 * thing stands in and in what order, the ONE button of each (D-W64-67, the ended licence's too), and the words of each
 * card. What the server answers is read by `api/documents`.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W64-61: the groups of the page, in the order that counts; «Για ενημέρωση» last, counted by nobody. */
export type TillAttentionGroupId =
	| 'provider'
	| 'rejected'
	| 'card'
	| 'deferred'
	| 'printer'
	| 'info';

export const TILL_ATTENTION_GROUPS: readonly TillAttentionGroupId[] = [
	'provider',
	'rejected',
	'card',
	'deferred',
	'printer',
	'info'
];

/**
 * 🔴 D-W64-67: the ONE button of a card — «Σύνδεση παρόχου» (101), «Διόρθωση» (134), «Το παραστατικό» (131), «Δείτε την
 * πληρωμή» (113 / 133), «Δήλωση» (114 / 133), «Αποστολή τώρα», «Συσκευές και εκτυπωτές» (124).
 */
export type TillAttentionAction =
	| 'connect'
	| 'fix'
	| 'document'
	| 'open'
	| 'declare'
	| 'send'
	| 'devices';

/** One card of «Θέλουν προσοχή»: the provider's block, or a document (`row`); its group and its button. */
export type TillAttentionEntry = {
	key: string;
	group: TillAttentionGroupId;
	row: TillAttentionFacts | null;
	action: TillAttentionAction;
};

/** One group of the page: its entries, and whether its title counts them (all but «Για ενημέρωση»). */
export type TillAttentionGroup = {
	id: TillAttentionGroupId;
	counted: boolean;
	entries: TillAttentionEntry[];
};

/**
 * 🔴 D-W64-61 · D-W64-66: the group of a document — its kind's; one flagged by the server for another reason (its
 * `needsAttention`) stands with the card payments when it is about a card payment, else with what waits for the provider.
 */
export function tillAttentionGroupOf(row: TillAttentionFacts): TillAttentionGroupId {
	if (row.kind === 'flagged') return row.payment ? 'card' : 'deferred';
	return row.kind;
}

/**
 * 🔴 D-W64-67 · D-W64-69 · D-W64-6C: the button of a document — «Διόρθωση» ONLY with the server's CORRECT, «Αποστολή τώρα»
 * ONLY with its RETRY, «Δήλωση» for a card payment nobody knows the end of, «Δείτε την πληρωμή» for one that runs; with an
 * ended licence (Δ) every button that changes something (Διόρθωση, Δήλωση, Αποστολή τώρα) is «Το παραστατικό».
 * 🔴 w64-w7d · D-W64-7D: a payment with support (`MANUAL_REVIEW`) is nothing of the doctor's — «Το παραστατικό» (131).
 */
export function tillAttentionAction(
	row: TillAttentionFacts,
	readOnly: boolean
): TillAttentionAction {
	switch (row.kind) {
		case 'rejected':
			return row.correct && !readOnly ? 'fix' : 'document';
		case 'card':
			if (row.cardState === 'review') return 'document';
			if (row.cardState !== 'uncertain') return 'open';
			return readOnly ? 'document' : 'declare';
		case 'deferred':
			return row.retry && !readOnly ? 'send' : 'document';
		case 'printer':
			return 'devices';
		default:
			return 'document';
	}
}

/**
 * 🔴 D-W64-7C (screen 136, w64-w7c): the page ONE payment opens, the ONE decision of 75, 96 and 135 — a refund its 133 by the
 * original it cancels (else its credit note); a sale its 113 / 114 by its receipt; a sale with no receipt of its own (a
 * `MANUAL_REVIEW` of the history, `cartId: null`) the 131 of the document it is of; nothing to address it by, 135.
 */
export type TillPaymentPage =
	| { page: 'run'; cartId: string }
	| { page: 'refund'; documentId: string }
	| { page: 'document'; documentId: string }
	| { page: 'attention' };

export function tillPaymentPage(place: TillPaymentPlace): TillPaymentPage {
	if (place.refund) {
		return place.originalId
			? { page: 'refund', documentId: place.originalId }
			: { page: 'attention' };
	}
	if (place.cartId) return { page: 'run', cartId: place.cartId };
	return place.documentId
		? { page: 'document', documentId: place.documentId }
		: { page: 'attention' };
}

/**
 * 🔴 D-W64-7C: the button of a card payment once where it opens is known (96 / 135) — «Το παραστατικό» (131) for a payment
 * with no page of its own, else the button of D-W64-67 as it is (and as it is until the place is read).
 */
export function tillAttentionPaymentAction(
	action: TillAttentionAction,
	place: TillPaymentPlace | null | undefined
): TillAttentionAction {
	if ((action !== 'open' && action !== 'declare') || !place) return action;
	return tillPaymentPage(place).page === 'document' ? 'document' : action;
}

/**
 * 🔴 D-W64-61 · D-W64-63: every card of «Θέλουν προσοχή» in the page's order — the provider's block first, then the groups
 * in their order, each keeping the server's order inside it (the most urgent first, then the newest).
 */
export function tillAttentionEntries(
	attention: TillAttention | null,
	readOnly: boolean
): TillAttentionEntry[] {
	if (!attention) return [];
	const documents = attention.rows.map(
		(row): TillAttentionEntry => ({
			key: row.id,
			group: tillAttentionGroupOf(row),
			row,
			action: tillAttentionAction(row, readOnly)
		})
	);
	const provider: TillAttentionEntry[] = attention.provider
		? [{ key: 'provider', group: 'provider', row: null, action: 'connect' }]
		: [];
	return [
		...provider,
		...TILL_ATTENTION_GROUPS.flatMap((group) => documents.filter((entry) => entry.group === group))
	];
}

/** 🔴 D-W64-61: the page's groups, each with a title, in their order; none empty. */
export function tillAttentionGroups(entries: readonly TillAttentionEntry[]): TillAttentionGroup[] {
	return TILL_ATTENTION_GROUPS.map((id) => ({
		id,
		counted: id !== 'info',
		entries: entries.filter((entry) => entry.group === id)
	})).filter((group) => group.entries.length > 0);
}

/** 🔴 D-W64-68: 96 keeps the first two cards of the page — never one of «Για ενημέρωση». */
export function tillAttentionHomeEntries(
	entries: readonly TillAttentionEntry[]
): TillAttentionEntry[] {
	return entries.filter((entry) => entry.group !== 'info').slice(0, TILL_HOME_ATTENTION_CARDS);
}

/**
 * 🔴 D-W64-62: whether the doctor has more than one office — of those with a till as 96 counts them (`null` not read yet:
 * then whether the documents stand in more than one).
 */
export function tillAttentionMany(
	tillOffices: number | null,
	rows: readonly TillAttentionFacts[]
): boolean {
	if (tillOffices !== null) return tillOffices > 1;
	return new Set(rows.map((row) => row.officeId).filter(Boolean)).size > 1;
}

/** 🔴 D-W64-6B: «{ν} πράγματα σας περιμένουν, [από όλα τα ιατρεία,] το πιο επείγον πρώτο.»; nothing for none. */
export function tillAttentionLead(total: number, many: boolean, locale: Locale): string | null {
	if (total <= 0) return null;
	const options = { locale };
	if (total === 1) {
		return many
			? m.till_attention_lead_offices_one({}, options)
			: m.till_attention_lead_one({}, options);
	}
	return many
		? m.till_attention_lead_offices({ count: total }, options)
		: m.till_attention_lead({ count: total }, options);
}

/** 🔴 D-W64-68: «Όλα τα «Θέλουν προσοχή» ({ν})» under 96's two cards. */
export function tillAttentionAllText(total: number, locale: Locale): string {
	return m.till_attention_all({ count: total }, { locale });
}

/** 🔴 D-W64-61: a group's title — «Ο πάροχος», «Δεν τα δέχτηκε η ΑΑΔΕ», «Πληρωμές με κάρτα», … «Για ενημέρωση». */
export function tillAttentionGroupTitle(id: TillAttentionGroupId, locale: Locale): string {
	const options = { locale };
	switch (id) {
		case 'provider':
			return m.till_attention_group_provider({}, options);
		case 'rejected':
			return m.till_documents_state_rejected({}, options);
		case 'card':
			return m.till_attention_group_card({}, options);
		case 'deferred':
			return m.till_documents_state_awaiting({}, options);
		case 'printer':
			return m.till_attention_group_printer({}, options);
		case 'info':
			return m.till_attention_group_info({}, options);
	}
}

/** 🔴 D-W64-67: a button's words. */
export function tillAttentionActionLabel(action: TillAttentionAction, locale: Locale): string {
	const options = { locale };
	switch (action) {
		case 'connect':
			return m.till_provider_connect({}, options);
		case 'fix':
			return m.till_document_fix_open({}, options);
		case 'document':
			return m.till_attention_document({}, options);
		case 'open':
			return m.payments_home_attention_see_payment({}, options);
		case 'declare':
			return m.payments_sale_fail_decide_action({}, options);
		case 'send':
			return m.till_attention_send({}, options);
		case 'devices':
			return m.till_settings_devices({}, options);
	}
}

/**
 * {πότε} of «Θέλουν προσοχή» (`docs.js` `attnGroups`), on the platform's clock (D-118): «σήμερα 10:40», «χθες 18:02», else
 * «3 Νοεμβρίου, 11:20» (another year with it); `bare`: today the time alone («ξεκίνησε 12:31»). `''` for no instant.
 */
export function tillAttentionWhen(
	at: string | null,
	now: number,
	locale: Locale,
	bare = false
): string {
	const instant = at ? Date.parse(at) : Number.NaN;
	if (!Number.isFinite(instant) || !Number.isFinite(now)) return '';
	const day = zonedDay(instant, PLATFORM_TIME_ZONE);
	const parts = readZonedParts(instant, PLATFORM_TIME_ZONE);
	const time = formatClock(parts.hour * 60 + parts.minute) ?? '';
	const options = { locale };
	// An instant a wrong clock puts ahead reads as today (101's `tillWhen` way).
	if (day >= zonedDay(now, PLATFORM_TIME_ZONE)) {
		return bare ? time : m.till_devices_when_today({ time }, options);
	}
	if (day === zonedDay(now, PLATFORM_TIME_ZONE, -1)) {
		return m.till_devices_when_yesterday({ time }, options);
	}
	const sameYear = parts.year === readZonedParts(now, PLATFORM_TIME_ZONE).year;
	const date =
		formatCalendarDay(
			day,
			locale,
			sameYear
				? { day: 'numeric', month: 'long' }
				: { day: 'numeric', month: 'long', year: 'numeric' }
		) ?? '';
	return m.till_document_when({ date, time }, options);
}

/** The words of one card: its title and the one line under it (`null` none). */
export type TillAttentionWords = { title: string; line: string | null };

/** What the words of a card read beside it: the server's «now», more than one office, the language. */
export type TillAttentionContext = { now: number; many: boolean; locale: Locale };

const join = (parts: readonly (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');
const capital = (text: string, locale: Locale) =>
	text ? `${text.charAt(0).toLocaleUpperCase(locale)}${text.slice(1)}` : text;
/** «{head}. {sentence}», or the sentence alone without a head. */
const sentence = (head: string, rest: string) => (head ? `${head}. ${rest}` : rest);

/**
 * 🔴 D-W64-63: the provider's card — «Ο πάροχος δεν δέχεται αποδείξεις» and, by its reason, since when and what it stops
 * («Τα στοιχεία σύνδεσης δεν ισχύουν πια, από {πότε}. …»); never the provider's text.
 */
export function tillAttentionProviderWords(
	provider: TillAttentionProvider,
	context: TillAttentionContext
): TillAttentionWords {
	return {
		title: m.till_attention_provider_title({}, { locale: context.locale }),
		line: tillProviderBlockLine(provider, context.now, context.locale)
	};
}

/**
 * 🔴 D-W64-63 · w64-w6c (D-W64-6H): the sentence of a block's reason with since when — the ONE place of these words for 135,
 * 96, 107, 112 and 101; none without its instant (135's card then says its title alone).
 */
export function tillProviderBlockLine(
	block: TillAttentionProvider,
	now: number,
	locale: Locale
): string | null {
	const options = { locale };
	const since = tillAttentionWhen(block.since, now, locale);
	if (!since) return null;
	switch (block.reason) {
		case 'credentials':
			return m.till_attention_provider_credentials({ since }, options);
		case 'no-credits':
			return m.till_attention_provider_credits({ since }, options);
		case 'locked':
			return m.till_attention_provider_locked({ since }, options);
		default:
			return m.till_attention_provider_other({ since }, options);
	}
}

/** 🔴 D-W64-6H: what a page adds after the reason — 107 the receipt is paid once it is solved, 112 issued; 101 nothing. */
export type TillProviderBlockPlace = 'sale' | 'issue' | 'provider';

/**
 * 🔴 w64-w6c (D-W64-6H): the notice of a blocked account where a page tells it — «Ο πάροχος δεν δέχεται αποδείξεις», the
 * reason's sentence with since when (`tillProviderBlockLine`) and, on 107 «Η απόδειξη μένει ανοιχτή και πληρώνεται μόλις
 * λυθεί.», on 112 «… εκδίδεται μόλις λυθεί.», on 101 nothing more.
 */
export function tillProviderBlockNotice(
	block: TillAttentionProvider,
	place: TillProviderBlockPlace,
	now: number,
	locale: Locale
): { title: string; line: string } {
	const options = { locale };
	// Without its instant the block reads «anything else» (D-W64-6H): «Μέχρι να λυθεί, δεν εκδίδεται καμία απόδειξη.».
	const reason =
		tillProviderBlockLine(block, now, locale) ?? m.till_attention_provider_other_open({}, options);
	const tail =
		place === 'sale'
			? m.till_attention_provider_sale_tail({}, options)
			: place === 'issue'
				? m.till_attention_provider_issue_tail({}, options)
				: null;
	return {
		title: m.till_attention_provider_title({}, options),
		line: tail ? `${reason} ${tail}` : reason
	};
}

/**
 * 🔴 w64-w6d (D-W64-6I): the title of a card's document by its attempt's kind — the ONE function of 96 and 135. It runs:
 * SALE «Πληρωμή με κάρτα σε εξέλιξη», REFUND «Επιστροφή με κάρτα σε εξέλιξη» (D-W64-4F); nobody knows its end: SALE «Δεν
 * ξέρουμε αν πέρασε η κάρτα», REFUND «Δεν ξέρουμε αν έγινε η επιστροφή» (133's words). No attempt read is a sale.
 * 🔴 w64-w7d · D-W64-7D: by where it stands, the map of 131 (`tillCardStateName`) — with support «Η πληρωμή (επιστροφή)
 * πέρασε στην υποστήριξη», never «Δεν ξέρουμε…»; no state said is one that runs.
 */
export function tillAttentionCardTitle(
	row: Pick<TillAttentionFacts, 'cardState' | 'attempt'>,
	locale: Locale
): string {
	return tillCardStateName(row.cardState ?? 'running', row.attempt?.refund ?? false, locale);
}

/**
 * 🔴 D-W64-64 · D-W64-66 · D-W64-6B (`docs.js` `attnGroups`, `135-attention.html` «Γραμμές»): a document's card on 135 —
 * a title and ONE line «λόγος · ποιος · πότε», the office at its end with more than one (D-W64-62):
 * - refused: «ΑΠΥ-Α 125 · 40,00 €», its reason in plain words as 131 / 134 (never a code) · the customer or «Ιδιώτης» · when;
 * - a card that runs: «Πληρωμή (Επιστροφή) με κάρτα σε εξέλιξη · 40,00 €», «ΑΠΥ-Α 129 · {συσκευή} · ξεκίνησε 12:31»;
 *   nobody knows: «Δεν ξέρουμε αν πέρασε η κάρτα · 60,00 €», «{συσκευή} · χθες 18:02. Δηλώστε τι έδειξε το τερματικό»;
 *   with support (🔴 w64-w7d · D-W64-7D): «Η πληρωμή πέρασε στην υποστήριξη · 60,00 €», the line of one that runs;
 * - waiting for the provider: «Σε ετεροχρονισμό από {πότε}· …», past 36 hours «… · πάνω από 36 ώρες» and «Ο πάροχος δεν
 *   απαντά από {πότε}. …»;
 * - a printer: «Ο εκτυπωτής του {συσκευή} δεν απάντησε», «Στην ΑΠΥ-Α 123, σήμερα 09:15. Η απόδειξη ισχύει· …»;
 * - «Για ενημέρωση»: «ΑΠΥ-Α 118 · ακυρώθηκε με αριθμό», «Χθες 09:30. Ο αριθμός μένει κενός στη σειρά. …»;
 * - flagged for another reason: «ΑΠΥ-Α 7 · 40,00 €», the customer · when.
 */
export function tillAttentionRowWords(
	row: TillAttentionFacts,
	context: TillAttentionContext
): TillAttentionWords {
	const { now, many, locale } = context;
	const options = { locale };
	const amount = tillAmountText(row.totalInCents, locale);
	const office = many ? row.office : null;
	const when = tillAttentionWhen(row.at, now, locale);
	switch (row.kind) {
		case 'rejected':
			return {
				title: join([row.number, amount]),
				line: join([
					tillRejectionTitle(row.rejection, locale),
					tillHomeCustomer(row.customer, locale),
					when,
					office
				])
			};
		case 'card':
			// Rewritten by w64-w6d (D-W64-6I): the title by the attempt's kind (before: «Δεν ξέρουμε αν πέρασε η κάρτα» for a refund too).
			// 🔴 w64-w7d · D-W64-7D: «Δηλώστε τι έδειξε το τερματικό» only where the doctor declares; with support, the line of one that runs.
			if (row.cardState === 'uncertain') {
				return {
					title: join([tillAttentionCardTitle(row, locale), amount]),
					line: join([
						sentence(
							capital(join([row.device, when]), locale),
							m.till_attention_card_declare({}, options)
						),
						office
					])
				};
			}
			return {
				title: join([tillAttentionCardTitle(row, locale), amount]),
				line: join([
					row.number,
					row.device,
					row.at
						? m.till_attention_card_started(
								{ when: tillAttentionWhen(row.at, now, locale, true) },
								options
							)
						: null,
					office
				])
			};
		case 'deferred': {
			const since = tillAttentionWhen(row.since ?? row.at, now, locale);
			const wait = !since
				? null
				: row.overdue
					? m.till_attention_deferred_overdue_line({ when: since }, options)
					: m.till_attention_deferred_body({ when: since }, options);
			return {
				title: join([
					row.number,
					amount,
					row.overdue ? m.till_attention_deferred_overdue({}, options) : null
				]),
				line: join([wait, office]) || null
			};
		}
		case 'printer': {
			const where =
				row.number && when
					? m.till_attention_printer_where({ number: row.number, when }, options)
					: capital(row.number ?? when, locale);
			return {
				title: row.device
					? m.till_attention_printer_title({ device: row.device }, options)
					: m.till_attention_printer_title_none({}, options),
				line: join([sentence(where, m.till_attention_printer_body({}, options)), office])
			};
		}
		case 'info':
			return {
				title: m.till_attention_info_title({ number: row.number ?? '—' }, options),
				line: sentence(
					capital(join([when, office]), locale),
					m.till_attention_info_body({}, options)
				)
			};
		case 'flagged':
			return {
				title: join([row.number, amount]),
				line: join([tillHomeCustomer(row.customer, locale), when, office])
			};
	}
}

/**
 * 🔴 D-W64-68 (`135-attention/shots/w-1440-96.png`): a document's card on 96 — 96's own words for a refused one («Η
 * απόδειξη {αριθμός} δεν διαβιβάστηκε», its line with the reason in plain words first: «Δεν βρήκε την πληρωμή με κάρτα ·
 * 40,00 € · 12:20») and 🔴 D-W64-6J every card payment — the name of D-W64-6I (`tillAttentionCardTitle`) without the
 * amount, then «40,00 € · 12:31» —, the office at the end with more than one; any other its card of 135.
 */
export function tillAttentionHomeWords(
	row: TillAttentionFacts,
	context: TillAttentionContext
): TillAttentionWords {
	const { now, many, locale } = context;
	const day = zonedDay(now, PLATFORM_TIME_ZONE);
	const office = many ? row.office : null;
	if (row.kind === 'rejected') {
		return {
			title: tillHomeAttentionTitle(row, locale),
			line:
				join([
					tillRejectionTitle(row.rejection, locale),
					tillHomeAttentionLine(row, day, locale),
					office
				]) || null
		};
	}
	if (row.kind === 'card') {
		// Rewritten by w64-w6e (D-W64-6J, before: w64-w6d drew «δεν ξέρουμε» and a refund as 135's card): EVERY card
		// payment on 96 is D-W61-B6's — the name of D-W64-6I without the amount, then «ποσό · ώρα» (`m-96.png`).
		return {
			title: tillAttentionCardTitle(row, locale),
			line: join([tillHomeAttentionLine(row, day, locale), office]) || null
		};
	}
	return tillAttentionRowWords(row, context);
}
