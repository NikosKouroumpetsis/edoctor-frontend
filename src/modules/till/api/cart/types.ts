import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-cart/carts/active?officeId` as the contract writes it: the office's ACTIVE cart, or `null`; it stays in `api/`. */
export type TillActiveCartView = ApiResponseData<'getActiveErpCart', 200>;

/**
 * FACTS of the office's open receipt (D-W61-B6, screen 96 «Ανοιχτή απόδειξη»): the customer's name as the cart froze it
 * (`null`: none chosen, «Ιδιώτης»), the descriptions of its lines in their order, how many lines it holds (D-W61-BB «{ν}
 * είδη»), and its total in cents; 🔴 D-W62-ED: its server id (its 107, «Συνέχεια»). Nothing else of the answer is kept —
 * no tax number, no address, phone or email of the customer, no notes (U-169, U-65.6).
 */
export type TillOpenCartFacts = {
	id: string;
	customer: string | null;
	lines: string[];
	count: number;
	totalInCents: number;
};

export type TillSaleCartView = ApiResponseData<'getErpCart', 200>;

/** `POST /erp-cart/carts` (D-W62-60 · EA): a new receipt of one office, its start series named by the server. */
export type TillSaleNewCartBody = ApiRequestBody<'createErpCart'>;

export type TillSaleNoteBody = ApiRequestBody<'updateErpCart'>;
export type TillSaleQuantityBody = ApiRequestBody<'updateErpCartLine'>;
export type TillSaleVersionBody = ApiRequestBody<'removeErpCartLine'>;
export type TillSaleLineBody = ApiRequestBody<'addErpCartLine'>;
export type TillSaleSeriesBody = ApiRequestBody<'setErpCartSeries'>;
export type TillSaleTaxAnswersBody = ApiRequestBody<'answerErpCartTaxes'>;
export type TillSaleCounterpartBody = ApiRequestBody<'setErpCartCounterpart'>;
export type TillSaleCheckoutBody = ApiRequestBody<'checkoutErpCart'>;
export type TillSaleCheckoutView = ApiResponseData<'checkoutErpCart', 200>;

export type TillSaleBlocker =
	| 'ACCOUNT_BLOCKED'
	| 'SERIES_BUSY'
	| 'CART_NOT_ACTIVE'
	| 'SERIES_MISSING'
	| 'CART_EMPTY'
	| 'COUNTERPART_REQUIRED'
	| 'TAX_ANSWER_MISSING'
	| 'CART_RULES'
	| 'APPOINTMENT_ITEM_MISSING';

export type TillSaleGoodsSeries = {
	id: string;
	code: string;
	name: string | null;
	myDataType: string;
	nextNumber: number | null;
};

export type TillSaleSeries = {
	id: string;
	code: string;
	name: string;
	isInvoice: boolean;
	nextNumber: number | null;
	serviceOnly: boolean;
	goodsSeries: TillSaleGoodsSeries | null;
	businessSeries: TillSaleGoodsSeries | null;
	privateSeries: TillSaleGoodsSeries | null;
};

export type TillSaleCustomer = {
	kind: 'patient' | 'business';
	name: string;
	taxTail: string;
	country: string;
	city: string | null;
	traderId: string | null;
};

export type TillSalePatientKey = { kind: 'account' | 'relative' | 'record'; id: string };

export type TillSalePatient = {
	key: TillSalePatientKey;
	name: string;
	record: boolean;
	todayAt: string | null;
};

export type TillSaleCounterpartDetails = {
	taxNumber: string;
	name: string;
	address: string;
	postalCode: string;
	city: string;
	taxOffice: string | null;
	activity: string | null;
};

export type TillSaleCounterpartChoice =
	| { kind: 'trader'; traderId: string }
	| { kind: 'registry'; receiptId: string; keep: boolean }
	| { kind: 'manual'; details: TillSaleCounterpartDetails };

export type TillSaleLine = {
	id: string;
	number: number;
	itemId: string | null;
	description: string;
	unit: 'piece' | 'litre' | 'kilogram' | 'cubicMetre';
	type: 'service' | 'good' | 'product';
	quantity: number;
	unitInCents: number;
	totalInCents: number;
	vatRate: number;
	exempt: boolean;
	maxLineInCents: number | null;
	maxQuantity: number | null;
	itemUnitInCents: number | null;
	ownPrice: boolean;
	warnings: string[];
};

export type TillSaleLineChange = {
	quantity: number;
	priceInCents: number;
};

export type TillSaleNewLine = {
	itemId: string;
	priceInCents?: number;
	seriesId?: string;
};

export type TillSaleVatRow = {
	rate: number;
	netInCents: number;
	vatInCents: number;
	totalInCents: number;
};

export type TillSaleTotals = {
	netInCents: number;
	vatInCents: number;
	feeInCents: number;
	taxInCents: number;
	totalInCents: number;
};

export type TillSaleTaxProceed =
	| 'DISABLED'
	| 'NOT_ASKED_YET'
	| 'GRANTED_AT_ASKED'
	| 'NOT_GRANTED_AT_ASKED'
	| 'AUTO_GRANTED'
	| 'AUTO_GRANTED_OVER';

export type TillSaleTaxAnswer = 'GRANTED_AT_ASKED' | 'NOT_GRANTED_AT_ASKED';

export type TillSaleTax = {
	id: string;
	seriesTaxId: string | null;
	kind: 'withholding' | 'fee';
	percent: number;
	taxCategory: number | null;
	proceed: TillSaleTaxProceed;
	needsAnswer: boolean;
	thresholdInCents: number;
	amountInCents: number;
	ifGrantedInCents: number;
	willBePaid: boolean;
};

export type TillSalePayMethod =
	| 'cash'
	| 'credit'
	| 'deposit'
	| 'web-banking'
	| 'check'
	| 'free'
	| 'pos'
	| 'iris'
	| 'iris-remote';

export type TillSalePayProvider = 'viva' | 'worldline' | 'nexi' | 'nbg' | 'epay' | 'webecr';

export type TillSalePayRow = {
	method: TillSalePayMethod;
	provider: TillSalePayProvider | null;
	priority: number;
	enabled: boolean;
	configured: boolean;
	available: boolean;
	down: boolean;
};

export type TillSaleRecipientSource = 'PATIENT' | 'TRADER' | 'MANUAL';

export type TillSaleDeliveryRefusal =
	| 'DELIVERY_METHOD_NOT_ENABLED'
	| 'DELIVERY_METHOD_UNAVAILABLE'
	| 'DELIVERY_RECIPIENT_MISSING'
	| 'NO_SMS_UNITS'
	| 'RECEIPT_NOT_TRANSMITTED'
	| 'RECEIPT_NOT_DELIVERABLE';

export type TillSalePayment = {
	methods: TillSalePayRow[];
	smsMasked: string | null;
	smsSource: TillSaleRecipientSource | null;
	emailMasked: string | null;
	emailSource: TillSaleRecipientSource | null;
	sms: {
		available: boolean;
		refusal: TillSaleDeliveryRefusal | null;
		unitsLeft: number | null;
	};
	/** 🔴 D-W63-52 (screen 128 ⇒ 112): the doctor's open ways of sending the receipt (PRINT is each device's, never here). */
	enabled: { sms: boolean; email: boolean };
};

export type TillSaleDelivery = 'PRINT' | 'SMS' | 'EMAIL';

export type TillSaleCheckoutPlan = {
	expectedVersion: number;
	method: TillSalePayMethod;
	provider?: TillSalePayProvider;
	terminalId?: string;
	targetStationId?: string;
	reference?: string;
	/** 🔴 D-W64-2C: «Δόθηκαν» of a payment in cash, in whole cents (the server keeps it on the payment). */
	cashGivenInCents?: number;
	delivery: TillSaleDelivery;
	smsRecipient?: string;
	email?: string;
	printStationId?: string;
};

export type TillSaleCheckedOut = { documentId: string; attemptId: string | null };

/**
 * 🔴 D-W62-G5 · G9 · GA (screen 117): one active service of the receipt's appointment — the doctor's service, its title,
 * its share of the final price in cents, the item tied to it now (`null` none) and whether it waits for «Διαλέξτε είδος».
 */
export type TillSaleAppointmentService = {
	serviceId: string;
	title: string;
	amountInCents: number;
	itemId: string | null;
	missingItem: boolean;
};

/** 🔴 D-W62-G9 (screen 117): the appointment a receipt is cut for — its id, its start, its active services. */
export type TillSaleAppointment = {
	id: string;
	startTime: string;
	services: TillSaleAppointmentService[];
};

/**
 * 🔴 D-W62-G1 · GA («Διαλέξτε είδος»): the line of a service of the appointment by the item the doctor chose — priced by the
 * server (the appointment's), and with «Να κόβεται πάντα με αυτό το είδος» the service tied to the item in the same write.
 */
export type TillSaleServiceLine = { itemId: string; serviceId: string; link: boolean };

export type TillSaleCart = {
	id: string;
	version: number;
	officeId: string;
	series: TillSaleSeries | null;
	customer: TillSaleCustomer | null;
	patient: TillSalePatient | null;
	/** 🔴 D-W62-G9 (screen 117): the appointment the receipt is cut for, `null` none (or not the doctor's any more). */
	appointment: TillSaleAppointment | null;
	lines: TillSaleLine[];
	vatTable: TillSaleVatRow[];
	totals: TillSaleTotals;
	taxes: TillSaleTax[];
	notes: string | null;
	blockers: TillSaleBlocker[];
	accountBlocked: boolean;
	payment: TillSalePayment;
};
