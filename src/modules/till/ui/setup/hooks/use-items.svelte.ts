import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import {
	readTillFromServicesFailure,
	readTillSeedFailure,
	type TillSeedFailure
} from '$modules/till/api/failure';
import {
	createTillItemsFromServices,
	seedTillItems,
	tillItemCatalogueQuery,
	tillItemDefaultsQuery,
	tillItemReferenceQuery,
	tillProfileServicesQuery,
	type TillItemCatalogueCode,
	type TillItemsSeedChoice
} from '$modules/till/api/items';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	isTillFromServicesCauseAsked,
	tillFromServicesFailureText,
	tillFromServicesInput,
	tillFromServicesRows,
	type TillFromServicesRow
} from '$modules/till/lib/from-services';
import { tillItemAmountTyped } from '$modules/till/lib/item-form';
import {
	isTillSetupStarterReady,
	tillSetupExtras,
	tillSetupExtrasChoice,
	tillSetupItemsKind,
	tillSetupPriceProblems,
	tillSetupStarterChoice,
	type TillSetupItemsKind,
	type TillSetupPrices
} from '$modules/till/lib/setup';
import type { TillSetup } from './use-setup.svelte';

/** Where the step's reads stand: on their way, one without an answer, or the step. */
export type TillSetupItemsView = 'loading' | 'failed' | 'ready';

/**
 * Wave 6.1 · screen 97, step 5 «Τι χρεώνετε;» (D-W61-AB, D-W61-A1, U-245.4, U-253, U-260; `setup.js` `items`, `VALID.items`,
 * `data-sv`, `data-x`, `data-price`): the first items.
 * - A doctor whose profile has services with a price: one item for each service without one, every one chosen, the 106's
 *   rows and write (`from-services`: tied to its service, its text and price the profile's, U-260 — the profile never
 *   changes), the 106's ONE VAT line (and its one reason under «Απαλλαγή από ΦΠΑ σε όλα» with VAT); and «Άλλα συνηθισμένα»
 *   without a price (`seed-defaults` with their codes).
 * - The till's licence alone, or a profile without services with a price: the starter items as the server makes them for
 *   the doctor (`catalogue`), each with «Τιμή για {είδος}» — every one made, the priced ones with their price.
 * - Items there already: the step says how many and «Επόμενο» goes on even with nothing chosen.
 * - What is typed is the step's own; every refusal in the 104–106 words; the lists read again after a write.
 */
