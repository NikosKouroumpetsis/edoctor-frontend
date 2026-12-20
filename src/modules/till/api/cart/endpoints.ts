import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost,
	httpSessionPut
} from '$shared/lib/http';
import { mapTillOpenCart, mapTillSaleCart, mapTillSaleCheckout } from './map';
import type {
	TillActiveCartView,
	TillOpenCartFacts,
	TillSaleCart,
	TillSaleCartView,
	TillSaleCheckedOut,
	TillSaleCheckoutBody,
	TillSaleCheckoutPlan,
	TillSaleCheckoutView,
	TillSaleCounterpartBody,
	TillSaleCounterpartChoice,
	TillSaleLineBody,
	TillSaleLineChange,
	TillSaleNewCartBody,
	TillSaleNewLine,
	TillSaleNoteBody,
	TillSalePatientKey,
	TillSaleQuantityBody,
	TillSaleSeriesBody,
	TillSaleServiceLine,
	TillSaleTaxAnswer,
	TillSaleTaxAnswersBody,
	TillSaleVersionBody
} from './types';

export const TILL_ACTIVE_CART_PATH = '/erp-cart/carts/active';
export const TILL_SALE_CARTS_PATH = '/erp-cart/carts';

/** `/erp-cart/carts/<id>` — one receipt (its server id, escaped). */
const cartPath = (cartId: string) => `${TILL_SALE_CARTS_PATH}/${encodeURIComponent(cartId)}`;

/** `/erp-cart/carts/<id>/lines/<n>` — one line of a receipt (its number, a whole one). */
const linePath = (cartId: string, lineNumber: number) =>
	`${cartPath(cartId)}/lines/${Math.trunc(lineNumber)}`;

/**
 * 🔴 D-W61-B6 (screen 96, `w61-b11` §4): the open receipt of one office of the session's own doctor, with the cookies —
 * `null` while there is none. A read only: nothing in the request names a doctor, nothing is written (D-W61-B5).
 */
export async function getTillOpenCart(
	officeId: string,
	signal?: AbortSignal
): Promise<TillOpenCartFacts | null> {
	return mapTillOpenCart(
		await httpSessionGet<TillActiveCartView>(TILL_ACTIVE_CART_PATH, {
			params: { officeId },
			signal
		})
	);
}

/**
 * 🔴 D-W62-6B · D-W62-67 (screen 107): ONE receipt of the session's doctor by its id, with the cookies — `null` when it is
 * not open any more. A read only: opening the page writes nothing.
 */
export async function getTillSaleCart(
	cartId: string,
	signal?: AbortSignal
): Promise<TillSaleCart | null> {
	return mapTillSaleCart(await httpSessionGet<TillSaleCartView>(cartPath(cartId), { signal }));
}

/**
 * 🔴 D-W62-EA · ED · D-W62-60 (96 and 115 «Νέα απόδειξη»): a new, empty receipt of one office of the session's doctor — only
 * the office in the body, so the server opens it with the office's start series; its id, or `null` for an answer that is no
 * receipt. One open receipt per office: another already open is refused (409) — unless `replace` («Ακύρωση και νέα
 * απόδειξη», `?replace=true`): the server abandons that one in the same write. 🔴 D-W62-G0 · G8 (screen 117): with an
 * appointment of the office, «Απόδειξη» of it in ONE write — the server takes the patient and the lines from the appointment
 * (nothing else is sent), answers its open receipt as it is, and refuses one already issued (409 with its document).
 */
export async function createTillSaleCart(
	officeId: string,
	replace = false,
	appointmentId: string | null = null
): Promise<string | null> {
	const body: TillSaleNewCartBody = { officeId, ...(appointmentId ? { appointmentId } : {}) };
	const params = replace ? { replace: 'true' } : undefined;
	return (
		mapTillSaleCart(await httpSessionPost<TillSaleCartView>(TILL_SALE_CARTS_PATH, { body, params }))
			?.id ?? null
	);
}

/** 🔴 D-W62-69 «−» / «+»: a line's new quantity (`PATCH …/lines/{n}`), with the version last read — the whole receipt back. */
export async function setTillSaleQuantity(
	cartId: string,
	lineNumber: number,
	quantity: number,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleQuantityBody = { expectedVersion, quantity };
	return mapTillSaleCart(
		await httpSessionPatch<TillSaleCartView>(linePath(cartId, lineNumber), { body })
	);
}

