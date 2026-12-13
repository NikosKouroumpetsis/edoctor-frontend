import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillSaleCustomerTab, TillSalePatientChoice } from '$modules/till/lib/sale-customer';

export type TillSaleLinks = {
	till: string;
	provider: string;
	/** 🔴 D-W63-52: «Αποστολή με email και SMS» (128) — the way on when nothing prints and Email and SMS are off. */
	delivery: string;
	cart: string;
	add: string;
	amount: string;
	series: string;
	line: (lineNumber: number) => string;
	customer: string;
	customerBusiness: string;
	customerNew: string;
	pay: string;
	/** 113 at a payment of this receipt (D-W62-C5). */
	run: (attemptId: string) => string;
	/** 🔴 D-W62-EC: 115 «Εκδόθηκε» of the receipt's issued document. */
	done: (documentId: string) => string;
	/** 🔴 D-W62-D4: the earlier payment that holds the terminal — its receipt and id, with this receipt as `?from`. */
	held: (cartId: string, attemptId: string) => string;
};

export type TillSalePage = 'cart' | 'add' | 'line' | 'customer' | 'customer-new' | 'pay';

export type TillSalePatients = {
	readonly typed: string;
	readonly words: string;
	readonly state: 'loading' | 'failed' | 'ready';
	readonly choices: readonly TillSalePatientChoice[];
	search: (typed: string) => void;
	retry: () => void;
};

export type TillSaleAddTab = 'items' | 'amount';

export type TillSaleProps = {
	locale: SupportedLocale;
	cartId: string;
	links: TillSaleLinks;
	places: readonly TillOfficePlace[] | null;
	offline: boolean;
	page?: TillSalePage;
	tab?: TillSaleAddTab;
	lineNumber?: number | null;
	customerTab?: TillSaleCustomerTab;
	patients?: TillSalePatients | null;
};
