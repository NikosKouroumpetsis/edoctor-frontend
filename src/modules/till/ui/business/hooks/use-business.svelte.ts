import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { personalQueryMeta } from '$shared/query';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillWriteFailure } from '$modules/till/api/failure';
import {
	createTillIssuer,
	lookupTillIssuerRegistry,
	tillIssuerQuery,
	updateTillIssuer,
	type TillRegistryLookup
} from '$modules/till/api/issuer';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillRegistryQuery } from '$modules/till/api/registry';
import { setTillServicesVat, tillServicesVatQuery } from '$modules/till/api/services-vat';
import {
	isTillBusinessComplete,
	isTillRegistryTaxOfficeNew,
	isTillServicesApplyBarred,
	isTillTaxNumberChanging,
	isTillTaxNumberValid,
	tillBusinessChanged,
	tillBusinessProblems,
	tillBusinessSaved,
	tillBusinessSavedText,
	tillBusinessSavePlan,
	tillPhoneTyped,
	tillRegistryFill,
	tillRegistryLookupText,
	tillServicesHelp,
	tillTaxNumberTyped,
	tillWriteFailureText,
	type TillBusinessPrefill,
	type TillBusinessSavePlan,
	type TillBusinessValues,
	type TillRegistryLookupProblem
} from '$modules/till/lib/business';
import type { TillBusinessState } from '../types';

/** The issuer's own fields of the page (every one but «ΦΠΑ στις υπηρεσίες σας», which is another resource). */
const ISSUER_FIELDS = ['taxNumber', 'businessName', 'activity', 'phone', 'regime'] as const;

/**
 * Wave 6.1 · screen 99 «Στοιχεία επιχείρησης» (U-250, U-253, U-254; D-W61-22, D-W61-2J, D-W61-2K).
 * - Two reads: the issuer's root (`null` the first time) and «ΦΠΑ στις υπηρεσίες σας». The first time the page holds what
 *   the screen hands in of the profile (U-250.2); nothing is written before «Αποθήκευση».
 * - What is typed is the page's own until «Αποθήκευση» (`draft` over the saved values): «Άκυρο» puts the saved ones back.
 * - «Αποθήκευση» writes only what changed, the issuer first (`POST` / `PATCH`), then the services' VAT (`PUT`, with the
 *   box only when ticked); each answer becomes the saved values at once. `USER_LOCKED` stands under the tax number; a
 *   refusal of the second write keeps its own part changed with the words of a failed save, the first one kept.
 * - Done (or half done): the till's readiness is read again, and `onWrite` (the screen: the doctor's readiness).
 * - An ended licence of the till (`readOnly`): nothing is taken, nothing written.
 * - 🔴 D-W61-4K · U-214 «Συμπλήρωση από το μητρώο της ΑΑΔΕ» (screen 101's codes): with registry codes a button under the tax
 *   number, lit only by a valid one; without them the line «Με τους κωδικούς μητρώου…» with «Προσθήκη κωδικών». Found ⇒
 *   the name and the activity go INTO the form (nothing written) with «Συμπληρώθηκαν…», the tax office held for
 *   «Αποθήκευση» (`registryTaxOffice`); another tax number takes the note and the held tax office away. A lookup is a
 *   plain call of the tax number alone — nothing kept in a cache. What was typed is lost when the page is left, as before.
 * - 🔴 D-W61-A7 (screen 97): the first set-up's first step is this form — its «Επόμενο» saves as «Αποθήκευση» does, says
 *   nothing of its own (`quiet`: the wizard moves on) and learns whether the step may go on.
 */
