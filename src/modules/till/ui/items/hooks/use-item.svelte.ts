import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillItemFormFailure, type TillItemFormFailure } from '$modules/till/api/failure';
import {
	archiveTillItem,
	createTillItem,
	tillItemDefaultsQuery,
	tillItemQuery,
	tillItemReferenceQuery,
	tillItemsQuery,
	tillProfileServicesQuery,
	updateTillItem,
	type TillItemChange,
	type TillItemDetailFacts,
	type TillItemInput,
	type TillItemType,
	type TillItemUnit,
	type TillItemVatRate
} from '$modules/till/api/items';
import {
	hasTillItemProblems,
	isTillItemDescriptionTaken,
	isTillItemLimitProblem,
	isTillItemSameAsProfile,
	isTillItemTaxedDoctor,
	TILL_ITEM_NO_SERVICE,
	tillItemAmountTyped,
	tillItemChanged,
	tillItemChangePlan,
	tillItemDescriptionTyped,
	tillItemFailureText,
	tillItemFirstProblem,
	tillItemInputOf,
	tillItemInRegime,
	tillItemLinkedService,
	tillItemNewValues,
	tillItemProblems,
	tillItemQuantityTyped,
	tillItemSavedValues,
	tillItemStoredLink,
	tillItemWithRate,
	tillItemWithType,
	type TillItemProblemField,
	type TillItemValues
} from '$modules/till/lib/item-form';
import type { TillItemFormEmbed, TillItemsLinks } from '../types';
import { refreshAfterItemWrite } from './refresh';

/** Where the page of an item stands: its reads on their way, one without an answer, or the form. */
export type TillItemFormView = 'loading' | 'failed' | 'ready';

/** The list of the page open over it: «Τύπος», «Μονάδα μέτρησης», «Αιτία απαλλαγής», «Υπηρεσία στο προφίλ». */
export type TillItemSheet = 'type' | 'unit' | 'cause' | 'link';

/**
 * Wave 6.1 · screen 105 «Το είδος» (U-245, U-253, U-255, U-260, U-262; D-W61-87 … 8C; `till.js` `ieOpen`, `ieNew`, `ieBody`,
 * `ieSheet`, `ieSave`, `k-f*`): ONE item, new (`itemId` `null`) or the doctor's own.
 * - Reads: the item (when it exists), the VAT a new one is born with and the issuer's scheme, the server's catalogues (the
 *   31 reasons, the reduced rates), 🔴 D-W61-8C never for the till's licence alone the services of the profile with their
 *   items, and his active items (only for «Έχετε ήδη είδος με αυτή την περιγραφή…», a warning).
 * - The fields are the page's own until «Αποθήκευση» (`draft` over the saved values): nothing of them reaches an address, a
 *   storage, a log or the mutation's cache. 🔴 U-260.3: the service never changes the description or the price.
 * - «Δημιουργία είδους» sends every field, «Αποθήκευση» ONLY what changed (a service another item had moves here at the
 *   server) ⇒ «Το είδος δημιουργήθηκε» / «Αποθηκεύτηκε.» ⇒ the section (screen 104); a problem of a field under it, and
 *   «Χωρίς ΦΠΑ» without a reason never reaches the server (D-W61-8A).
 * - «Αρχειοθέτηση είδους» asks first (U-255) ⇒ `DELETE` (always an archive, U-262) ⇒ «Το είδος αρχειοθετήθηκε» ⇒ the section.
 * - Every refusal in a toast (D-W61-4U's way), never the server's words; after every write (and every refusal but too
 *   many) the lists, the services, the VAT, the readiness and the screen's. An item that is gone or archived leaves for
 *   the section. 🔴 D-W61-8B: an ended licence writes nothing.
 */
