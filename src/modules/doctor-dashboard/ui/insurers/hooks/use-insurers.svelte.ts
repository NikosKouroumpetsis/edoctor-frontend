import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { personalQueryMeta } from '$shared/query';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	doctorInsurerOptionsQuery,
	doctorInsurersQuery,
	readDoctorInsurersFailure,
	replaceDoctorInsurers,
	type DoctorInsurerFacts
} from '$modules/doctor-dashboard/api/insurers';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import { DOCTOR_INSURER_SEARCH_MAX_LENGTH } from '$modules/doctor-dashboard/config';
import {
	buildDoctorInsurerOfficeRows,
	buildDoctorInsurerPick,
	doctorInsurerOfficesOf,
	doctorInsurersCountText,
	doctorInsurersFailureText,
	doctorInsurersLead,
	doctorInsurerWhereText,
	keepDoctorInsurers,
	sameDoctorInsurers,
	setDoctorInsurerOffices,
	toggleDoctorInsurer,
	toggleDoctorInsurerOffice,
	type DoctorInsurerChoice
} from '$modules/doctor-dashboard/lib/insurers';
import type { DoctorInsurersState } from '../types';

/**
 * Wave 5.3 · screen 88, «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» (U-234, D-W53-57 / 58).
 * - Three reads: the catalogue in the page's language, the doctor's insurers with their offices, the doctor's offices.
 * - The choice is the page's own until «Αποθήκευση»: it starts as the saved insurers; a press takes one out or puts one
 *   in at every office; «Σε ποια ιατρεία;» (🔴 D-W53-59: the page's own sheet / window, no address) narrows one to some
 *   offices (at least one). Nothing is shown as saved before the server says so.
 * - No words in the search: «Οι φορείς σας» — the saved insurers — keep their rows in place over the two groups. Words:
 *   ONE list of what they find.
 * - «Αποθήκευση» sends the WHOLE choice in ONE call. Done ⇒ the choice is the server's answer, «Αποθηκεύτηκε.», the
 *   search empties and `onDone` (the holder: below 950 the settings' list, from 950 the page stays, «Οι φορείς σας» now
 *   the new ones). «Άκυρο» puts the saved choice back the same way.
 * - A refusal says why in the page's words and the choice STAYS; when the server says the catalogue or the offices
 *   changed, they are read again. A `401` ends the session.
 */