export function useTillBusiness(options: {
	locale: () => SupportedLocale;
	prefill: () => TillBusinessPrefill | null;
	readOnly: () => boolean;
	onWrite?: () => void;
	quiet?: boolean;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const issuerRead = createQuery(() => ({ ...tillIssuerQuery(), enabled: browser }));
	const vatRead = createQuery(() => ({ ...tillServicesVatQuery(), enabled: browser }));
	// 🔴 D-W61-4K: whether registry codes are stored (the button, or the line «Προσθήκη κωδικών»); never with an ended licence.
	const registryRead = createQuery(() => ({
		...tillRegistryQuery(),
		enabled: browser && !options.readOnly()
	}));
	const registry = $derived({ data: registryRead.data, isError: registryRead.isError });
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const issuer = $derived({
		data: issuerRead.data,
		isError: issuerRead.isError,
		error: issuerRead.error
	});
	const vat = $derived({ data: vatRead.data, isError: vatRead.isError, error: vatRead.error });

	const state = $derived.by((): TillBusinessState => {
		const reads = [issuer, vat];
		if (reads.every((read) => read.data !== undefined)) return 'ready';
		return reads.some((read) => read.data === undefined && read.isError) ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [issuer.error, vat.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const firstTime = $derived(issuer.data === null);
	const saved = $derived(
		tillBusinessSaved(issuer.data ?? null, vat.data?.exempt ?? false, options.prefill())
	);
	// What the doctor typed or chose since the page opened; until then each value IS the saved one.
	let draft = $state<Partial<TillBusinessValues>>({});
	const values = $derived<TillBusinessValues>({ ...saved, ...draft });
	let tried = $state(false);
	let locked = $state(false);
	let apply = $state(false);
	let failure = $state<string | null>(null);

	// 🔴 D-W61-4K: what «Συμπλήρωση από το μητρώο» did — nothing yet, filled, no codes, or a refusal; the tax office it held.
	let lookup = $state<'idle' | 'done' | 'missing' | TillRegistryLookupProblem>('idle');
	let heldTaxOffice = $state<string | null>(null);
	let looking = $state(false);
	const newTaxOffice = $derived(isTillRegistryTaxOfficeNew(issuer.data ?? null, heldTaxOffice));

	const changed = $derived(tillBusinessChanged(saved, values) || newTaxOffice);
	const servicesChanged = $derived(values.exempt !== saved.exempt);
	const problems = $derived(tillBusinessProblems(values, { tried, locked }));

	/** A field's new value; a refusal's words go with the change. */
	function take(next: Partial<TillBusinessValues>) {
		if (options.readOnly()) return;
		draft = { ...draft, ...next };
		failure = null;
	}

	/** 🔴 D-W61-4K: the lookup's note and the tax office it held go (another tax number, «Άκυρο», a save). */
	function forgetLookup() {
		lookup = lookup === 'missing' ? 'missing' : 'idle';
		heldTaxOffice = null;
	}

	/** The fields of one resource back to what the server now keeps (its answer is the saved value). */
	function settle(fields: readonly (keyof TillBusinessValues)[]) {
		draft = Object.fromEntries(
			Object.entries(draft).filter(([name]) => !fields.includes(name as keyof TillBusinessValues))
		) as Partial<TillBusinessValues>;
	}

	// Which write of a save is out, whether one already reached the server, and whether it carried the registry's tax office.
	let stage: 'issuer' | 'services' = 'issuer';
	let wrote = false;
	let wroteTaxOffice = false;

	async function perform(plan: TillBusinessSavePlan): Promise<number> {
		stage = 'issuer';
		wrote = false;
		wroteTaxOffice = false;
		if (plan.issuer) {
			const answer =
				plan.issuer.kind === 'create'
					? await createTillIssuer(plan.issuer.input)
					: await updateTillIssuer(plan.issuer.change);
			wrote = true;
			const issuerKey = tillQueryKeys.issuer();
			if (answer) {
				// The answer is the doctor's own: written by hand, it wears the sign-out's mark (drafts-privacy).
				client.setQueryDefaults(issuerKey, { meta: personalQueryMeta });
				client.setQueryData(issuerKey, answer);
			} else {
				await client.invalidateQueries({ queryKey: issuerKey });
			}
			settle(ISSUER_FIELDS);
			locked = false;
			// 🔴 D-W61-47: the server keeps the registry's tax office now (and wrote the seat's with it).
			wroteTaxOffice = heldTaxOffice !== null;
			forgetLookup();
		}
		stage = 'services';
		if (!plan.services) return 0;
		const answer = await setTillServicesVat(plan.services);
		wrote = true;
		const servicesKey = tillQueryKeys.servicesVat();
		if (answer) {
			const { changedItems, ...facts } = answer;
			client.setQueryDefaults(servicesKey, { meta: personalQueryMeta });
			client.setQueryData(servicesKey, facts);
			settle(['exempt']);
			apply = false;
			return changedItems;
		}
		await client.invalidateQueries({ queryKey: servicesKey });
		settle(['exempt']);
		apply = false;
		return 0;
	}

	/** What a write changed outside the page: the till's readiness, and the doctor's (the screen's). */
	function afterWrite() {
		if (!wrote) return;
		void client.invalidateQueries({ queryKey: tillQueryKeys.readiness() });
		// 🔴 D-W61-47: the seat's tax office changed with it — «Έδρα και ιατρεία» reads its tills again.
		if (wroteTaxOffice) {
			void client.invalidateQueries({ queryKey: tillQueryKeys.branches() });
			void client.invalidateQueries({ queryKey: tillQueryKeys.headquarters() });
		}
		options.onWrite?.();
	}

	const writer = createMutation<number, unknown, TillBusinessSavePlan>(() => ({
		networkMode: 'always' as const,
		mutationFn: (plan) => perform(plan)
	}));

	return {
		get state() {
			return state;
		},
		/** No issuer yet: the page opens with the profile's values (U-250.2). */
		get firstTime() {
			return firstTime;
		},
		get values() {
			return values;
		},
		get saved() {
			return saved;
		},
		get problems() {
			return problems;
		},
		/** «Άκυρο · Αποθήκευση» wait for a change. */
		get changed() {
			return changed;
		},
		get saving() {
			return writer.isPending;
		},
		get failure() {
			return failure;
		},
		/** The note «Αλλάζετε το ΑΦΜ της επιχείρησης»: another valid number over a saved one. */
		get taxNumberChanging() {
			return isTillTaxNumberChanging(saved, values, locked);
		},
		/** «Αλλαγή και στις {ν} υπηρεσίες που έχω ήδη», ticked. */
		get apply() {
			return apply;
		},
		/** What stands under «ΦΠΑ στις υπηρεσίες σας». */
		servicesHelp(specialty: string | null) {
			return tillServicesHelp(
				{
					readOnly: options.readOnly(),
					changed: servicesChanged,
					servicesOnDefault: vat.data?.servicesOnDefault ?? 0,
					firstTime,
					chosenByDoctor: vat.data?.chosenByDoctor ?? false,
					specialty,
					values
				},
				options.locale()
			);
		},
		typeTaxNumber(next: string) {
			const typed = tillTaxNumberTyped(next);
			if (typed !== values.taxNumber) forgetLookup();
			take({ taxNumber: typed });
			locked = false;
		},
		/**
		 * 🔴 D-W61-4K: what stands under the tax number — the button (codes stored), the line «Προσθήκη κωδικών» (none, or the
		 * server said `CREDENTIALS_MISSING`), or nothing (an ended licence; the codes not read yet, or unread).
		 */
		get lookupKind(): 'button' | 'line' | null {
			if (options.readOnly()) return null;
			if (lookup === 'missing' || registry.data === null) return 'line';
			return registry.data ? 'button' : null;
		},
		/** The button is lit by a valid tax number, and while no lookup or save is on its way. */
		get canLookup() {
			return isTillTaxNumberValid(values.taxNumber) && !looking && !writer.isPending;
		},
		get looking() {
			return looking;
		},
		/** «Συμπληρώθηκαν από το μητρώο της ΑΑΔΕ», until the tax number changes or the page is saved. */
		get lookupDone() {
			return lookup === 'done';
		},
		/** A refused lookup in the page's words, `null` none. */
		get lookupFailure() {
			if (lookup === 'idle' || lookup === 'done' || lookup === 'missing') return null;
			return tillRegistryLookupText(lookup, options.locale());
		},
		/** 🔴 D-W61-46 · U-214: the doctor's own tax number looked up; what came fills the form, nothing is written. */
		async lookUp() {
			if (options.readOnly() || looking || writer.isPending) return;
			const taxNumber = values.taxNumber;
			if (!isTillTaxNumberValid(taxNumber)) return;
			looking = true;
			forgetLookup();
			failure = null;
			let answer: TillRegistryLookup;
			try {
				answer = await lookupTillIssuerRegistry(taxNumber);
			} catch (error) {
				looking = false;
				if (error instanceof ApiError && error.status === 401) {
					session?.expire({});
					return;
				}
				lookup = 'unavailable';
				return;
			}
			looking = false;
			// Another tax number typed meanwhile: this answer is not its own.
			if (values.taxNumber !== taxNumber) return;
			if (answer.kind !== 'found') {
				lookup = answer.kind;
				return;
			}
			const filled = tillRegistryFill(values, answer);
			take({ businessName: filled.values.businessName, activity: filled.values.activity });
			heldTaxOffice = filled.taxOffice;
			lookup = 'done';
		},
		typeBusinessName(next: string) {
			take({ businessName: next });
		},
		typeActivity(next: string) {
			take({ activity: next });
		},
		typePhone(next: string) {
			take({ phone: tillPhoneTyped(next) });
		},
		chooseServices(exempt: boolean) {
			take({ exempt });
			// 🔴 D-W61-8D: the box goes with its line — back where it was, or barred under «Απαλλαγή από ΦΠΑ σε όλα».
			if (exempt === saved.exempt || isTillServicesApplyBarred({ exempt, regime: values.regime })) {
				apply = false;
			}
		},
		chooseRegime(regime: TillBusinessValues['regime']) {
			take({ regime });
			if (isTillServicesApplyBarred({ exempt: values.exempt, regime })) apply = false;
		},
		toggleApply() {
			if (options.readOnly()) return;
			apply = !apply;
		},
		/** «Άκυρο»: every value back to the saved one, no refusal, no box. */
		cancel() {
			draft = {};
			tried = false;
			locked = false;
			apply = false;
			failure = null;
			forgetLookup();
		},
		retry() {
			if (issuer.isError) void issuerRead.refetch();
			if (vat.isError) void vatRead.refetch();
		},
		/**
		 * «Αποθήκευση»: only what changed, in its order; nothing while a field is wrong. `true` when what the page holds is
		 * stored (written now, or nothing to write over a stored issuer): the first set-up's step may go on.
		 */
		async save(): Promise<boolean> {
			if (writer.isPending || options.readOnly()) return false;
			if (!changed) return issuer.data != null && isTillBusinessComplete(values);
			tried = true;
			failure = null;
			if (!isTillBusinessComplete(values)) return false;
			const plan = tillBusinessSavePlan(
				issuer.data ?? null,
				saved,
				values,
				apply && servicesChanged,
				heldTaxOffice
			);
			let changedItems: number;
			try {
				changedItems = await writer.mutateAsync(plan);
			} catch (error) {
				afterWrite();
				const reason = readTillWriteFailure(error);
				if (reason === 'session') {
					session?.expire({});
					return false;
				}
				if (reason === 'locked' && stage === 'issuer') {
					locked = true;
					return false;
				}
				failure = tillWriteFailureText(reason === 'locked' ? 'unknown' : reason, options.locale());
				return false;
			}
			afterWrite();
			tried = false;
			if (!options.quiet) {
				toasts?.show({ message: tillBusinessSavedText(changedItems, options.locale()) });
			}
			return true;
		}
	};
}

export type TillBusiness = ReturnType<typeof useTillBusiness>;