export function useTillItem(options: {
	locale: () => SupportedLocale;
	itemId: () => string | null;
	readOnly: () => boolean;
	tillOnly: () => boolean;
	links: () => TillItemsLinks | undefined;
	embed?: () => TillItemFormEmbed | undefined;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const itemRead = createQuery(() => ({
		...tillItemQuery(options.itemId() ?? ''),
		enabled: browser && options.itemId() !== null
	}));
	const defaultsRead = createQuery(() => ({ ...tillItemDefaultsQuery(), enabled: browser }));
	const referenceRead = createQuery(() => ({ ...tillItemReferenceQuery(), enabled: browser }));
	const servicesRead = createQuery(() => ({
		...tillProfileServicesQuery(),
		enabled: browser && !options.tillOnly()
	}));
	const activeRead = createQuery(() => ({
		...tillItemsQuery(false),
		enabled: browser && !options.readOnly()
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const item = $derived({
		data: itemRead.data,
		error: itemRead.error,
		isError: itemRead.isError,
		isSuccess: itemRead.isSuccess
	});
	const defaults = $derived({ data: defaultsRead.data, isError: defaultsRead.isError });
	const reference = $derived({ data: referenceRead.data, isError: referenceRead.isError });
	const services = $derived({
		data: servicesRead.data,
		isError: servicesRead.isError,
		error: servicesRead.error
	});
	const active = $derived(activeRead.data ?? []);
	const isNew = $derived(options.itemId() === null);

	const view = $derived.by((): TillItemFormView => {
		const needed = [
			{ ready: defaults.data !== undefined, failed: defaults.isError },
			{ ready: reference.data !== undefined, failed: reference.isError },
			{ ready: isNew || Boolean(item.data), failed: !isNew && item.isError },
			{ ready: options.tillOnly() || services.data !== undefined, failed: services.isError }
		];
		if (needed.every((read) => read.ready)) return 'ready';
		return needed.some((read) => !read.ready && read.failed) ? 'failed' : 'loading';
	});

	// An item that is not there (another doctor's, archived meanwhile, a broken answer): the section, in its place.
	const gone = $derived(
		!isNew &&
			((item.error instanceof ApiError && item.error.status === 404) ||
				(item.isSuccess && (item.data === null || item.data?.archivedAt !== null)))
	);
	// The page leaves once its write is done: nothing read after it decides where it goes.
	let leaving = false;
	$effect(() => {
		if (!gone || leaving) return;
		untrack(() => toList());
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [item.error, services.error, defaultsRead.error, referenceRead.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const profile = $derived(options.tillOnly() ? [] : (services.data ?? []));
	const storedLink = $derived(
		!isNew && item.data ? tillItemStoredLink(item.data.id, profile) : null
	);
	const saved = $derived.by((): TillItemValues | null => {
		const pair = defaults.data;
		if (!pair || view !== 'ready') return null;
		if (isNew) return tillItemNewValues(pair);
		return item.data ? tillItemSavedValues(item.data, storedLink, options.locale()) : null;
	});
	// What the doctor typed or chose since the page opened; until then each value IS the saved one.
	let draft = $state<Partial<TillItemValues>>({});
	// 🔴 D-W61-89 (`till.js` `vatTouched`): the VAT of a new item follows its type until the doctor picks a rate.
	let vatTouched = $state(false);
	let tried = $state(false);
	let sheet = $state<TillItemSheet | null>(null);
	let limitsChosen = $state<boolean | null>(null);
	let asked = $state(false);

	const values = $derived.by((): TillItemValues | null => {
		const pair = defaults.data;
		if (!saved || !pair) return null;
		return tillItemInRegime({ ...saved, ...draft }, pair);
	});
	const problems = $derived(values ? tillItemProblems(values, tried) : null);
	const plan = $derived(
		!isNew && item.data && values
			? tillItemChangePlan(item.data, storedLink, values, options.tillOnly())
			: null
	);
	// A change that is a problem lights «Αποθήκευση» too: its press shows what is wrong (`till.js` `ieDirty` / `ieErr`).
	const changed = $derived(
		isNew ||
			(saved !== null &&
				values !== null &&
				tillItemChanged(saved, values) &&
				(plan !== null || tillItemInputOf(values, true) === null))
	);
	const linked = $derived(
		values && values.type === 'service' ? tillItemLinkedService(values.link, profile) : null
	);

	const creator = createMutation<TillItemDetailFacts | null, unknown, TillItemInput>(() => ({
		networkMode: 'always' as const,
		mutationFn: (input) => createTillItem(input)
	}));
	const updater = createMutation<TillItemDetailFacts | null, unknown, TillItemChange>(() => ({
		networkMode: 'always' as const,
		mutationFn: (change) => updateTillItem(options.itemId() ?? '', change)
	}));
	const remover = createMutation<TillItemDetailFacts | null, unknown, void>(() => ({
		networkMode: 'always' as const,
		mutationFn: () => archiveTillItem(options.itemId() ?? '')
	}));
	const opts = () => ({ locale: options.locale() });

	/** A field's or a choice's new values; nothing with an ended licence. */
	function take(next: Partial<TillItemValues>) {
		if (options.readOnly()) return;
		draft = { ...draft, ...next };
	}

	/** Leave for the section, in place of this page in the history; 🔴 D-W62-79 inside a sale, back to its page. */
	function toList() {
		leaving = true;
		const embed = options.embed?.();
		if (embed) {
			embed.onLeave();
			return;
		}
		const list = options.links()?.list;
		// The section's address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		if (list) void goto(list, { replaceState: true });
	}

	/** A refusal in a toast — the session's ends it; anything but too many reads the page's facts again first. */
	async function refuse(reason: TillItemFormFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		// The service went meanwhile: the choice goes back to what the server keeps, the profile is read again.
		if (reason === 'service-gone') {
			const kept = { ...draft };
			delete kept.link;
			draft = kept;
		}
		if (reason !== 'rate-limited') await refreshAfterItemWrite(client, options.onWrite);
		toasts?.show({ message: tillItemFailureText(reason, options.locale()) });
	}

	return {
		get view() {
			return view;
		},
		/** A new item (no id yet). */
		get isNew() {
			return isNew;
		},
		/** The item as the server keeps it (`null` new, or while read). */
		get item() {
			return item.data ?? null;
		},
		get values() {
			return values;
		},
		get problems() {
			return problems;
		},
		/** The doctor's VAT of a new item and the issuer's scheme (`null` while read). */
		get defaults() {
			return defaults.data ?? null;
		},
		get reference() {
			return reference.data ?? null;
		},
		/** 🔴 D-W61-8C: the services of the profile with their items — none for the till's licence alone. */
		get services() {
			return profile;
		},
		/** The service the form ties the item to now (`null` none, goods, or the till's licence alone). */
		get linked() {
			return linked;
		},
		/** The service the server ties the item to (the window of «Αρχειοθέτηση είδους» names it). */
		get storedService() {
			return tillItemLinkedService(storedLink, profile);
		},
		/** 🔴 U-253: the doctor's services carry VAT (the accountant's line under «Χωρίς ΦΠΑ»). */
		get taxed() {
			return defaults.data ? isTillItemTaxedDoctor(defaults.data) : false;
		},
		/** 🔴 D-W61-89 (`ieDup`): another active item has this description — a warning, never a stop. */
		get duplicate() {
			return values
				? isTillItemDescriptionTaken(values.description, active, options.itemId())
				: false;
		},
		/** 🔴 U-260.2: the button «Ίδια με το προφίλ: «…»» — a tied item whose words are not the service's. */
		get offersSame() {
			return (
				linked !== null && values !== null && !isTillItemSameAsProfile(values.description, linked)
			);
		},
		/** «Αποθήκευση» lights up with a change; «Δημιουργία είδους» always. */
		get changed() {
			return changed;
		},
		get saving() {
			return creator.isPending || updater.isPending;
		},
		get sheet() {
			return sheet;
		},
		/** «Όρια» (U-274.1) open — closed by default, open when the item has a limit (`till.js` `lim`). */
		get limitsOpen() {
			return limitsChosen ?? Boolean(saved && (saved.maxPrice || saved.maxQuantity));
		},
		/** The window «Αρχειοθέτηση είδους;» is open. */
		get asked() {
			return asked;
		},
		get archiving() {
			return remover.isPending;
		},
		retry() {
			if (itemRead.isError) void itemRead.refetch();
			if (defaultsRead.isError) void defaultsRead.refetch();
			if (referenceRead.isError) void referenceRead.refetch();
			if (servicesRead.isError) void servicesRead.refetch();
		},
		typeDescription(next: string) {
			take({ description: tillItemDescriptionTyped(next) });
		},
		typePrice(next: string) {
			take({ price: tillItemAmountTyped(next) });
		},
		typeMaxPrice(next: string) {
			take({ maxPrice: tillItemAmountTyped(next) });
		},
		typeMaxQuantity(next: string) {
			take({ maxQuantity: tillItemQuantityTyped(next) });
		},
		/** 🔴 U-260.2: «Ίδια με το προφίλ» writes the service's name in the field; it holds with «Αποθήκευση». */
		sameAsProfile() {
			if (linked) take({ description: tillItemDescriptionTyped(linked.title) });
		},
		pickRate(rate: TillItemVatRate) {
			const pair = defaults.data;
			if (!values || !pair || pair.regime === 'zero' || options.readOnly()) return;
			vatTouched = true;
			take(tillItemWithRate(values, rate, pair));
		},
		pickCause(cause: number | null) {
			if (cause === null) return;
			take({ cause });
		},
		pickType(type: TillItemType) {
			const pair = defaults.data;
			if (!values || !pair) return;
			take(tillItemWithType(values, type, !isNew || vatTouched, pair));
		},
		pickUnit(unit: TillItemUnit) {
			take({ unit });
		},
		/** «Υπηρεσία στο προφίλ»: «Καμία» or one of the profile's (another item's moves here with «Αποθήκευση»). */
		pickLink(value: string) {
			if (options.tillOnly()) return;
			if (value === TILL_ITEM_NO_SERVICE) take({ link: null });
			else if (profile.some((service) => service.id === value)) take({ link: value });
		},
		/** A list of the page opens over it, or closes; none with an ended licence (its rows read only). */
		openSheet(next: TillItemSheet | null) {
			if (next !== null && options.readOnly()) return;
			sheet = next;
		},
		toggleLimits() {
			limitsChosen = !(limitsChosen ?? Boolean(saved && (saved.maxPrice || saved.maxQuantity)));
		},
		/** «Άκυρο»: the section, nothing sent. */
		cancel() {
			toList();
		},
		/**
		 * 🔴 D-W61-80 / 89: «Δημιουργία είδους» (every field) or «Αποθήκευση» (only what changed); nothing while a field is
		 * wrong — then the limits open when the problem is theirs, and the first field with a problem is answered (D-W61-8G).
		 */
		async save(): Promise<TillItemProblemField | null> {
			if (creator.isPending || updater.isPending || options.readOnly() || !values) return null;
			tried = true;
			const now = tillItemProblems(values, true);
			if (hasTillItemProblems(now)) {
				if (isTillItemLimitProblem(now)) limitsChosen = true;
				return tillItemFirstProblem(now);
			}
			let created: TillItemDetailFacts | null = null;
			try {
				if (isNew) {
					const input = tillItemInputOf(values, options.tillOnly());
					if (!input) return null;
					created = await creator.mutateAsync(input);
				} else {
					if (plan === null) return null;
					await updater.mutateAsync(plan);
				}
			} catch (error) {
				await refuse(readTillItemFormFailure(error));
				return null;
			}
			leaving = true;
			const made = isNew;
			await refreshAfterItemWrite(client, options.onWrite);
			draft = {};
			tried = false;
			const embed = options.embed?.();
			if (embed && made) {
				if (created) embed.onCreated(created);
				else embed.onLeave();
				return null;
			}
			toasts?.show({
				message: made ? m.till_item_created({}, opts()) : m.doctor_photos_saved({}, opts())
			});
			toList();
			return null;
		},
		/** U-255: the window first; nothing changes before its first button. 🔴 D-W61-8B: never with an ended licence. */
		ask(next: boolean) {
			if (next && (options.readOnly() || isNew || !item.data)) return;
			if (!next && remover.isPending) return;
			asked = next;
		},
		/** 🔴 D-W61-84 · U-262: the window's first button — `DELETE` (always an archive) ⇒ «Το είδος αρχειοθετήθηκε». */
		async archive() {
			const itemId = options.itemId();
			if (itemId === null || remover.isPending || options.readOnly()) return;
			try {
				await remover.mutateAsync();
			} catch (error) {
				asked = false;
				await refuse(readTillItemFormFailure(error));
				return;
			}
			leaving = true;
			asked = false;
			await refreshAfterItemWrite(client, options.onWrite, itemId);
			toasts?.show({ message: m.till_item_archived({}, opts()) });
			toList();
		}
	};
}

export type TillItem = ReturnType<typeof useTillItem>;