export function useDoctorInsurers(options: { locale: () => SupportedLocale; onDone: () => void }) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });

	const list = createQuery(() => ({
		...doctorInsurerOptionsQuery(options.locale()),
		enabled: browser
	}));
	const saved = createQuery(() => ({ ...doctorInsurersQuery(), enabled: browser }));
	const officeList = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const catalogue = $derived({ data: list.data, isError: list.isError, error: list.error });
	const mine = $derived({ data: saved.data, isError: saved.isError, error: saved.error });
	const offices = $derived({
		data: officeList.data,
		isError: officeList.isError,
		error: officeList.error
	});

	const state = $derived.by((): DoctorInsurersState => {
		const reads = [catalogue, mine, offices];
		if (reads.every((read) => read.data !== undefined)) return 'ready';
		return reads.some((read) => read.data === undefined && read.isError) ? 'failed' : 'loading';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [catalogue.error, mine.error, offices.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	const known = $derived((catalogue.data ?? []).map((line) => line.id));
	const officeCards = $derived(offices.data ?? []);
	const officeIds = $derived(officeCards.map((office) => office.id));
	const many = $derived(officeCards.length > 1);
	// The saved insurers as they can be sent now (an id the catalogue lost, an office that is gone, D-W53-55).
	const savedChoice = $derived(keepDoctorInsurers(mine.data ?? [], known, officeIds));

	// What the doctor pressed since the page opened; until then the choice IS the saved one.
	let draft = $state<DoctorInsurerChoice[] | null>(null);
	const chosen = $derived(keepDoctorInsurers(draft ?? savedChoice, known, officeIds));
	const chosenIds = $derived(chosen.map((entry) => entry.id));

	// The words of the search. With none, «Οι φορείς σας» holds the saved insurers — as the page opened (D-W53-58): an
	// insurer chosen on the page stays in its group, ticked, where it was pressed.
	let query = $state('');
	const pick = $derived(
		buildDoctorInsurerPick({
			catalogue: catalogue.data ?? [],
			top: savedChoice.map((entry) => entry.id),
			chosen: chosenIds,
			query,
			many,
			locale: options.locale()
		})
	);

	let failure = $state<string | null>(null);
	// The write's own gate: the library tells of a write that began only a timer later, so a second press in between
	// would send the choice twice.
	let saving = $state(false);

	/** The page back to the saved choice: no draft, no words, no refusal. */
	function reset() {
		draft = null;
		query = '';
		failure = null;
	}

	const write = createMutation<DoctorInsurerFacts[] | null, unknown, DoctorInsurerChoice[]>(() => ({
		networkMode: 'always' as const,
		mutationFn: (choice: DoctorInsurerChoice[]) => replaceDoctorInsurers(choice),
		onSettled: () => {
			saving = false;
		},
		onSuccess: (answer) => {
			const choiceKey = doctorDashboardQueryKeys.insurerChoice();
			if (answer) {
				// The answer is the doctor's own: written by hand, it wears the sign-out's mark (drafts-privacy).
				client.setQueryDefaults(choiceKey, { meta: personalQueryMeta });
				client.setQueryData<DoctorInsurerFacts[]>(choiceKey, answer);
			} else {
				void client.invalidateQueries({ queryKey: choiceKey });
			}
			reset();
			toasts?.show({ message: m.doctor_photos_saved({}, messages()) });
			options.onDone();
		},
		onError: (error: unknown) => {
			const reason = readDoctorInsurersFailure(error);
			if (reason === 'session') {
				session?.expire({});
				return;
			}
			if (reason === 'not-in-catalogue' || reason === 'invalid' || reason === 'forbidden') {
				void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.insurers() });
			}
			if (reason === 'forbidden') {
				void client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.officeCards() });
			}
			failure = doctorInsurersFailureText(reason, options.locale());
		}
	}));

	// 🔴 D-W53-59: «Σε ποια ιατρεία;» of ONE insurer — open while it holds an insurer, with its own ticks until «Εντάξει»;
	// each opening starts from the insurer as the page holds it.
	let where = $state<{ id: string; offices: string[] } | null>(null);
	let whereRefused = $state(false);

	return {
		get state() {
			return state;
		},
		/** The page's line: with two offices or more it says each insurer may hold at some of them. */
		get lead() {
			return doctorInsurersLead(officeCards.length, options.locale());
		},
		/** The words of the search, as typed. */
		get query() {
			return query;
		},
		/** No words: «Οι φορείς σας» and the two groups. Words: the one list they find, or «Κανένας φορέας με «…».». */
		get pick() {
			return pick;
		},
		get chosen() {
			return chosenIds;
		},
		/** «Διαλέξατε 3 φορείς.» / «Κανένας φορέας: …», under the lists. */
		get count() {
			return doctorInsurersCountText(chosen.length, options.locale());
		},
		/** «Αποθήκευση» waits for a change. */
		get changed() {
			return !sameDoctorInsurers(chosen, savedChoice);
		},
		get failure() {
			return failure;
		},
		get saving() {
			return saving;
		},
		/** «Σε όλα τα ιατρεία» / «Μόνο: …» under a chosen insurer (two offices or more). */
		whereText(id: string): string {
			const entry = chosen.find((item) => item.id === id);
			return entry ? doctorInsurerWhereText(entry, officeCards, options.locale()) : '';
		},
		/** The words of the search were typed in (or cleared). Nothing is sent. */
		search(typed: string) {
			query = typed.slice(0, DOCTOR_INSURER_SEARCH_MAX_LENGTH);
		},
		/** A press on a row: out, or in at every office. Nothing is sent. */
		toggle(id: string) {
			if (saving || state !== 'ready' || !known.includes(id)) return;
			draft = toggleDoctorInsurer(chosen, id);
			failure = null;
		},
		/** One press, one write: the whole choice as it stands now. */
		save() {
			if (saving || state !== 'ready' || sameDoctorInsurers(chosen, savedChoice)) return;
			saving = true;
			failure = null;
			write.mutate(chosen.map((entry) => ({ id: entry.id, officeIds: [...entry.officeIds] })));
		},
		/** «Άκυρο»: the saved choice again, then the holder's way. */
		cancel() {
			if (saving) return;
			reset();
			options.onDone();
		},
		/** «Δοκιμάστε ξανά»: the reads without an answer are asked for again. */
		retry() {
			if (catalogue.data === undefined) void list.refetch();
			if (mine.data === undefined) void saved.refetch();
			if (offices.data === undefined) void officeList.refetch();
		},
		// ── «Σε ποια ιατρεία;» (🔴 D-W53-59: the prototype's `foSheet`) ──
		/** Whether «Σε ποια ιατρεία;» is open. */
		get whereOpen() {
			return where !== null;
		},
		/** The insurer's name, in «Πού δέχεστε ασθενείς με …». */
		get whereName() {
			return catalogue.data?.find((line) => line.id === where?.id)?.name ?? '';
		},
		get whereRows() {
			return buildDoctorInsurerOfficeRows(officeCards);
		},
		get wherePicked() {
			return where?.offices ?? [];
		},
		/** «Εντάξει» with no office: «Διαλέξτε τουλάχιστον ένα ιατρείο.», and it stays open. */
		get whereRefused() {
			return whereRefused;
		},
		/** «Αλλαγή» under a chosen insurer (two offices or more): its offices ticked as the page holds them. */
		openWhere(id: string) {
			const entry = chosen.find((item) => item.id === id);
			if (saving || state !== 'ready' || !many || !entry) return;
			where = { id, offices: doctorInsurerOfficesOf(entry, officeIds) };
			whereRefused = false;
		},
		/** The window left (its «×», the scrim, Escape, a drag down): nothing changes. */
		closeWhere() {
			where = null;
			whereRefused = false;
		},
		/** A press on an office of «Σε ποια ιατρεία;». Nothing is sent. */
		toggleWhere(officeId: string) {
			if (!where || !officeIds.includes(officeId)) return;
			where = { id: where.id, offices: toggleDoctorInsurerOffice(where.offices, officeId) };
			whereRefused = false;
		},
		/** «Εντάξει»: the insurer holds at the offices ticked (all of them: every office) and the window closes; none ⇒ it stays. */
		confirmWhere() {
			if (!where) return;
			if (where.offices.length === 0) {
				whereRefused = true;
				return;
			}
			draft = setDoctorInsurerOffices(chosen, where.id, where.offices, officeIds);
			where = null;
			failure = null;
		}
	};
}

export type DoctorInsurers = ReturnType<typeof useDoctorInsurers>;
