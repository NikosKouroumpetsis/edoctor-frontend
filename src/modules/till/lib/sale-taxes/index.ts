import { m } from '$paraglide/messages.js';
import { formatDecimal } from '$shared/lib/format';
import type {
	TillSaleCart,
	TillSaleTax,
	TillSaleTaxAnswer,
	TillSaleTaxProceed
} from '$modules/till/api/cart';
import type { TillTaxCatalogue } from '$modules/till/api/series';
import { tillAmountText } from '$modules/till/lib/items';

type Locale = 'el' | 'en';

const ASKING: readonly TillSaleTaxProceed[] = [
	'NOT_ASKED_YET',
	'GRANTED_AT_ASKED',
	'NOT_GRANTED_AT_ASKED'
];

/** 🔴 D-W62-90: a tax that asks — unanswered, «Ναι» or «Όχι»; its answer changes while the receipt is open. */
export function isTillSaleTaxAsking(tax: TillSaleTax): boolean {
	return ASKING.includes(tax.proceed);
}

/** A tax by the rule of its series (its id is new at every write, `w62-b9`), else by its kind. */
export function tillSaleTaxKey(tax: TillSaleTax): string {
	return tax.seriesTaxId ?? tax.kind;
}

/** «−72,00 €» withheld, «+1,20 €» added (the fee). */
function signed(cents: number, kind: TillSaleTax['kind'], locale: Locale): string {
	const amount = tillAmountText(cents, locale);
	return kind === 'fee'
		? m.payments_sale_taxes_added({ amount }, { locale })
		: m.payments_sale_taxes_withheld({ amount }, { locale });
}

/** «Παρακράτηση φόρου 20 %», or the fee by 103's word «Τέλος ψηφιακής συναλλαγής». */
function titleOf(tax: TillSaleTax, locale: Locale): string {
	return tax.kind === 'fee'
		? m.till_series_fee({}, { locale })
		: m.payments_sale_taxes_withholding(
				{ rate: formatDecimal(tax.percent, locale, 2, 0) },
				{ locale }
			);
}

/** 🔴 D-W62-9C: the kind of a tax as the server's catalogue of 103 writes it, else its title (the catalogue not read yet). */
function kindOf(tax: TillSaleTax, catalogue: TillTaxCatalogue | null, locale: Locale): string {
	const options = catalogue?.[tax.kind === 'fee' ? 'DIGITAL_TRANSACTION_FEE' : 'WITHHOLDING_TAX'];
	return options?.find((option) => option.code === tax.taxCategory)?.label ?? titleOf(tax, locale);
}

export type TillSaleTaxCard = {
	key: string;
	kind: TillSaleTax['kind'];
	title: string;
	value: string | null;
	line: string;
	asks: boolean;
	required: boolean;
	answer: 'yes' | 'no' | null;
	yes: string;
};

/**
 * 🔴 D-W62-98 (`sale.js:657-670`): each tax of the receipt as the card shows it — on by itself above a threshold «−{ποσό}»
 * (or below it «Όχι σε αυτό το τιμολόγιο» and «…· αυτό είναι {ποσό}», the server's net + VAT), always «−{ποσό}», asking its
 * kind with «Ναι · −{ποσό}» / «Όχι» and «Απαντήστε πριν από την πληρωμή.» while unanswered; a tax that is off is not shown.
 */
export function tillSaleTaxCards(
	cart: TillSaleCart,
	catalogue: TillTaxCatalogue | null,
	locale: Locale
): TillSaleTaxCard[] {
	const options = { locale };
	const series = cart.series?.code ?? '';
	return cart.taxes.flatMap((tax): TillSaleTaxCard[] => {
		if (tax.proceed === 'DISABLED') return [];
		const card = {
			key: tillSaleTaxKey(tax),
			kind: tax.kind,
			title: titleOf(tax, locale),
			asks: false,
			required: false,
			answer: null,
			yes: m.payments_sale_taxes_yes(
				{ amount: signed(tax.ifGrantedInCents, tax.kind, locale) },
				options
			)
		};
		const threshold = tillAmountText(tax.thresholdInCents, locale);
		if (tax.proceed === 'AUTO_GRANTED_OVER') {
			const gross = tillAmountText(cart.totals.netInCents + cart.totals.vatInCents, locale);
			return [
				tax.willBePaid
					? {
							...card,
							value: signed(tax.amountInCents, tax.kind, locale),
							line: m.payments_sale_taxes_over({ threshold, series }, options)
						}
					: {
							...card,
							value: m.payments_sale_taxes_not({}, options),
							line: m.payments_sale_taxes_under({ threshold, amount: gross }, options)
						}
			];
		}
		if (tax.proceed === 'AUTO_GRANTED') {
			return [
				{
					...card,
					value: signed(tax.amountInCents, tax.kind, locale),
					line: m.payments_sale_taxes_auto({ series }, options)
				}
			];
		}
		return [
			{
				...card,
				value: null,
				line: m.payments_sale_taxes_asks({ kind: kindOf(tax, catalogue, locale), series }, options),
				asks: true,
				required: tax.proceed === 'NOT_ASKED_YET',
				answer:
					tax.proceed === 'GRANTED_AT_ASKED'
						? 'yes'
						: tax.proceed === 'NOT_GRANTED_AT_ASKED'
							? 'no'
							: null
			}
		];
	});
}

/** 🔴 D-W62-98: whether the receipt has a tax that asks (then the catalogue of 103 is read, for its kind). */
export function tillSaleHasAskingTax(cart: TillSaleCart | null): boolean {
	return cart?.taxes.some(isTillSaleTaxAsking) ?? false;
}

export type TillSaleTaxRow = { key: string; label: string; amount: string };

/**
 * 🔴 D-W62-99 (`sale.js:188`): the rows of «Σύνολο» before «Πληρωτέο» — each tax that goes on, «Παρακράτηση φόρου {σ} %
 * −{ποσό}» (the fee «+{ποσό}»), the server's amount.
 */
export function tillSaleTaxRows(cart: TillSaleCart, locale: Locale): TillSaleTaxRow[] {
	return cart.taxes
		.filter((tax) => tax.proceed !== 'DISABLED' && tax.willBePaid && tax.amountInCents > 0)
		.map((tax) => ({
			key: `tax-${tillSaleTaxKey(tax)}`,
			label: titleOf(tax, locale),
			amount: signed(tax.amountInCents, tax.kind, locale)
		}));
}

/**
 * 🔴 D-W62-90 · D-W62-9C: what «Ναι» / «Όχι» sends, planned on the receipt the LAST answer left — the tax's id of that
 * version and the answer; `null` when the tax is gone, no longer asks, or already holds that answer (nothing is written).
 */
export function tillSaleTaxAnswerOf(
	cart: TillSaleCart,
	key: string,
	answer: 'yes' | 'no'
): { taxId: string; proceed: TillSaleTaxAnswer } | null {
	const tax = cart.taxes.find((entry) => tillSaleTaxKey(entry) === key);
	if (!tax || !isTillSaleTaxAsking(tax)) return null;
	const proceed: TillSaleTaxAnswer = answer === 'yes' ? 'GRANTED_AT_ASKED' : 'NOT_GRANTED_AT_ASKED';
	return tax.proceed === proceed ? null : { taxId: tax.id, proceed };
}
