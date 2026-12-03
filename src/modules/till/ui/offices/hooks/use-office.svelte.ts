import { createMutation, useQueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	createTillBranch,
	makeTillSeat,
	removeTillBranch,
	updateTillBranch
} from '$modules/till/api/branches';
import { readTillBranchFailure, type TillBranchFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillPhoneTyped } from '$modules/till/lib/business';
import {
	isTillBranchNumberTaken,
	tillBranchFailureText,
	tillBranchNumberTyped,
	tillOfficeAddedText,
	tillOfficeChanged,
	tillOfficeProblems,
	tillOfficeSaved,
	tillOfficeSavePlan,
	type TillOffice,
	type TillOfficeSavePlan,
	type TillOfficeValues
} from '$modules/till/lib/offices';
import type { TillOfficesLinks } from '../types';

/** The two windows of the page (U-255): «Ορισμός ως έδρα», «Αφαίρεση ταμείου». */
export type TillOfficeAsked = 'seat' | 'remove';

/**
 * Wave 6.1 · screen 100, the page of ONE office (D-W61-39, 3B, 3C; `till.js` `ofcOffice`, `ofcSave`, `ofcSheet`).
 * - The three fields are the page's own until the button (`draft` over the saved values); without a till they start from
 *   the seat's tax office, the next number and the office's phone (D-W61-3B) — nothing is written before the button.
 * - «Αποθήκευση» sends ONLY what changed (`PATCH`); «Προσθήκη ταμείου» the whole till (`POST`, its series with it).
 * - «Ορισμός ως έδρα» and «Αφαίρεση ταμείου» ask first (U-255): nothing changes before the window's first button.
 * - Done: the list with its words (one office: the page stays); `ISSUER_BRANCH_CODE_TAKEN` under the number,
 *   `ISSUER_BRANCH_CHECKOUT_IN_PROGRESS` as words after the window. An ended licence (D-W61-3F): nothing taken, nothing sent.
 */
