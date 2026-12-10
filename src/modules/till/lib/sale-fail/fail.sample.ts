import type { TillSaleRun } from '$modules/till/api/attempts';
import {
	RUN_CART,
	RUN_PATIENT,
	RUN_SUNMI,
	RUN_TERMINAL,
	runId,
	sampleRun
} from '$modules/till/lib/sale-run/run.sample';
import type { TillSaleFailContext } from './index';

/**
 * Screen 114's sample payments (card w62-w13): the prototype's own (`sale.js:248-257`, `:388-451`) — ΑΠΥ-Α 129 of 90,00 €
 * with 2 lines at 15:08, «Τερματικό ρεσεψιόν» (WebECR) or «Sunmi V3H ρεσεψιόν» (a device of the office), «Σοφία Ρήγα» or
 * «Ιδιώτης»; the earlier payment ΑΠΥ-Α 128 of 40,00 € at 12:40 for «Νίκος Αλεξίου». Synthetic, for the stories and the
 * tests alone. The times are fixed on the server's clock (Athens, 06/12/2026): started 15:08, last check 15:12, the
 * provider's word at 15:14, the device's wait until 15:18, the server's now 15:20.
 */
const at = (clock: string) => Date.parse(`2026-12-06T${clock}:00.000+02:00`);
export const FAIL_STARTED_AT = at('15:08');
export const FAIL_CHECKED_AT = at('15:12');
export const FAIL_SAID_AT = at('15:14');
export const FAIL_CLOSES_AT = at('15:18');
export const FAIL_SERVER_AT = at('15:20');
export const FAIL_HELD_AT = at('12:40');
export const FAIL_HELD_ATTEMPT = runId(0xa0);
export const FAIL_HELD_CART = runId(0xc0);
export const FAIL_HELD_PATIENT = 'Νίκος Αλεξίου';

// D-W62-DE: each place with the server's id of it (the device's station, the WebECR terminal's record).
const sunmi = {
	kind: 'target-device',
	id: runId(0xe1),
	name: RUN_SUNMI,
	provider: 'viva'
} as const;
const terminal = {
	kind: 'webecr',
	id: runId(0xf1),
	name: RUN_TERMINAL,
	provider: 'webecr'
} as const;

/** One payment that did not end in «Πληρώθηκε», at the server's times — change what a case needs. */
export function sampleFail(change: Partial<TillSaleRun> = {}): TillSaleRun {
	return sampleRun({
		phase: 'declined',
		place: sunmi,
		outcome: 'declined',
		startedAt: FAIL_STARTED_AT,
		serverAt: FAIL_SERVER_AT,
		...change
	});
}

const uncertain = sampleFail({
	phase: 'uncertain',
	place: terminal,
	outcome: 'uncertain',
	customerName: RUN_PATIENT,
	awaitsDecision: true,
	providerSays: 'no-answer',
	providerCheckedAt: FAIL_CHECKED_AT
});

/** The page's own context beside a payment: nothing picked, nothing asked, no receipt of `?from`. */
export const FAIL_CONTEXT: TillSaleFailContext = {
	pick: null,
	tried: false,
	asking: false,
	held: null,
	lost: false
};

/** 🔴 D-W62-DC: every case of `q14` the web shows (all but the application's `notsent*`, and the web's `devwait`). */
export const FAIL_SAMPLES = {
	declined: { run: sampleFail(), context: FAIL_CONTEXT },
	failed: { run: sampleFail({ phase: 'failed', outcome: 'failed' }), context: FAIL_CONTEXT },
	cancelled: {
		run: sampleFail({ phase: 'cancelled', place: terminal, outcome: 'cancelled-at-terminal' }),
		context: FAIL_CONTEXT
	},
	timeout: { run: sampleFail({ phase: 'failed', outcome: 'timed-out' }), context: FAIL_CONTEXT },
	noanswer: {
		run: sampleFail({ phase: 'failed', outcome: 'closed-without-answer' }),
		context: FAIL_CONTEXT
	},
	uncertain: { run: uncertain, context: FAIL_CONTEXT },
	uncpaid: { run: uncertain, context: { ...FAIL_CONTEXT, pick: 'paid' } },
	uncnot: { run: uncertain, context: { ...FAIL_CONTEXT, pick: 'not' } },
	uncsaid: {
		run: { ...uncertain, providerSays: 'approved', providerCheckedAt: FAIL_SAID_AT },
		context: FAIL_CONTEXT
	},
	asking: { run: uncertain, context: { ...FAIL_CONTEXT, asking: true } },
	choose: { run: uncertain, context: { ...FAIL_CONTEXT, tried: true } },
	held: {
		run: {
			...uncertain,
			id: FAIL_HELD_ATTEMPT,
			cartId: FAIL_HELD_CART,
			amountInCents: 4000,
			itemCount: 1,
			customerName: FAIL_HELD_PATIENT,
			series: { ...uncertain.series, number: 128 },
			startedAt: FAIL_HELD_AT
		},
		context: { ...FAIL_CONTEXT, held: { amountInCents: 9000 } }
	},
	devwait: {
		run: sampleFail({
			phase: 'at-provider',
			outcome: 'awaiting-target-answer',
			closesAt: FAIL_CLOSES_AT
		}),
		context: FAIL_CONTEXT
	},
	review: {
		run: sampleFail({
			phase: 'manual-review',
			outcome: 'manual-review',
			customerName: RUN_PATIENT
		}),
		context: FAIL_CONTEXT
	},
	lost: {
		run: sampleFail({ phase: 'started', place: terminal, outcome: null, startedAt: null }),
		context: { ...FAIL_CONTEXT, lost: true }
	}
} satisfies Record<string, { run: TillSaleRun; context: TillSaleFailContext }>;

export type FailSample = keyof typeof FAIL_SAMPLES;

export { RUN_CART as FAIL_CART };