export function useTillSetupItems(options: {
	setup: () => TillSetup;
	locale: () => SupportedLocale;
	tillOnly: () => boolean;
}) {
	const session = getSessionOptional();

	const servicesRead = createQuery(() => ({
		...tillProfileServicesQuery(),
		enabled: browser && !options.tillOnly()
	}));
	const catalogueRead = createQuery(() => ({ ...tillItemCatalogueQuery(), enabled: browser }));
	const defaultsRead = createQuery(() => ({ ...tillItemDefaultsQuery(), enabled: browser }));
	const referenceRead = createQuery(() => ({ ...tillItemReferenceQuery(), enabled: browser }));

	// 🔴 Every field the step needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const services = $derived(options.tillOnly() ? [] : servicesRead.data);
	const catalogue = $derived(catalogueRead.data);
	const defaults = $derived(defaultsRead.data);
	const reference = $derived(referenceRead.data);
	const have = $derived(options.setup().items ?? 0);

	const kind = $derived<TillSetupItemsKind | null>(
		services === undefined ? null : tillSetupItemsKind(options.tillOnly(), services)
	);
	const causeAsked = $derived(
		kind === 'services' && defaults !== undefined && isTillFromServicesCauseAsked(defaults)
	);
	const referenceNeeded = $derived(
		kind === 'services' && defaults !== undefined && (causeAsked || defaults.regime === 'reduced')
	);
	const view = $derived.by((): TillSetupItemsView => {
		const needed = [
			{ ready: services !== undefined, failed: servicesRead.isError },
			{ ready: catalogue !== undefined, failed: catalogueRead.isError },
			{ ready: kind !== 'services' || defaults !== undefined, failed: defaultsRead.isError },
			{ ready: !referenceNeeded || reference !== undefined, failed: referenceRead.isError }
		];
		if (needed.every((read) => read.ready)) return 'ready';
		return needed.some((read) => !read.ready && read.failed) ? 'failed' : 'loading';
	});

	// What the doctor left out of the services (every one starts chosen), «Άλλα συνηθισμένα» ticked, the prices typed.
	let leftOut = $state<string[]>([]);
	let extrasChosen = $state<string[]>([]);
	let prices = $state<TillSetupPrices>({});
	let cause = $state<number | null>(null);
	let causeOpen = $state(false);
	let tried = $state(false);
	let saving = $state(false);
	let failure = $state<string | null>(null);
	// Done once in this step: a second «Επόμενο» after a refusal of the other write never sends it again.
	let servicesMade = $state(false);

	const rows = $derived<TillFromServicesRow[]>(
		kind === 'services' && services
			? tillFromServicesRows(services, options.locale()).map((row) => ({
					...row,
					chosen: !leftOut.includes(row.serviceId)
				}))
			: []
	);
	const extras = $derived(catalogue ? tillSetupExtras(catalogue) : []);
	const chosenCount = $derived(rows.filter((row) => row.chosen).length);
	const priceProblems = $derived(
		tried && catalogue ? tillSetupPriceProblems(catalogue, prices) : []
	);

	const ready = $derived.by(() => {
		if (view !== 'ready') return false;
		if (kind === 'services') return have > 0 || chosenCount > 0 || extrasChosen.length > 0;
		const list = catalogue ?? [];
		if (list.length === 0 || have > 0) return true;
		return isTillSetupStarterReady(list, prices);
	});

	/** A refusal in the step's words (never the server's); the session's ends it. */
	function refuse(text: string | null): false {
		failure = text;
		return false;
	}

	/** «Άλλα συνηθισμένα» or the starter items: `seed-defaults` with the doctor's choice; `true` once stored. */
	async function seed(choice: TillItemsSeedChoice): Promise<boolean> {
		try {
			await seedTillItems(choice);
			return true;
		} catch (error) {
			const reason: TillSeedFailure = readTillSeedFailure(error);
			await refresh();
			if (reason === 'session') {
				session?.expire({});
				return refuse(null);
			}
			return refuse(
				reason === 'vat-regime'
					? tillFromServicesFailureText('vat-regime', options.locale())
					: tillWriteFailureText(
							reason === 'rate-limited' ? 'rate-limited' : 'unknown',
							options.locale()
						)
			);
		}
	}

	/** What a write of an item makes old: the lists, the services with their items, the VAT, the catalogue; the readiness. */
	async function refresh() {
		await options.setup().refresh([tillQueryKeys.items(), tillQueryKeys.servicesVat()]);
	}

	return {
		get view() {
			return view;
		},
		/** 🔴 D-W61-AB: the services of the profile, or the starter items with a price (`null` while read). */
		get kind() {
			return kind;
		},
		get rows() {
			return rows;
		},
		get extras() {
			return extras;
		},
		get extrasChosen() {
			return extrasChosen;
		},
		get catalogue() {
			return catalogue ?? [];
		},
		get prices() {
			return prices;
		},
		get defaults() {
			return defaults ?? null;
		},
		get reference() {
			return reference ?? null;
		},
		/** How many active items the doctor has already (the step says it, and goes on). */
		get have() {
			return have;
		},
		get causeAsked() {
			return causeAsked;
		},
		get cause() {
			return cause;
		},
		get causeMissing() {
			return tried && causeAsked && cause === null && chosenCount > 0;
		},
		get causeOpen() {
			return causeOpen;
		},
		get ready() {
			return ready;
		},
		get saving() {
			return saving;
		},
		get failure() {
			return failure;
		},
		/** 🔴 D-W61-0A: the starter items whose price is no amount, once «Επόμενο» was tried. */
		get priceProblems() {
			return priceProblems;
		},
		retry() {
			for (const read of [servicesRead, catalogueRead, defaultsRead, referenceRead]) {
				if (read.isError) void read.refetch();
			}
		},
		/** 🔴 D-W61-AB (`setup.js` `data-sv`): a service in or out. */
		toggleService(serviceId: string) {
			if (saving) return;
			leftOut = leftOut.includes(serviceId)
				? leftOut.filter((id) => id !== serviceId)
				: [...leftOut, serviceId];
			failure = null;
		},
		/** 🔴 D-W61-AB (`setup.js` `data-x`): one of «Άλλα συνηθισμένα» in or out. */
		toggleExtra(code: TillItemCatalogueCode) {
			if (saving) return;
			extrasChosen = extrasChosen.includes(code)
				? extrasChosen.filter((known) => known !== code)
				: [...extrasChosen, code];
			failure = null;
		},
		/** 🔴 D-W61-0A: «Τιμή για {είδος}» as typed — the shared cutter of «Το είδος» (digits and one comma or dot). */
		typePrice(code: TillItemCatalogueCode, raw: string) {
			if (saving) return;
			prices = { ...prices, [code]: tillItemAmountTyped(raw) };
			failure = null;
		},
		openCause(next: boolean) {
			causeOpen = next && !saving;
		},
		pickCause(next: number | null) {
			if (next !== null && !saving) cause = next;
		},
		/** «Επόμενο»: the items made as the step says; `true` once stored (or nothing to make over items there already). */
		async save(): Promise<boolean> {
			if (saving || !ready) return false;
			tried = true;
			failure = null;
			if (kind === 'services') {
				const made = rows.filter((row) => row.chosen);
				if (made.length > 0 && !servicesMade && defaults) {
					if (causeAsked && cause === null) return false;
					const input = tillFromServicesInput(made, defaults, cause);
					if (!input) return false;
					saving = true;
					try {
						await createTillItemsFromServices(input);
						servicesMade = true;
					} catch (error) {
						const reason = readTillFromServicesFailure(error);
						await refresh();
						saving = false;
						if (reason === 'session') {
							session?.expire({});
							return false;
						}
						return refuse(tillFromServicesFailureText(reason, options.locale()));
					}
				}
				const extra = tillSetupExtrasChoice(extras, extrasChosen);
				saving = true;
				const stored = extra ? await seed(extra) : true;
				if (stored) await refresh();
				saving = false;
				return stored;
			}
			const list = catalogue ?? [];
			if (tillSetupPriceProblems(list, prices).length > 0) return false;
			const typed = list.some((entry) => (prices[entry.code] ?? '').trim() !== '');
			if (list.length === 0 || (have > 0 && !typed)) return true;
			const choice = tillSetupStarterChoice(list, prices);
			if (!choice) return false;
			saving = true;
			const stored = await seed(choice);
			if (stored) await refresh();
			saving = false;
			return stored;
		}
	};
}

export type TillSetupItemsStep = ReturnType<typeof useTillSetupItems>;
