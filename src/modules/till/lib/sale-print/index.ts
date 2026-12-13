import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatDecimal, zonedDay } from '$shared/lib/format';
import { qrVersionFor } from '$shared/lib/qr';
import type {
	TillReceiptLogo,
	TillSaleReceipt,
	TillSaleReceiptPalette,
	TillSaleReceiptPart,
	TillSaleReceiptParty,
	TillSaleReceiptPrint
} from '$modules/till/api/receipt-print';
import { TILL_SALE_QUANTITY_DECIMALS } from '$modules/till/config';
import { tillHomeClock } from '$modules/till/lib/home';
import { tillAmountText } from '$modules/till/lib/items';
import { tillSaleDoneMethod } from '$modules/till/lib/sale-done';
import { tillSeriesKindName } from '$modules/till/lib/series-form';

/*
 * Wave 6.2 · screen 115, the browser's print (D-W62-E9): the printed receipt in words — pure, no runes. What the server
 * answers is read by `api/receipt-print`; here only the paper's words, our keys and the model's own values.
 */

type Locale = 'el' | 'en';

/** A fact the paper writes as a label and its value («ΑΦΜ» «094014201»). */
export type TillSaleReceiptFact = { label: string; value: string };

/** A party as the paper writes it: its name, the lines under it (activity, address, branch) and its facts. */
export type TillSaleReceiptPartyWords = {
	name: string;
	lines: string[];
	facts: TillSaleReceiptFact[];
};

/** A table of the paper: its columns' words and its rows' cells (a line's description above its cells). */
export type TillSaleReceiptTable = {
	heading: string;
	columns: string[];
	rows: { key: string; description: string | null; cells: string[] }[];
};

/**
 * 🔴 D-W62-E9: ONE receipt as the browser prints it, in words — the template's style, colours and parts (in its order, only
 * those with something to write), and each part's words. Nothing of the answer beyond the receipt's own facts. 🔴 D-W63-40
 * (screen 127): the office's A4 logo at the top on the right and its message at the end (`null` none). 🔴 D-W63-64 · D-W63-6S
 * (screen 129): a reprint's «Αντίγραφο · {ώρα}» under the title (`null` for a first print and for 127's preview).
 */
export type TillSaleReceiptSheet = {
	style: 'classic' | 'modern';
	palette: TillSaleReceiptPalette;
	parts: TillSaleReceiptPart[];
	title: { name: string; number: string; date: string | null };
	copy: string | null;
	issuer: TillSaleReceiptPartyWords;
	customer: (TillSaleReceiptPartyWords & { heading: string }) | null;
	note: TillSaleReceiptFact | null;
	lines: TillSaleReceiptTable;
	vat: TillSaleReceiptTable | null;
	totals: (TillSaleReceiptFact & { key: string })[];
	payable: TillSaleReceiptFact;
	payment: TillSaleReceiptFact;
	signing: { lines: string[]; qr: string | null; qrLabel: string; deferred: string[] | null };
	logo: TillReceiptLogo | null;
	message: string | null;
};

/** A rate as the paper writes it («24 %», «13 %»). */
const rateOf = (rate: number, locale: Locale) =>
	m.payments_sale_done_print_rate({ rate: formatDecimal(rate, locale, 2, 0) }, { locale });

/** «7 Δεκ 2026 15:08» on the platform's day and clock (D-118); none without a time of issue. */
function dateOf(at: number | null, locale: Locale): string | null {
	if (at === null) return null;
	const day = formatCalendarDay(zonedDay(at, PLATFORM_TIME_ZONE), locale, {
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});
	const time = tillHomeClock(new Date(at).toISOString());
	return [day, time].filter(Boolean).join(' ') || null;
}

/** 🔴 D-W63-64: «Αντίγραφο · 6 Δεκ 2026 15:12» — the reprint's time on the paper's own day and clock; none for a first print. */
function copyOf(copyAt: number | null, locale: Locale): string | null {
	const time = dateOf(copyAt, locale);
	return time ? m.payments_sale_done_print_copy({ time }, { locale }) : null;
}

// 🔴 D-W63-4A: a tax office stored with its own «ΔΟΥ» / «Δ.Ο.Υ.» before its name (then a space) — the server's
// `taxOfficeNameOf`, word for word; «ΔΟΥΚΑΣ» is a name.
const TAX_OFFICE_PREFIX = /^Δ\.?\s*Ο\.?\s*Υ\.?\s+/u;

/** 🔴 D-W63-4A: a tax office's name as the paper writes it after «ΔΟΥ» — its own «ΔΟΥ» dropped, so it is said once. */
export function tillReceiptTaxOfficeName(taxOffice: string): string {
	return taxOffice.replace(TAX_OFFICE_PREFIX, '') || taxOffice;
}

