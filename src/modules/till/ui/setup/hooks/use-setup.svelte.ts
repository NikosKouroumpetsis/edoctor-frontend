import { untrack } from 'svelte';
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import type { WizardScreenPill, WizardScreenProgress } from '$shared/ui/templates/wizard-screen';
import { tillBranchesQuery } from '$modules/till/api/branches';
import { tillIssuerQuery } from '$modules/till/api/issuer';
import { tillItemsQuery } from '$modules/till/api/items';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillOfficeMenusQuery, tillPaymentMethodsQuery } from '$modules/till/api/payment-methods';
import { tillProviderQuery } from '$modules/till/api/provider';
import { tillReadinessOfficesQuery } from '$modules/till/api/readiness';
import { tillSeriesOfOfficesQuery } from '$modules/till/api/series';
import {
	TILL_SETUP_STAGES,
	tillSetupFirstMissing,
	tillSetupNext,
	tillSetupPrevious,
	tillSetupProgress,
	tillSetupTills,
	type TillSetupReads,
	type TillSetupStep,
	type TillSetupView
} from '$modules/till/lib/setup';
import type { TillSetupLinks } from '../types';

/** Where the page stands: its reads on their way, one without an answer, or a view of the wizard. */
export type TillSetupPage = 'loading' | 'failed' | TillSetupView;

/**
 * Wave 6.1 · screen 97 «Οδηγός πρώτης ρύθμισης» (U-245.4, U-248, U-253, U-247.1; D-W61-A3, D-W61-A6; `setup.js` `STEPS`,
 * `go`, `bar`, `top`): the wizard's controller.
 * - 🔴 D-W61-A3: the reads each step's «έγινε» stands on (`w61-b10` §4) — the issuer, the tills, the provider, the series and
 *   the menus of payment of each office with a till (as stored, and as the checkout computes them), the active items, and
 *   🔴 D-W62-1E the readiness' offices (whether one with a till takes payment); the wizard OPENS on the first step
 *   missing, once, and from then on moves only by «Επόμενο» / «Πίσω» (a read again never moves it). The step lives in the page's memory
 *   alone: never in the address, a storage or a log.
 * - The frame: «Βοήθεια» (the sign-up's), «Αποθήκευση και έξοδος» (the step saved when it is complete, then back where the
 *   doctor came from, said once), the progress in three stages, «Πίσω» (no write; «Έξοδος» on the first step).
 * - Reads that the first set-up's writes make old are read again by each step after its write (`refresh`), and the
 *   doctor's readiness through `onWrite` (the screen's).
 */