/**
 * 🔴 D-W62-8B · D-W62-82 (screen 109 «Αποθήκευση»): a line's quantity AND price in ONE `PATCH …/lines/{n}`, with the version
 * last read — one version, the whole receipt back.
 */
export async function changeTillSaleLine(
	cartId: string,
	lineNumber: number,
	change: TillSaleLineChange,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleQuantityBody = {
		expectedVersion,
		quantity: change.quantity,
		grossUnitPriceInCents: change.priceInCents
	};
	return mapTillSaleCart(
		await httpSessionPatch<TillSaleCartView>(linePath(cartId, lineNumber), { body })
	);
}

/** 🔴 D-W62-69 «−» on the last one: the line leaves (`DELETE …/lines/{n}`), with the version last read. */
export async function removeTillSaleLine(
	cartId: string,
	lineNumber: number,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleVersionBody = { expectedVersion };
	return mapTillSaleCart(
		await httpSessionDelete<TillSaleCartView>(linePath(cartId, lineNumber), { body })
	);
}

/**
 * 🔴 D-W62-76 … 78: one new line (`POST …/lines`) — an item of the doctor's, one of it, at its price or at the price of
 * this receipt; with the goods' series when the receipt moves to it in the same write (D-W62-72) — the receipt back.
 */
export async function addTillSaleLine(
	cartId: string,
	line: TillSaleNewLine,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleLineBody = {
		expectedVersion,
		sourceErpItemId: line.itemId,
		quantity: 1,
		...(line.priceInCents === undefined ? {} : { grossUnitPriceInCents: line.priceInCents }),
		...(line.seriesId === undefined ? {} : { documentSeriesId: line.seriesId })
	};
	return mapTillSaleCart(
		await httpSessionPost<TillSaleCartView>(`${cartPath(cartId)}/lines`, { body })
	);
}

/**
 * 🔴 D-W62-G1 · GA (screen 117 «Διαλέξτε είδος»): the line of a service of the receipt's appointment by the item the doctor
 * chose (`POST …/lines` with both sources) — never a quantity or a price (the appointment's, the server's: one sent is
 * refused); with «Να κόβεται πάντα» the service tied to the item in the same write. The receipt back.
 */
export async function addTillSaleServiceLine(
	cartId: string,
	line: TillSaleServiceLine,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleLineBody = {
		expectedVersion,
		sourceErpItemId: line.itemId,
		sourceDoctorServiceId: line.serviceId,
		...(line.link ? { linkDoctorService: true } : {})
	};
	return mapTillSaleCart(
		await httpSessionPost<TillSaleCartView>(`${cartPath(cartId)}/lines`, { body })
	);
}

/**
 * 🔴 D-W62-97 (screen 110): the series of THIS receipt (`PUT …/series`), with the version last read — the office's default
 * stays as it is (U-251.3 §4); a retail series drops a business customer and the taxes, the server's rule; the receipt back.
 */
export async function setTillSaleSeries(
	cartId: string,
	seriesId: string,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleSeriesBody = { expectedVersion, documentSeriesId: seriesId };
	return mapTillSaleCart(
		await httpSessionPut<TillSaleCartView>(`${cartPath(cartId)}/series`, { body })
	);
}

/**
 * 🔴 D-W62-90 · D-W62-98 (screen 107 «Φόροι του τιμολογίου»): «Ναι» / «Όχι» to a tax that asks (`PUT …/taxes/answers`) — the
 * tax's id of the receipt last read and its version (the ids are new at every write); the receipt back.
 */
export async function answerTillSaleTax(
	cartId: string,
	taxId: string,
	proceed: TillSaleTaxAnswer,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleTaxAnswersBody = { expectedVersion, answers: [{ taxId, proceed }] };
	return mapTillSaleCart(
		await httpSessionPut<TillSaleCartView>(`${cartPath(cartId)}/taxes/answers`, { body })
	);
}

/**
 * 🔴 D-W62-A0 · D-W62-AB (screen 111 «Ιδιώτης»): the patient of the receipt by its key of «Οι ασθενείς μου», or `null` «Χωρίς
 * όνομα» (`PATCH`), with the version last read — on an invoice with the private series in the same write (D-W62-A2).
 */
export async function setTillSalePatient(
	cartId: string,
	patient: TillSalePatientKey | null,
	seriesId: string | null,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleNoteBody = {
		expectedVersion,
		patient: patient ? { kind: patient.kind, id: patient.id } : null,
		...(seriesId ? { documentSeriesId: seriesId } : {})
	};
	return mapTillSaleCart(await httpSessionPatch<TillSaleCartView>(cartPath(cartId), { body }));
}

