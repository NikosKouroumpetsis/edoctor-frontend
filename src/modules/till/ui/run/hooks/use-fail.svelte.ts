import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { isUuid, newUuid } from '$shared/lib/ids';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { personalQueryMeta } from '$shared/query';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	decideTillSaleRun,
	verifyTillSaleRun,
	type TillSaleRun,
	type TillSaleRunDecision
} from '$modules/till/api/attempts';
import {
	checkoutTillSale,
	tillSaleCartQuery,
	type TillSaleCheckedOut,
	type TillSaleCheckoutPlan
} from '$modules/till/api/cart';
import { readTillSaleFailure, readTillSaleHeld } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { readTillBrowserStation } from '$modules/till/api/stations';
import { tillCardTerminalsQuery, tillWebEcrTerminalsQuery } from '$modules/till/api/terminals';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	tillSaleFailAgainPlan,
	tillSaleFailPage,
	type TillSaleFailPick
} from '$modules/till/lib/sale-fail';
import { tillSalePayKey } from '$modules/till/lib/sale-pay';
import type { TillSaleRunLinks } from '../types';

type Press = 'done' | 'skipped' | 'refused';

/** 🔴 D-W62-D7: the key of ONE statement of a press — the payment's id and a new random one, never a word of a person. */
const decisionKeyOf = (attemptId: string) => `till-decision:${attemptId}:${newUuid()}`;

/** An answer that never came (no network, the server's own failure): the same press again is the same write. */
function isLost(error: unknown): boolean {
	return !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
}

/**
 * Screen 114 «Η πληρωμή δεν ολοκληρώθηκε» (D-W62-D4 … DB), on 113's reading (`reader`): the doctor's pick in the page's
 * memory alone; 🔴 D-W62-D7 ONE statement of a press with its key, none without a pick; «Ρωτήστε ξανά τον πάροχο» ONE
 * question that closes nothing; 🔴 D-W62-D4 the receipt of `?from` read (only read) while this earlier payment holds the
 * terminal; 🔴 D-W62-D6 · DB · EC «Δοκιμάστε ξανά» — ONE new checkout with the same way, place (D-W62-DE: by its id) and
 * receipt's way (112 when anything is missing) ⇒ 113 / 115, its key in the page's memory (a lost answer: «Συνέχεια», same
 * key); «Δήλωση: πληρώθηκε» ⇒ 115 of the issued receipt.
 */
