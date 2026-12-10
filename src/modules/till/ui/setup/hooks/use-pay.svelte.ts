import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { readTillPaymentMethodsFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { setTillPaymentMethods } from '$modules/till/api/payment-methods';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillMenuWorks } from '$modules/till/lib/pay-methods';
import {
	tillSetupMenuPlan,
	tillSetupMoreOpen,
	tillSetupWaysChanged,
	tillSetupWaysStart,
	tillSetupWaysUnstored,
	TILL_SETUP_MORE_WAYS,
	TILL_SETUP_WAYS,
	type TillSetupWay
} from '$modules/till/lib/setup';
import type { TillSetup } from './use-setup.svelte';

/**
 * Wave 6.1 · screen 97, step 6 «Πώς πληρώνουν στο ταμείο;» (D-W61-AC, D-W61-AG, D-W61-A2, U-248; `setup.js` `pay`,
 * `VALID.pay`, `data-more`): the ways of payment of the till, ONE choice for every office with a till.
 * - Where it starts: a stored menu's ways (the seat's), else what the profile declares, else «Μετρητά».
 * - «Ολοκλήρωση» stores the COMPLETE menu of each office nobody stored one for yet or 🔴 (D-W62-1A) whose menu has no way
 *   that works (`tillMenuWorks`, 96's and 120's rule), or of every one when the doctor changed the choice (ONE `PUT` per
 *   office): a card or IRIS without a terminal stays chosen but is stored only when its terminal is there (🔴 D-W62-1D:
 *   `configured` of the checkout's menu) — «Μετρητά» with it until then (D-W61-AG), and the end says where it is set.
 * - At least one way (`setup.js` `VALID.pay`); every refusal in the till's settings' words.
 */
export function useTillSetupPay(options: {
	setup: () => TillSetup;
	locale: () => SupportedLocale;
}) {
	const session = getSessionOptional();

	const officeIds = $derived(options.setup().tills.map((till) => till.officeId));
	const menus = $derived(options.setup().payments);
	const working = $derived(options.setup().menus);
	const start = $derived<TillSetupWay[]>(
		tillSetupWaysStart(menus && officeIds.length > 0 ? (menus[officeIds[0]] ?? null) : null)
	);
	let typed = $state<TillSetupWay[] | null>(null);
	const ways = $derived<TillSetupWay[]>(typed ?? start);
	let moreOpen = $state(false);
	let saving = $state(false);
	let failure = $state<string | null>(null);

	return {
		get loaded() {
			return menus !== undefined && working !== undefined;
		},
		get ways() {
			return ways;
		},
		/** «Περισσότεροι τρόποι» stands open (pressed, or one of its ways chosen already). */
		get moreOpen() {
			return moreOpen || tillSetupMoreOpen(ways);
		},
		/** 🔴 D-W61-AC (`setup.js` `VALID.pay`): at least one way. */
		get ready() {
			return menus !== undefined && working !== undefined && ways.length > 0;
		},
		get saving() {
			return saving;
		},
		get failure() {
			return failure;
		},
		/** The ways after a press of the cards — only the six the step offers, in their order. */
		choose(next: readonly string[]) {
			if (saving) return;
			typed = [...TILL_SETUP_WAYS, ...TILL_SETUP_MORE_WAYS].filter((way) => next.includes(way));
			failure = null;
		},
		openMore() {
			moreOpen = true;
		},
		/** «Ολοκλήρωση»: the menus stored (each office with its own); `true` once every one is. */
		async save(): Promise<boolean> {
			if (saving || !menus || !working || ways.length === 0) return false;
			const changed = tillSetupWaysChanged(start, ways);
			const writes = officeIds
				.map((officeId) => ({ officeId, menu: menus[officeId] ?? null }))
				.filter(
					({ officeId, menu }) =>
						changed || !menu?.rows.length || !tillMenuWorks(working[officeId] ?? [])
				)
				.map(({ officeId, menu }) => ({
					officeId,
					rows: tillSetupMenuPlan(menu, working[officeId] ?? null, ways)
				}));
			options.setup().cardUnstored = officeIds.some((officeId) =>
				tillSetupWaysUnstored(working[officeId] ?? null, ways)
			);
			if (writes.some((write) => write.rows.length === 0)) return false;
			if (writes.length === 0) return true;
			saving = true;
			failure = null;
			try {
				for (const write of writes) await setTillPaymentMethods(write.officeId, write.rows);
			} catch (error) {
				const reason = readTillPaymentMethodsFailure(error);
				await options.setup().refresh([tillQueryKeys.paymentMethods()]);
				saving = false;
				if (reason === 'session') {
					session?.expire({});
					return false;
				}
				failure = tillWriteFailureText(
					reason === 'rate-limited' ? 'rate-limited' : 'unknown',
					options.locale()
				);
				return false;
			}
			await options.setup().refresh([tillQueryKeys.paymentMethods()]);
			saving = false;
			return true;
		}
	};
}

export type TillSetupPayStep = ReturnType<typeof useTillSetupPay>;