export function useTillOffice(options: {
	locale: () => SupportedLocale;
	office: () => TillOffice;
	offices: () => readonly TillOffice[];
	single: () => boolean;
	start: () => { seatTaxOffice: string | null; nextNumber: number; phone: string | null };
	readOnly: () => boolean;
	links: () => TillOfficesLinks;
	afterWrite: () => Promise<void>;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const saved = $derived(
		tillOfficeSaved(options.office(), { ...options.start(), readOnly: options.readOnly() })
	);
	// What the doctor typed since the page opened; until then each value IS the saved one.
	let draft = $state<Partial<TillOfficeValues>>({});
	const values = $derived<TillOfficeValues>({ ...saved, ...draft });
	let tried = $state(false);
	// The number the server said another office holds (`ISSUER_BRANCH_CODE_TAKEN`), until it is typed again.
	let refused = $state<string | null>(null);
	let failure = $state<string | null>(null);
	let asked = $state<TillOfficeAsked | null>(null);

	const adding = $derived(options.office().branch === null);
	const changed = $derived(tillOfficeChanged(saved, values));
	const taken = $derived(
		isTillBranchNumberTaken(values.number, options.offices(), options.office().id) ||
			(refused !== null && refused === values.number)
	);
	const problems = $derived(tillOfficeProblems(values, { tried, taken }));
	const opts = () => ({ locale: options.locale() });

	/** A field's new value; a refusal's words go with the change. */
	function take(next: Partial<TillOfficeValues>) {
		if (options.readOnly()) return;
		draft = { ...draft, ...next };
		failure = null;
	}

	/** Leave for the section — the page leaves the history (its write is done, or it was left). */
	function toList() {
		// The section's address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(options.links().offices, { replaceState: true });
	}

	/** A refused write: the session, the number under its field, «Στοιχεία επιχείρησης» first, else words. */
	function refuse(reason: TillBranchFailure) {
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'code-taken') {
			refused = values.number;
			return;
		}
		if (reason === 'no-issuer') {
			// 🔴 D-W61-3A: «Στοιχεία επιχείρησης» went meanwhile — read again, the note takes the form's place.
			void client.invalidateQueries({ queryKey: tillQueryKeys.issuer() });
			return;
		}
		failure = tillBranchFailureText(reason, options.locale());
	}

	const writer = createMutation<number | null, unknown, TillOfficeSavePlan>(() => ({
		networkMode: 'always' as const,
		mutationFn: async (plan) => {
			if (plan.kind === 'create') return (await createTillBranch(plan.input)).createdSeries;
			await updateTillBranch(options.office().id, plan.change);
			return null;
		}
	}));
	const seater = createMutation<unknown, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId) => makeTillSeat(officeId)
	}));
	const remover = createMutation<unknown, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId) => removeTillBranch(officeId)
	}));

	return {
		get values() {
			return values;
		},
		get saved() {
			return saved;
		},
		get problems() {
			return problems;
		},
		/** No till yet: the button is «Προσθήκη ταμείου» and the till is written whole. */
		get adding() {
			return adding;
		},
		get changed() {
			return changed;
		},
		get saving() {
			return writer.isPending;
		},
		get failure() {
			return failure;
		},
		/** The window open over the page, `null` none. */
		get asked() {
			return asked;
		},
		get confirming() {
			return seater.isPending || remover.isPending;
		},
		typeTaxOffice(next: string) {
			take({ taxOffice: next });
		},
		typeNumber(next: string) {
			take({ number: tillBranchNumberTyped(next) });
		},
		typePhone(next: string) {
			take({ phone: tillPhoneTyped(next) });
		},
		/** «Άκυρο»: one office — every value back to the saved one; with a list — the list. */
		cancel() {
			if (!options.single()) return toList();
			draft = {};
			tried = false;
			refused = null;
			failure = null;
		},
		/** «Αποθήκευση» / «Προσθήκη ταμείου»: only what changed (the whole till the first time); nothing while a field is wrong. */
		async save() {
			if (writer.isPending || options.readOnly() || (!adding && !changed)) return;
			tried = true;
			failure = null;
			if (taken || !values.taxOffice.trim() || values.number === '') return;
			const plan = tillOfficeSavePlan(options.office(), saved, values);
			if (!plan) return;
			let createdSeries: number | null;
			try {
				createdSeries = await writer.mutateAsync(plan);
			} catch (error) {
				await options.afterWrite();
				refuse(readTillBranchFailure(error));
				return;
			}
			await options.afterWrite();
			draft = {};
			tried = false;
			refused = null;
			toasts?.show({
				message:
					createdSeries === null
						? m.doctor_photos_saved({}, opts())
						: tillOfficeAddedText(createdSeries, options.locale())
			});
			if (!options.single()) toList();
		},
		/** U-255: the window first; nothing changes before its first button. */
		ask(what: TillOfficeAsked) {
			if (options.readOnly()) return;
			failure = null;
			asked = what;
		},
		close() {
			if (seater.isPending || remover.isPending) return;
			asked = null;
		},
		/** The window's first button: «Ορισμός ως έδρα» (every number stays) or «Αφαίρεση ταμείου». */
		async confirm() {
			const what = asked;
			if (!what || seater.isPending || remover.isPending || options.readOnly()) return;
			const officeId = options.office().id;
			try {
				if (what === 'seat') await seater.mutateAsync(officeId);
				else await remover.mutateAsync(officeId);
			} catch (error) {
				asked = null;
				await options.afterWrite();
				refuse(readTillBranchFailure(error));
				return;
			}
			asked = null;
			await options.afterWrite();
			toasts?.show({
				message:
					what === 'seat' ? m.doctor_photos_saved({}, opts()) : m.till_offices_removed({}, opts())
			});
			toList();
		}
	};
}

export type TillOfficeForm = ReturnType<typeof useTillOffice>;