export function useTillSaleFail(options: {
	reader: () => { run: TillSaleRun | null; leave: (href: string, message?: string) => void };
	locale: () => SupportedLocale;
	cartId: () => string;
	attemptId: () => string;
	from: () => string | null;
	links: () => TillSaleRunLinks;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const run = $derived(options.reader().run);

	// 🔴 D-W62-D4: `?from` counts only as another receipt's uuid, for a payment that waits for a statement.
	const from = $derived.by(() => {
		const id = options.from();
		if (!id || !isUuid(id) || !run || run.outcome !== 'uncertain') return null;
		return run.cartId?.toLowerCase() === id.toLowerCase() ? null : id;
	});
	const fromRead = createQuery(() => ({
		...tillSaleCartQuery(from ?? ''),
		enabled: browser && from !== null
	}));
	const fromFacts = $derived({ data: fromRead.data, isPending: fromRead.isPending });
	const held = $derived(
		from && fromFacts.data ? { amountInCents: fromFacts.data.totals.totalInCents } : null
	);

	let pick = $state<TillSaleFailPick | null>(null);
	let tried = $state(false);
	let asking = $state(false);
	let busy = $state(false);
	let lost = $state(false);
	let decision: { key: string; pick: TillSaleFailPick } | null = null;
	let again: { key: string; plan: TillSaleCheckoutPlan; cartId: string } | null = null;

	const page = $derived(
		run ? tillSaleFailPage(run, { pick, tried, asking, held, lost }, options.locale()) : null
	);

	const decider = createMutation<
		TillSaleRun | null,
		unknown,
		{ decision: TillSaleRunDecision; key: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ decision: claim, key }) => decideTillSaleRun(options.attemptId(), claim, key)
	}));
	const verifier = createMutation<TillSaleRun | null, unknown, void>(() => ({
		networkMode: 'always' as const,
		mutationFn: () => verifyTillSaleRun(options.attemptId())
	}));
	const checkout = createMutation<
		TillSaleCheckedOut | null,
		unknown,
		{ cartId: string; plan: TillSaleCheckoutPlan; key: string }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ cartId, plan, key }) => checkoutTillSale(cartId, plan, key)
	}));

	const runKey = () => tillQueryKeys.saleRun(options.attemptId());
	/** An answer of `decision` / `verify` into the payment's read — its key marked personal first (U-112.2). */
	function remember(answer: TillSaleRun) {
		const key = runKey();
		client.setQueryDefaults(key, { meta: personalQueryMeta });
		client.setQueryData(key, answer);
	}

	/**
	 * 🔴 D-W62-D2 · DD: a refused write — the session's ends it, a payment not there leaves for «Ταμείο»; the server's refusal
	 * of a state that changed (409: another statement, a payment that closed) is read again and shows the truth with no word;
	 * too many, an answer that never came or anything else say the till's words.
	 */
	async function refuse(error: unknown) {
		const reason = readTillSaleFailure(error);
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'gone') {
			options.reader().leave(options.links().till);
			return;
		}
		if (reason !== 'changed') {
			toasts?.show({
				message: tillWriteFailureText(
					reason === 'rate-limited' ? 'rate-limited' : 'unknown',
					options.locale()
				)
			});
		}
		await client.invalidateQueries({ queryKey: runKey() });
	}

	/**
	 * 🔴 D-W62-D7 · DB · DD (`sale.js` `q-fdecl`): «Δήλωση» — with no pick, «Διαλέξτε τι έδειξε το τερματικό.» and NO call;
	 * else ONE statement (a lost answer keeps its key for the same pick). The earlier payment ⇒ 112 of `?from`, the terminal
	 * released; «Πληρώθηκε» ⇒ 115 of its issued receipt (D-W62-EC); «Δεν πληρώθηκε» ⇒ the receipt's 112, the terminal
	 * released.
	 */
	async function declare(): Promise<Press> {
		tried = true;
		const chosen = pick;
		if (!chosen || busy || asking) return 'skipped';
		busy = true;
		const key = decision?.pick === chosen ? decision.key : decisionKeyOf(options.attemptId());
		decision = { key, pick: chosen };
		try {
			const answer = await decider.mutateAsync({
				decision: chosen === 'paid' ? 'approve' : 'decline',
				key
			});
			decision = null;
			const links = options.links();
			void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
			void client.invalidateQueries({ queryKey: tillQueryKeys.saleCart(options.cartId()) });
			const words = { locale: options.locale() };
			if (from && links.fromPay) {
				options.reader().leave(links.fromPay, m.payments_sale_fail_released({}, words));
			} else if (answer?.outcome === 'declared-not-paid') {
				options.reader().leave(links.pay, m.payments_sale_fail_released({}, words));
			} else if (answer && answer.outcome === null && answer.documentId !== null) {
				options.reader().leave(links.done(answer.documentId));
			} else if (answer) {
				remember(answer);
			} else {
				await client.invalidateQueries({ queryKey: runKey() });
			}
			return 'done';
		} catch (error) {
			if (!isLost(error)) decision = null;
			await refuse(error);
			return 'refused';
		} finally {
			busy = false;
		}
	}

	/** 🔴 D-W62-D7 (`sale.js` `q-fask`): «Ρωτήστε ξανά τον πάροχο» — «Ρωτάμε τον πάροχο…», then its word and the time. */
	async function ask(): Promise<Press> {
		if (asking || busy) return 'skipped';
		asking = true;
		try {
			const answer = await verifier.mutateAsync();
			if (answer) remember(answer);
			else await client.invalidateQueries({ queryKey: runKey() });
			return 'done';
		} catch (error) {
			await refuse(error);
			return 'refused';
		} finally {
			asking = false;
		}
	}

	/**
	 * One checkout of «Δοκιμάστε ξανά» / «Συνέχεια»: its key and plan kept until an answer comes; 🔴 D-W62-EC done ⇒ 113 of the
	 * new payment, else 115 of the issued receipt, else (an answer of none) «Ταμείο».
	 */
	async function send(cartId: string, plan: TillSaleCheckoutPlan, key: string): Promise<Press> {
		again = { key, plan, cartId };
		try {
			const checked = await checkout.mutateAsync({ cartId, plan, key });
			again = null;
			lost = false;
			void client.invalidateQueries({ queryKey: tillQueryKeys.day() });
			const links = options.links();
			options
				.reader()
				.leave(
					checked?.attemptId
						? links.run(checked.attemptId)
						: checked
							? links.done(checked.documentId)
							: links.till
				);
			return 'done';
		} catch (error) {
			const earlier = readTillSaleHeld(error);
			if (earlier) {
				again = null;
				options.reader().leave(options.links().held(earlier.cartId, earlier.attemptId));
				return 'refused';
			}
			if (isLost(error)) {
				lost = true;
				return 'refused';
			}
			again = null;
			lost = false;
			await refuse(error);
			return 'refused';
		}
	}

	/**
	 * 🔴 D-W62-D6 · DB · EC: «Δοκιμάστε ξανά» — the receipt as it is now, the office's places and this browser's station read
	 * (no write), then ONE new checkout with a new key; anything missing ⇒ 112.
	 */
	async function tryAgain(): Promise<Press> {
		const current = run;
		const links = options.links();
		if (busy || !current) return 'skipped';
		busy = true;
		try {
			const cart = await client.fetchQuery({
				...tillSaleCartQuery(options.cartId()),
				staleTime: 0
			});
			if (!cart) {
				options.reader().leave(links.pay);
				return 'skipped';
			}
			const [stations, terminals] = await Promise.all([
				client.fetchQuery(tillCardTerminalsQuery(cart.officeId)),
				client.fetchQuery(tillWebEcrTerminalsQuery(cart.officeId))
			]);
			const plan = tillSaleFailAgainPlan(
				current,
				cart,
				{ stations: stations.stations, terminals },
				readTillBrowserStation(cart.officeId),
				options.locale()
			);
			if (!plan) {
				options.reader().leave(links.pay);
				return 'skipped';
			}
			return await send(cart.id, plan, tillSalePayKey(cart.id, newUuid()));
		} catch (error) {
			await refuse(error);
			return 'refused';
		} finally {
			busy = false;
		}
	}

	/** 🔴 D-W62-D9 (`q14=lost`): «Συνέχεια» — the SAME checkout with the SAME key: it goes on, or starts now, once. */
	async function resume(): Promise<Press> {
		const kept = again;
		if (busy || !lost || !kept) return 'skipped';
		busy = true;
		try {
			return await send(kept.cartId, kept.plan, kept.key);
		} finally {
			busy = false;
		}
	}

	return {
		/** 🔴 D-W62-D4: waiting for the receipt of `?from` before the earlier payment is drawn. */
		get waiting() {
			return from !== null && fromFacts.isPending;
		},
		get page() {
			return page;
		},
		get busy() {
			return busy;
		},
		get asking() {
			return asking;
		},
		/** 🔴 D-W62-D9: the answer of «Δοκιμάστε ξανά» never came — the page says so, «Συνέχεια» with the same key. */
		get lost() {
			return lost;
		},
		choose(value: string) {
			if (value !== 'paid' && value !== 'not') return;
			pick = value;
			tried = false;
		},
		declare,
		ask,
		tryAgain,
		resume,
		/** 🔴 D-W62-D7 (`sale.js` `q-flater`): «Δήλωση αργότερα» ⇒ «Ταμείο», where it waits in «Θέλουν προσοχή». */
		later() {
			options
				.reader()
				.leave(
					options.links().till,
					m.payments_sale_fail_later_toast({}, { locale: options.locale() })
				);
		}
	};
}

export type TillSaleFailHook = ReturnType<typeof useTillSaleFail>;
