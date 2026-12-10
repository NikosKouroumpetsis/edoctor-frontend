import { httpSessionGet, httpSessionPut } from '$shared/lib/http';
import { TILL_SETTINGS_BUNDLE_PATH } from '$modules/till/api/provider';
import {
	mapTillOfficeMenu,
	mapTillPaymentMethods,
	mapTillPaymentMethodsList,
	toTillPaymentMethodsBody
} from './map';
import type {
	TillOfficeBundleView,
	TillOfficeMenuFacts,
	TillOfficeMenuRow,
	TillPaymentMethodRow,
	TillPaymentMethodsFacts,
	TillPaymentMethodsListView,
	TillPaymentMethodsReadView
} from './types';

export const TILL_PAYMENT_METHODS_PATH = '/erp-financial-settings/office/payment-methods';

/**
 * 🔴 D-W62-13 (screen 120, `w62-b1` §2): the menu of ONE office of the session's own doctor as the checkout computes it —
 * read from the office's bundle (no read of its own, the contract's `bundle.office.paymentMethods`), with the cookies;
 * nothing in the request names a doctor.
 */
export async function getTillOfficeMenu(
	officeId: string,
	signal?: AbortSignal
): Promise<TillOfficeMenuFacts> {
	return mapTillOfficeMenu(
		await httpSessionGet<TillOfficeBundleView>(TILL_SETTINGS_BUNDLE_PATH, {
			params: { officeId },
			signal
		})
	);
}

/**
 * 🔴 D-W62-1A (screen 97): the menus of several offices of a till as the checkout computes them — each office's bundle,
 * together, only its rows kept; one that is not answered fails the whole. Keyed by the office's id (once each).
 */
export async function getTillOfficeMenusOfOffices(
	officeIds: readonly string[],
	signal?: AbortSignal
): Promise<Record<string, TillOfficeMenuRow[]>> {
	const offices = [...new Set(officeIds)];
	const menus = await Promise.all(offices.map((officeId) => getTillOfficeMenu(officeId, signal)));
	return Object.fromEntries(offices.map((officeId, index) => [officeId, menus[index].rows]));
}

/**
 * 🔴 D-W61-A2: the menu of payment of ONE office of the session's own doctor, with the cookies — its stored rows and the
 * ways its profile declares. Nothing in the request names a doctor (no `tenantUserId`).
 */
export async function getTillPaymentMethods(
	officeId: string,
	signal?: AbortSignal
): Promise<TillPaymentMethodsFacts> {
	return mapTillPaymentMethods(
		await httpSessionGet<TillPaymentMethodsReadView>(TILL_PAYMENT_METHODS_PATH, {
			params: { officeId },
			signal
		})
	);
}

/**
 * 🔴 D-W61-A3 (screen 97): the menus of several offices of a till at once — each office's own read, together; one that is
 * not answered fails the whole. Keyed by the office's id (an office named twice is read once).
 */
export async function getTillPaymentMethodsOfOffices(
	officeIds: readonly string[],
	signal?: AbortSignal
): Promise<Record<string, TillPaymentMethodsFacts>> {
	const offices = [...new Set(officeIds)];
	const menus = await Promise.all(
		offices.map((officeId) => getTillPaymentMethods(officeId, signal))
	);
	return Object.fromEntries(offices.map((officeId, index) => [officeId, menus[index]]));
}

/**
 * 🔴 D-W61-A2 · D-W61-AG «Πώς πληρώνουν στο ταμείο;» · 🔴 D-W62-14 «Τρόποι πληρωμής»: `PUT` of ONE office's COMPLETE menu (a
 * way left out is removed; 1 to 19 rows) — the menu as stored now.
 */
export async function setTillPaymentMethods(
	officeId: string,
	rows: readonly TillPaymentMethodRow[]
): Promise<TillPaymentMethodRow[]> {
	return mapTillPaymentMethodsList(
		await httpSessionPut<TillPaymentMethodsListView>(TILL_PAYMENT_METHODS_PATH, {
			body: toTillPaymentMethodsBody(officeId, rows)
		})
	);
}