/** 🔴 D-W62-A3 · D-W62-A4: a choice of a business as the contract takes it — always a customer of the standard VAT. */
function counterpartBody(
	choice: TillSaleCounterpartChoice
): Omit<TillSaleCounterpartBody, 'expectedVersion'> {
	if (choice.kind === 'trader') return { source: 'TRADER', traderId: choice.traderId };
	if (choice.kind === 'registry') {
		return { source: choice.keep ? 'TRADER' : 'MANUAL', registry: { receiptId: choice.receiptId } };
	}
	const { details } = choice;
	return {
		source: 'MANUAL',
		details: {
			name: details.name,
			taxNumber: details.taxNumber,
			country: 'GR',
			address: details.address,
			postalCode: details.postalCode,
			city: details.city,
			...(details.taxOffice ? { taxOffice: details.taxOffice } : {}),
			...(details.activity ? { jobTitle: details.activity } : {}),
			type: 'customer',
			vatCategory: 'standard'
		}
	};
}

/**
 * 🔴 D-W62-AB · D-W62-A2 (screen 111 «Επιχείρηση»): the business of the receipt in ONE `PUT …/counterpart`, with the version
 * last read — on a receipt with the business series in the same write; the receipt back.
 */
export async function setTillSaleCounterpart(
	cartId: string,
	choice: TillSaleCounterpartChoice,
	seriesId: string | null,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleCounterpartBody = {
		expectedVersion,
		...counterpartBody(choice),
		...(seriesId ? { documentSeriesId: seriesId } : {})
	};
	return mapTillSaleCart(
		await httpSessionPut<TillSaleCartView>(`${cartPath(cartId)}/counterpart`, { body })
	);
}

/** 🔴 D-W62-69 «Τέλος» of «Σημείωση»: the note (`PATCH`; `null` none), with the version last read. */
export async function writeTillSaleNote(
	cartId: string,
	notes: string | null,
	expectedVersion: number
): Promise<TillSaleCart | null> {
	const body: TillSaleNoteBody = { expectedVersion, notes };
	return mapTillSaleCart(await httpSessionPatch<TillSaleCartView>(cartPath(cartId), { body }));
}

/** 🔴 D-W62-69 · U-255 «Ακύρωση απόδειξης», after its window: the receipt is abandoned (`DELETE`), nothing kept of it. */
export async function abandonTillSaleCart(cartId: string, expectedVersion: number): Promise<void> {
	const body: TillSaleVersionBody = { expectedVersion };
	await httpSessionDelete<TillSaleCartView>(cartPath(cartId), { body });
}

/**
 * 🔴 D-W62-BD · D-W62-B0 … B3: a plan of 112 as the contract's body — the way and where, the receipt's way, the station;
 * 🔴 D-W64-2C «Δόθηκαν» of a payment in cash.
 */
function checkoutBody(plan: TillSaleCheckoutPlan): TillSaleCheckoutBody {
	return {
		expectedVersion: plan.expectedVersion,
		payment: {
			method: plan.method,
			...(plan.provider ? { provider: plan.provider } : {}),
			...(plan.terminalId ? { terminalId: plan.terminalId } : {}),
			...(plan.targetStationId ? { targetStationId: plan.targetStationId } : {}),
			...(plan.reference ? { reference: plan.reference } : {}),
			...(plan.cashGivenInCents !== undefined ? { cashGivenInCents: plan.cashGivenInCents } : {})
		},
		delivery: {
			method: plan.delivery,
			...(plan.smsRecipient ? { smsRecipient: plan.smsRecipient } : {}),
			...(plan.email ? { email: plan.email } : {})
		},
		...(plan.printStationId ? { print: { stationId: plan.printStationId } } : {})
	};
}

/**
 * 🔴 D-W62-BD (screen 112 «Έκδοση» / «Χρέωση»): ONE checkout of the receipt with its `Idempotency-Key` (a replay answers the
 * first answer, never a second payment) — the document and, for a card or an IRIS, its payment; `null` an answer of none.
 */
export async function checkoutTillSale(
	cartId: string,
	plan: TillSaleCheckoutPlan,
	idempotencyKey: string
): Promise<TillSaleCheckedOut | null> {
	return mapTillSaleCheckout(
		await httpSessionPost<TillSaleCheckoutView>(`${cartPath(cartId)}/checkout`, {
			body: checkoutBody(plan),
			idempotencyKey
		})
	);
}
