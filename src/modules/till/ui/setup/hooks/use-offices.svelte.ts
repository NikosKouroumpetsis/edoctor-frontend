import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { createTillBranch, makeTillSeat, updateTillBranch } from '$modules/till/api/branches';
import { readTillBranchFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	joinTillOffices,
	tillBranchFailureText,
	tillBranchNumberTyped,
	type TillOffice,
	type TillOfficePlace
} from '$modules/till/lib/offices';
import {
	isTillSetupOfficesComplete,
	tillSetupOfficeProblems,
	tillSetupOfficesPlan,
	tillSetupMoveSeat,
	tillSetupOfficesStart,
	tillSetupToggleOffice,
	type TillSetupOffices,
	type TillSetupOfficeValues,
	type TillSetupOfficeWrite
} from '$modules/till/lib/setup';
import { TILL_TAX_OFFICE_MAX_LENGTH } from '$modules/till/config';
import type { TillSetup } from './use-setup.svelte';

/**
 * Wave 6.1 · screen 97, step 2 «Η έδρα σας» / «Σε ποια ιατρεία κόβετε αποδείξεις;» (D-W61-A8; `setup.js` `offices`,
 * `VALID.offices`, `data-hq`): the logic of «Έδρα και ιατρεία» (screen 100) for every office at once.
 * - The offices are the doctor's (the screen's read), each with its till (the tills' read); the step starts with every one
 *   chosen, each till's tax office and number, a new one with the seat's tax office and the next free number (D-W61-3B).
 * - What is typed is the step's own until «Επόμενο» (`draft` over the start): one office's fields, the seat.
 * - «Επόμενο» writes in its order (`tillSetupOfficesPlan`): the seat's till first, the other new ones, the changes, the
 *   seat moved. A number another office holds stands under its field; any other refusal in the 100's words.
 */
export function useTillSetupOffices(options: {
	setup: () => TillSetup;
	locale: () => SupportedLocale;
	places: () => readonly TillOfficePlace[] | null;
}) {
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const offices = $derived<TillOffice[] | null>(
		options.places() && options.setup().branches
			? joinTillOffices(options.places() ?? [], options.setup().branches ?? [])
			: null
	);
	const start = $derived<TillSetupOffices>(tillSetupOfficesStart(offices ?? []));
	let draft = $state<{
		values: Record<string, Partial<TillSetupOfficeValues>>;
		seat?: string | null;
	}>({ values: {} });
	const state = $derived<TillSetupOffices>({
		values: Object.fromEntries(
			Object.entries(start.values).map(([id, values]) => [id, { ...values, ...draft.values[id] }])
		),
		seat: draft.seat !== undefined ? draft.seat : start.seat
	});
	let tried = $state(false);
	let saving = $state(false);
	let failure = $state<string | null>(null);
	// 🔴 D-W61-3B: the server's `ISSUER_BRANCH_CODE_TAKEN` — the office whose number another till holds.
	let takenAt = $state<string | null>(null);

	function take(officeId: string, next: Partial<TillSetupOfficeValues>) {
		draft = {
			...draft,
			values: { ...draft.values, [officeId]: { ...draft.values[officeId], ...next } }
		};
		failure = null;
		if (next.number !== undefined && takenAt === officeId) takenAt = null;
	}

	/** The tills, the seat and the series a till brings with it are read again; the readiness too. */
	async function refreshTills() {
		await options
			.setup()
			.refresh([
				tillQueryKeys.branches(),
				tillQueryKeys.headquarters(),
				tillQueryKeys.series(),
				tillQueryKeys.paymentMethods()
			]);
	}

	return {
		/** The doctor's offices with their tills (`null` while either read is on its way). */
		get offices() {
			return offices;
		},
		get state() {
			return state;
		},
		/** 🔴 D-W61-A8: «Επόμενο» may write — an office chosen, each with its tax office and number. */
		get complete() {
			return offices !== null && isTillSetupOfficesComplete(offices, state);
		},
		get saving() {
			return saving;
		},
		get failure() {
			return failure;
		},
		problemsOf(officeId: string) {
			const problems = tillSetupOfficeProblems(offices ?? [], state, officeId, tried);
			return takenAt === officeId ? { ...problems, number: 'taken' as const } : problems;
		},
		/** 🔴 D-W61-A8 (`setup.js` `data-toggle`): an office in or out (one with a till stays in). */
		toggle(officeId: string) {
			if (!offices || saving) return;
			const next = tillSetupToggleOffice(offices, state, officeId);
			if (next === state) return;
			draft = {
				values: Object.fromEntries(
					Object.entries(next.values).map(([id, values]) => [id, { ...values }])
				),
				seat: next.seat
			};
			failure = null;
		},
		/** «Δ.Ο.Υ.» as typed: 255 at most (the server trims it). */
		typeTaxOffice(officeId: string, next: string) {
			if (!saving) take(officeId, { taxOffice: next.slice(0, TILL_TAX_OFFICE_MAX_LENGTH) });
		},
		/** «Αριθμός εγκατάστασης» as typed: its digits alone, three at most (100's). */
		typeNumber(officeId: string, next: string) {
			if (!saving) take(officeId, { number: tillBranchNumberTyped(next) });
		},
		/** 🔴 D-W61-A8 (`setup.js` `data-hq`): «Ορισμός ως έδρα» — nothing written until «Επόμενο», «Η έδρα άλλαξε.». */
		makeSeat(officeId: string) {
			if (!offices || saving || !state.values[officeId]?.chosen) return;
			const moved = tillSetupMoveSeat(offices, state, officeId);
			draft = {
				values: Object.fromEntries(
					Object.entries(moved.values).map(([id, values]) => [id, { ...values }])
				),
				seat: moved.seat
			};
			failure = null;
			toasts?.show({ message: m.till_setup_seat_changed({}, { locale: options.locale() }) });
		},
		/** «Επόμενο»: the step's writes in their order; `true` once every one is stored (or there was none to send). */
		async save(): Promise<boolean> {
			if (!offices || saving) return false;
			tried = true;
			if (!isTillSetupOfficesComplete(offices, state)) return false;
			const writes = tillSetupOfficesPlan(offices, state);
			if (writes.length === 0) return true;
			saving = true;
			failure = null;
			let wrote = false;
			let current: TillSetupOfficeWrite | null = null;
			try {
				for (const write of writes) {
					current = write;
					if (write.kind === 'create') await createTillBranch(write.input);
					else if (write.kind === 'update') await updateTillBranch(write.officeId, write.change);
					else await makeTillSeat(write.officeId);
					wrote = true;
				}
			} catch (error) {
				const reason = readTillBranchFailure(error);
				if (wrote || reason !== 'session') await refreshTills();
				saving = false;
				if (reason === 'session') {
					session?.expire({});
					return false;
				}
				if (reason === 'code-taken' && current && current.kind !== 'seat') {
					takenAt = current.kind === 'create' ? current.input.officeId : current.officeId;
					return false;
				}
				failure = tillBranchFailureText(
					reason === 'no-issuer' || reason === 'code-taken' ? 'unknown' : reason,
					options.locale()
				);
				return false;
			}
			await refreshTills();
			saving = false;
			draft = { values: {} };
			tried = false;
			return true;
		}
	};
}

export type TillSetupOfficesStep = ReturnType<typeof useTillSetupOffices>;