/** A party's lines and facts: its activity, «address, postal code city», then «ΑΦΜ» and «ΔΟΥ» when it has them. */
function partyOf(party: TillSaleReceiptParty, locale: Locale): TillSaleReceiptPartyWords {
	const options = { locale };
	const place = [party.postalCode, party.city].filter(Boolean).join(' ');
	const address = [party.address, place].filter(Boolean).join(', ');
	const facts: TillSaleReceiptFact[] = [];
	if (party.taxNumber) {
		facts.push({
			label: m.till_setup_customer_data_tax_number({}, options),
			value: party.taxNumber
		});
	}
	if (party.taxOffice) {
		facts.push({
			label: m.till_setup_customer_data_tax_office({}, options),
			value: tillReceiptTaxOfficeName(party.taxOffice)
		});
	}
	return {
		name: party.name,
		lines: [party.jobTitle, address].filter((line): line is string => Boolean(line)),
		facts
	};
}

/** The customer of an invoice under «Πελάτης» — its country only when it is not the platform's (GR). */
function customerOf(receipt: TillSaleReceipt, locale: Locale): TillSaleReceiptSheet['customer'] {
	const customer = receipt.customer;
	if (!customer) return null;
	const words = partyOf(customer, locale);
	const options = { locale };
	if (customer.country && customer.country !== 'GR') {
		words.facts.push({
			label: m.till_setup_customer_data_country({}, options),
			value: customer.country
		});
	}
	return { heading: m.till_sale_customer({}, options), ...words };
}

/** The lines' table: «Περιγραφή» above each line, then its quantity, VAT rate, net and total. */
function linesOf(receipt: TillSaleReceipt, locale: Locale): TillSaleReceiptTable {
	const options = { locale };
	return {
		heading: m.payments_sale_lines_title({}, options),
		columns: [
			m.payments_sale_done_print_description({}, options),
			m.till_sale_quantity({}, options),
			m.till_item_vat({}, options),
			m.payments_sale_total_net({}, options),
			m.till_sale_total({}, options)
		],
		rows: receipt.lines.map((line) => ({
			key: `line-${line.number}`,
			description: line.description,
			cells: [
				formatDecimal(line.quantity, locale, TILL_SALE_QUANTITY_DECIMALS, 0),
				rateOf(line.vatRate, locale),
				tillAmountText(line.netInCents, locale),
				tillAmountText(line.totalInCents, locale)
			]
		}))
	};
}

/** «Ανάλυση ΦΠΑ» of an invoice (`ics-vcr` prints it for invoices alone): by rate, its net, VAT and total. */
function vatOf(receipt: TillSaleReceipt, locale: Locale): TillSaleReceiptTable | null {
	if (!receipt.customer || receipt.vat.length === 0) return null;
	const options = { locale };
	return {
		heading: m.payments_sale_done_print_vat_analysis({}, options),
		columns: [
			m.till_item_vat({}, options),
			m.payments_sale_total_net({}, options),
			m.payments_sale_done_print_vat_amount({}, options),
			m.till_sale_total({}, options)
		],
		rows: receipt.vat.map((row) => ({
			key: `vat-${row.rate}`,
			description: null,
			cells: [
				rateOf(row.rate, locale),
				tillAmountText(row.netInCents, locale),
				tillAmountText(row.vatInCents, locale),
				tillAmountText(row.totalInCents, locale)
			]
		}))
	};
}

/**
 * The rows above «Πληρωτέο», as 107's «Σύνολο» writes them (D-W62-99): «Καθαρή αξία», «ΦΠΑ {σ} %» for each rate (one «ΦΠΑ»
 * without a rate), each tax that goes on — «Παρακράτηση φόρου {σ} %» «−{ποσό}», «Τέλος ψηφιακής συναλλαγής» «+{ποσό}».
 */
function totalsOf(receipt: TillSaleReceipt, locale: Locale): TillSaleReceiptSheet['totals'] {
	const options = { locale };
	const rates = receipt.vat.filter((row) => row.rate > 0);
	const vat = rates.length
		? rates.map((row) => ({
				key: `vat-${row.rate}`,
				label: m.till_items_vat({ rate: formatDecimal(row.rate, locale, 2, 0) }, options),
				value: tillAmountText(row.vatInCents, locale)
			}))
		: [
				{
					key: 'vat',
					label: m.till_item_vat({}, options),
					value: tillAmountText(receipt.totals.vatInCents, locale)
				}
			];
	const taxes = receipt.taxes.map((tax, index) => {
		const amount = tillAmountText(tax.amountInCents, locale);
		return tax.kind === 'fee'
			? {
					key: `tax-${index}`,
					label: m.till_series_fee({}, options),
					value: m.payments_sale_taxes_added({ amount }, options)
				}
			: {
					key: `tax-${index}`,
					label: m.payments_sale_taxes_withholding(
						{ rate: formatDecimal(tax.percent ?? 0, locale, 2, 0) },
						options
					),
					value: m.payments_sale_taxes_withheld({ amount }, options)
				};
	});
	return [
		{
			key: 'net',
			label: m.payments_sale_total_net({}, options),
			value: tillAmountText(receipt.totals.netInCents, locale)
		},
		...vat,
		...taxes
	];
}