export function useTillSetup(options: {
	locale: () => SupportedLocale;
	links: () => TillSetupLinks;
	onLeave: () => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const issuerRead = createQuery(() => ({ ...tillIssuerQuery(), enabled: browser }));
	const branchesRead = createQuery(() => ({ ...tillBranchesQuery(), enabled: browser }));
	const providerRead = createQuery(() => ({ ...tillProviderQuery(), enabled: browser }));
	const itemsRead = createQuery(() => ({ ...tillItemsQuery(false), enabled: browser }));
	const tills = $derived(branchesRead.data ? tillSetupTills(branchesRead.data) : []);
	const tillIds = $derived(tills.map((till) => till.officeId));
	const seriesRead = createQuery(() => ({
		...tillSeriesOfOfficesQuery(tillIds),
		enabled: browser && tillIds.length > 0
	}));
	const paymentsRead = createQuery(() => ({
		...tillPaymentMethodsQuery(tillIds),
		enabled: browser && tillIds.length > 0
	}));
	const menusRead = createQuery(() => ({
		...tillOfficeMenusQuery(tillIds),
		enabled: browser && tillIds.length > 0
	}));
	// 🔴 D-W62-1E: whether an office with a till takes payment — the server's readiness, 96's ✓.
	const readinessRead = createQuery(() => ({ ...tillReadinessOfficesQuery(), enabled: browser }));

	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const reads = $derived<TillSetupReads>({
		issuer: issuerRead.data === undefined ? undefined : issuerRead.data !== null,
		branches: branchesRead.data,
		provider: providerRead.data,
		series: tillIds.length === 0 ? {} : seriesRead.data,
		items: itemsRead.data?.length,
		payments: tillIds.length === 0 ? {} : paymentsRead.data,
		menus: tillIds.length === 0 ? {} : menusRead.data,
		offices: readinessRead.data?.offices
	});
	const errors = $derived([
		issuerRead.error,
		branchesRead.error,
		providerRead.error,
		itemsRead.error,
		seriesRead.error,
		paymentsRead.error,
		menusRead.error,
		readinessRead.error
	]);
	const first = $derived(tillSetupFirstMissing(reads));
	const failed = $derived(
		first === null &&
			[
				issuerRead,
				branchesRead,
				providerRead,
				itemsRead,
				seriesRead,
				paymentsRead,
				menusRead,
				readinessRead
			].some((read) => read.isError && read.data === undefined)
	);

	// 🔴 D-W61-A6: the first step missing, taken ONCE — a step's own write must never move the doctor elsewhere.
	let view = $state<TillSetupView | null>(null);
	$effect(() => {
		const opened = first;
		if (opened === null) return;
		untrack(() => {
			if (view === null) view = opened;
		});
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = errors.find((entry) => entry instanceof ApiError && entry.status === 401);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	// 🔴 D-W61-AG: a card or IRIS chosen without a terminal at «Ολοκλήρωση» (the end then says where it is set).
	let cardUnstored = $state(false);
	// 🔴 D-W61-A9: the provider was connected in this wizard (its step no longer says the eDoctor team made it).
	let connectedHere = $state(false);
	let leaving = $state(false);

	/** Another view of the wizard, from its top (`setup.js` `go`). */
	function show(next: TillSetupView) {
		view = next;
		if (browser) window.scrollTo?.(0, 0);
	}

	/** Back where the doctor came from (the screen's: the page before it, else the till's home). */
	function leave() {
		leaving = true;
		options.onLeave();
	}

	/**
	 * 🔴 D-W61-A6 «Αποθήκευση και έξοδος»: the step saved as «Επόμενο» saves it when it is complete (`commit`; a refused one
	 * stays with its words), then «Όσα βήματα τελείωσαν έχουν αποθηκευτεί…» and back where the doctor came from.
	 */
	async function saveAndExit(commit?: () => Promise<boolean>) {
		if (leaving) return;
		if (commit && !(await commit())) return;
		toasts?.show({ message: m.till_setup_saved_exit({}, { locale: options.locale() }) });
		leave();
	}

	return {
		/** Where the page stands: a step, the end, its reads on their way, or one without an answer. */
		get page(): TillSetupPage {
			if (view !== null) return view;
			return failed ? 'failed' : 'loading';
		},
		/** 🔴 D-W61-A3: the offices of the doctor with a till (the seat first), as the tills' read says them. */
		get tills() {
			return tills;
		},
		get branches() {
			return branchesRead.data;
		},
		get provider() {
			return providerRead.data;
		},
		get series() {
			return tillIds.length === 0 ? {} : seriesRead.data;
		},
		get payments() {
			return tillIds.length === 0 ? {} : paymentsRead.data;
		},
		/** 🔴 D-W62-1A: each till's menu as the checkout computes it (`configured`; `undefined` while read). */
		get menus() {
			return tillIds.length === 0 ? {} : menusRead.data;
		},
		/** How many active items the doctor has (`undefined` while read). */
		get items() {
			return itemsRead.data?.length;
		},
		get cardUnstored() {
			return cardUnstored;
		},
		set cardUnstored(next: boolean) {
			cardUnstored = next;
		},
		get connectedHere() {
			return connectedHere;
		},
		set connectedHere(next: boolean) {
			connectedHere = next;
		},
		retry() {
			for (const read of [
				issuerRead,
				branchesRead,
				providerRead,
				itemsRead,
				seriesRead,
				paymentsRead,
				menusRead,
				readinessRead
			]) {
				if (read.isError) void read.refetch();
			}
		},
		/** 🔴 D-W61-A6 (`setup.js` `bar`): the step's stage and how far into it, its spoken name «Στάδιο {ν} από 3». */
		progressOf(step: TillSetupStep): WizardScreenProgress {
			const { stage, fill } = tillSetupProgress(step);
			return {
				steps: TILL_SETUP_STAGES,
				currentStep: stage,
				fill,
				label: m.doctor_onboarding_frame_progress({ n: stage + 1 }, { locale: options.locale() })
			};
		},
		/** «Πίσω», or «Έξοδος» on the first step (`setup.js` `bar`). */
		backLabel(step: TillSetupStep): string {
			const opts = { locale: options.locale() };
			return tillSetupPrevious(step)
				? m.doctor_onboarding_frame_back({}, opts)
				: m.till_setup_exit({}, opts);
		},
		/** 🔴 D-W61-A6: «Πίσω» writes nothing — the step before; on the first, back where the doctor came from. */
		goBack(step: TillSetupStep) {
			if (leaving) return;
			const previous = tillSetupPrevious(step);
			if (previous) show(previous);
			else leave();
		},
		/** 🔴 D-W61-A6: a step stored — the next one, the end after the last. */
		goNext(step: TillSetupStep) {
			if (!leaving) show(tillSetupNext(step));
		},
		/**
		 * «Βοήθεια» (the sign-up's: the help centre, a page of its own, U-102) and, on a step, «Αποθήκευση και έξοδος» —
		 * locked while the step writes.
		 */
		pills(
			commit: (() => Promise<boolean>) | undefined,
			busy: boolean,
			step: boolean
		): WizardScreenPill[] {
			const opts = { locale: options.locale() };
			const help: WizardScreenPill = {
				key: 'help',
				label: m.doctor_onboarding_frame_help_long({}, opts),
				shortLabel: m.doctor_onboarding_frame_help({}, opts),
				icon: 'help-circle-outline',
				href: options.links().help,
				testId: 'till-setup-help'
			};
			if (!step) return [help];
			return [
				help,
				{
					key: 'save-exit',
					label: m.doctor_onboarding_frame_save_exit({}, opts),
					disabled: busy || leaving,
					onClick: () => void saveAndExit(commit),
					testId: 'till-setup-save-exit'
				}
			];
		},
		saveAndExit,
		/** «Στο ταμείο» and the end's own ways: the wizard leaves the history. */
		leave,
		/**
		 * What a write of the wizard makes old: the till's reads it stands on (the issuer, the tills, the provider, the
		 * series, the items, the menus, the catalogue), the till's readiness, then the screen's (the doctor's).
		 */
		async refresh(keys: readonly (readonly unknown[])[]) {
			await Promise.all([
				...keys.map((queryKey) => client.invalidateQueries({ queryKey })),
				client.invalidateQueries({ queryKey: tillQueryKeys.readiness() })
			]);
			options.onWrite?.();
		}
	};
}

export type TillSetup = ReturnType<typeof useTillSetup>;
