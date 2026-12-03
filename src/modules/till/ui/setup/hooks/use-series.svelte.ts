import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { readTillSeriesFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { bootstrapTillSeries } from '$modules/till/api/series';
import { tillSeriesPageFailureText, tillSeriesStartTyped } from '$modules/till/lib/series-form';
import {
	isTillSetupSeriesReady,
	tillSetupNumbersStart,
	tillSetupSeriesPlan,
	type TillSetupContinuedKind,
	type TillSetupNumbers
} from '$modules/till/lib/setup';
import type { TillSetup } from './use-setup.svelte';

/**
 * Wave 6.1 · screen 97, step 4 «Οι σειρές παραστατικών σας» (D-W61-AA, D-W61-A0, U-248; `setup.js` `series`, `VALID.series`,
 * `data-num`): the six series of each office with a till — nothing to do; «Συνεχίζω την αρίθμηση από άλλο πρόγραμμα» opens
 * «Συνεχίζει από» on the ΑΠΥ and the ΤΠΥ of each office that issued nothing yet.
 * - «Επόμενο» sends ONE `bootstrap-defaults` per office that lacks a kind or gets another first number (103's numbering
 *   rule at the server: a series that issued answers 409 `SERIES_LOCKED`, nothing changed) — in the 103's words.
 * - What is typed is the step's own (digits only, seven at most), never an address, a storage or a log.
 */
export function useTillSetupSeries(options: {
	setup: () => TillSetup;
	locale: () => SupportedLocale;
}) {
	const session = getSessionOptional();

	const officeIds = $derived(options.setup().tills.map((till) => till.officeId));
	const series = $derived(options.setup().series ?? {});
	const start = $derived(tillSetupNumbersStart(officeIds, series));
	let continuing = $state(false);
	let typed = $state<TillSetupNumbers>({});
	const numbers = $derived<TillSetupNumbers>(
		Object.fromEntries(
			officeIds.map((officeId) => [officeId, { ...start[officeId], ...typed[officeId] }])
		)
	);
	let saving = $state(false);
	let failure = $state<string | null>(null);

	return {
		get officeIds() {
			return officeIds;
		},
		/** The active series of each office (`{}` while read). */
		get series() {
			return series;
		},
		get loaded() {
			return options.setup().series !== undefined;
		},
		get continuing() {
			return continuing;
		},
		get numbers() {
			return numbers;
		},
		get ready() {
			return isTillSetupSeriesReady(officeIds, series, continuing, numbers);
		},
		get saving() {
			return saving;
		},
		get failure() {
			return failure;
		},
		/** «Συνεχίζω την αρίθμηση από άλλο πρόγραμμα»: closed, what was typed goes with it. */
		toggleContinuing() {
			if (saving) return;
			continuing = !continuing;
			if (!continuing) typed = {};
			failure = null;
		},
		/** «Συνεχίζει από» as typed — digits only, seven at most (103's «Ξεκινά από τον αριθμό»). */
		typeNumber(officeId: string, kind: TillSetupContinuedKind, raw: string) {
			if (saving) return;
			typed = { ...typed, [officeId]: { ...typed[officeId], [kind]: tillSeriesStartTyped(raw) } };
			failure = null;
		},
		/** «Επόμενο»: the series each office lacks and the first numbers typed; `true` once every write is stored. */
		async save(): Promise<boolean> {
			if (saving || options.setup().series === undefined) return false;
			if (!isTillSetupSeriesReady(officeIds, series, continuing, numbers)) return false;
			const writes = tillSetupSeriesPlan(officeIds, series, continuing, numbers);
			if (writes.length === 0) return true;
			saving = true;
			failure = null;
			try {
				for (const write of writes) await bootstrapTillSeries(write.officeId, write.startNumbers);
			} catch (error) {
				const reason = readTillSeriesFailure(error);
				await options.setup().refresh([tillQueryKeys.series()]);
				saving = false;
				if (reason === 'session') {
					session?.expire({});
					return false;
				}
				failure = tillSeriesPageFailureText(reason, options.locale());
				return false;
			}
			await options.setup().refresh([tillQueryKeys.series()]);
			saving = false;
			typed = {};
			continuing = false;
			return true;
		}
	};
}

export type TillSetupSeriesStep = ReturnType<typeof useTillSetupSeries>;
