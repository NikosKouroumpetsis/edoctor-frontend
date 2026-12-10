import { untrack } from 'svelte';
import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { tillItemsQuery, type TillItemDetailFacts } from '$modules/till/api/items';
import {
	tillSaleMissingServices,
	tillSaleServiceAddedText,
	tillSaleServiceItemChoices
} from '$modules/till/lib/sale-appointment';
import type { TillSale } from './use-sale.svelte';

/**
 * Screen 117 on 107 «Διαλέξτε είδος» (D-W62-GA · G1; `sale.js` `q-apmiss` … `q-apmok`): the window of a service of the
 * appointment without an item — the doctor's items that are services (104's read, only while a service waits for one), ONE
 * chosen, «Να κόβεται πάντα με αυτό το είδος» on; «Προσθήκη {ποσό}» without a choice says «Διαλέξτε ένα είδος.» and sends
 * nothing, with one it is ONE write through the receipt's writer. 🔴 D-W62-79: with no item of a service, 105's «Νέο είδος»
 * over the page (no address of its own); the item it made is chosen, nothing written by it.
 */
export function useTillSaleAppointmentItem(options: {
	sale: () => TillSale;
	locale: () => SupportedLocale;
}) {
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const tillOnly = $derived(standing?.tillOnly ?? false);
	const sale = $derived(options.sale());
	const missing = $derived(sale.cart ? tillSaleMissingServices(sale.cart) : []);

	const itemsRead = createQuery(() => ({
		...tillItemsQuery(false),
		enabled: browser && !readOnly && missing.length > 0
	}));
	const read = $derived({
		data: itemsRead.data,
		isError: itemsRead.isError,
		error: itemsRead.error
	});
	let ended: unknown = null;
	$effect(() => {
		const error = read.error;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let serviceId = $state<string | null>(null);
	let pick = $state<string | null>(null);
	let keep = $state(true);
	let tried = $state(false);
	let busy = $state(false);
	let creating = $state(false);

	// The window's service while the receipt still waits for it (another device chose meanwhile: the window goes).
	const service = $derived(missing.find((entry) => entry.serviceId === serviceId) ?? null);
	const choices = $derived(tillSaleServiceItemChoices(read.data ?? [], options.locale()));

	return {
		/** The services of the appointment without an item («Η «{υπηρεσία}» δεν έχει είδος»). */
		get missing() {
			return missing;
		},
		/** The service the window is open for (`null`: closed). */
		get service() {
			return creating ? null : service;
		},
		get choices() {
			return choices;
		},
		/** The items' read: on its way, refused, or there. */
		get itemsView(): 'loading' | 'failed' | 'ready' {
			if (read.data !== undefined) return 'ready';
			return read.isError ? 'failed' : 'loading';
		},
		get pick() {
			return pick;
		},
		get keep() {
			return keep;
		},
		/** «Διαλέξτε ένα είδος.» once «Προσθήκη» was pressed without one. */
		get unpicked() {
			return tried && pick === null;
		},
		get busy() {
			return busy;
		},
		/** 105's form over the page (D-W62-79). */
		get creating() {
			return creating;
		},
		get tillOnly() {
			return tillOnly;
		},
		retry() {
			if (itemsRead.isError) void itemsRead.refetch();
		},
		/** 🔴 D-W62-GA (`q-apmiss`): «Διαλέξτε είδος» — no item chosen, «Να κόβεται πάντα» on. */
		open(id: string) {
			if (readOnly || !missing.some((entry) => entry.serviceId === id)) return;
			serviceId = id;
			pick = null;
			keep = true;
			tried = false;
		},
		close() {
			if (busy) return;
			serviceId = null;
		},
		choose(itemId: string) {
			if (!choices.some((choice) => choice.value === itemId)) return;
			pick = itemId;
			tried = false;
		},
		toggleKeep() {
			keep = !keep;
		},
		/**
		 * 🔴 D-W62-GA · G1 (`q-apmok`): «Προσθήκη {ποσό}» — without a choice nothing is sent; with one ONE write ⇒ «Η «{υπηρεσία}»
		 * θα κόβεται πάντα ως «{είδος}»» when the server tied them (its answer names the item on the service), else
		 * «Προστέθηκε: {είδος}». A refusal is said in 107's words and the window stays.
		 */
		async confirm() {
			tried = true;
			const asked = service;
			const chosen = choices.find((choice) => choice.value === pick);
			if (!asked || !chosen || busy || readOnly) return;
			busy = true;
			const done = await sale.addServiceLine({
				itemId: chosen.value,
				serviceId: asked.serviceId,
				link: keep
			});
			busy = false;
			if (!done) return;
			serviceId = null;
			const after = sale.cart?.appointment?.services.find(
				(entry) => entry.serviceId === asked.serviceId
			);
			const tied = keep && after?.itemId === chosen.value;
			toasts?.show({
				message: tillSaleServiceAddedText(asked.title, chosen.label, tied, options.locale())
			});
		},
		/** 🔴 D-W62-79: «Νέο είδος» — 105's form over 107, the window waiting under it. */
		openNew() {
			if (readOnly) return;
			creating = true;
		},
		leaveNew() {
			creating = false;
		},
		/** 🔴 D-W62-79: the item 105's form made — chosen in the window when it is a service; nothing written by it. */
		created(item: TillItemDetailFacts) {
			creating = false;
			if (item.type === 'service') {
				pick = item.id;
				tried = false;
			}
			toasts?.show({ message: m.till_item_created({}, { locale: options.locale() }) });
		}
	};
}

export type TillSaleAppointmentItem = ReturnType<typeof useTillSaleAppointmentItem>;