/**
 * The transmission (`ics-vcr` `ReceiptTransmissionSection`): a deferred one prints the loss-of-connection note alone; else
 * «UID …», «MARK …», «Κωδικός αυθεντικοποίησης …», a card's «ProviderSignature …» and «TransactionId …» (D-W62-EJ, with
 * the signature alone), then the QR (only a link that fits a symbol).
 */
function signingOf(receipt: TillSaleReceipt, locale: Locale): TillSaleReceiptSheet['signing'] {
	const options = { locale };
	const qrLabel = m.payments_sale_done_qr_label({}, options);
	if (receipt.deferred) {
		return {
			lines: [],
			qr: null,
			qrLabel,
			deferred: [
				m.payments_sale_done_print_deferred_title({}, options),
				m.payments_sale_done_print_deferred_party({}, options),
				m.payments_sale_done_print_deferred_code({}, options)
			]
		};
	}
	const signing = receipt.signing;
	const lines: string[] = [];
	if (signing?.uid) lines.push(m.payments_sale_done_print_uid({ uid: signing.uid }, options));
	if (signing?.mark) lines.push(m.payments_sale_done_aade_mark({ mark: signing.mark }, options));
	if (signing?.code) lines.push(m.payments_sale_done_print_code({ code: signing.code }, options));
	const card = signing ? receipt.cardSigning : null;
	if (card) {
		lines.push(
			m.payments_sale_done_print_provider_signature({ signature: card.providerSignature }, options),
			m.payments_sale_done_print_transaction_id({ id: card.transactionId }, options)
		);
	}
	const qr = receipt.qr && qrVersionFor(receipt.qr) !== null ? receipt.qr : null;
	return { lines, qr, qrLabel, deferred: null };
}

/**
 * 🔴 D-W62-E9 (the browser's print, `ics-vcr` `ReceiptTemplate` for its parts): ONE receipt in words — the title (the kind's
 * one name, the number, the date), the issuer, the customer of an invoice with the note, the lines, the totals (an invoice's
 * «Ανάλυση ΦΠΑ», 107's rows, «Πληρωτέο», «Τρόπος πληρωμής»), the transmission — in the template's parts and colours, only
 * the parts with something to write. Every word is a key of ours or a value of the model. 🔴 D-W63-64 · D-W63-6S: a reprint
 * (`copyAt`, its job's time as the server wrote it) says «Αντίγραφο · {ώρα}», as the roll and the PDF of the server do.
 */
export function tillSaleReceiptSheet(
	print: TillSaleReceiptPrint,
	locale: Locale,
	copyAt: number | null = null
): TillSaleReceiptSheet {
	const { receipt, layout } = print;
	const options = { locale };
	const issuer = partyOf(receipt.issuer, locale);
	if (receipt.issuer.branch !== null) {
		issuer.lines.push(m.payments_sale_done_print_branch({ code: receipt.issuer.branch }, options));
	}
	const customer = customerOf(receipt, locale);
	const note = receipt.notes
		? { label: m.payments_sale_note_title({}, options), value: receipt.notes }
		: null;
	const signing = signingOf(receipt, locale);
	const method = receipt.payment.method
		? tillSaleDoneMethod({ method: receipt.payment.method, place: null }, locale)
		: null;
	const paid = tillAmountText(receipt.payment.amountInCents, locale);
	const filled: Record<TillSaleReceiptPart, boolean> = {
		title: true,
		issuer: true,
		customer: customer !== null || note !== null,
		lines: true,
		totals: true,
		signing: signing.deferred !== null || signing.lines.length > 0 || signing.qr !== null
	};
	return {
		style: layout.style,
		palette: layout.palette,
		parts: layout.parts.filter((part) => filled[part]),
		title: {
			name: tillSeriesKindName(receipt.kind ?? '', locale) ?? m.till_sale_document({}, options),
			number: `${receipt.series.code} ${receipt.series.number}`,
			date: dateOf(receipt.issuedAt, locale)
		},
		copy: copyOf(copyAt, locale),
		issuer,
		customer,
		note,
		lines: linesOf(receipt, locale),
		vat: vatOf(receipt, locale),
		totals: totalsOf(receipt, locale),
		payable: {
			label: m.payments_sale_total_payable({}, options),
			value: tillAmountText(receipt.totals.totalInCents, locale)
		},
		payment: {
			label: m.payments_sale_pay_method_title({}, options),
			value: method ? `${method} · ${paid}` : paid
		},
		signing,
		logo: receipt.branding.logo,
		message: receipt.branding.message
	};
}
