import type { TillSaleRun } from '$modules/till/api/attempts';

/**
 * Screen 113's sample payments (card w62-w12): the prototype's own (`sale.js:258-268`, `:320-387`) — ΑΠΥ-Α 129 of 90,00 €
 * with 2 lines, «Τερματικό ρεσεψιόν» (WebECR), «Sunmi V3H ρεσεψιόν» and «iPhone 15» (devices of the office), «Σοφία
 * Ρήγα» or «Ιδιώτης» — synthetic, for the stories and the tests alone. The counts are fixed (161″ at the terminal, 212″
 * on a device) so the pictures are the same every time.
 */
export const runId = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
export const RUN_CART = runId(0xd1);
export const RUN_ATTEMPT = runId(0xa1);
export const RUN_DOCUMENT = runId(0xdd);
export const RUN_TERMINAL = 'Τερματικό ρεσεψιόν';
export const RUN_SUNMI = 'Sunmi V3H ρεσεψιόν';
export const RUN_IPHONE = 'iPhone 15';
export const RUN_PATIENT = 'Σοφία Ρήγα';
export const RUN_MOBILE = '+30 69•• ••• 001';
export const RUN_TERMINAL_LEFT_MS = 161_000;
export const RUN_DEVICE_LEFT_MS = 212_000;

/** One payment's facts: at a WebECR terminal, before it reached it — change what a state needs. */
export function sampleRun(change: Partial<TillSaleRun> = {}): TillSaleRun {
	return {
		id: RUN_ATTEMPT,
		phase: 'started',
		place: { kind: 'webecr', id: runId(0xf1), name: RUN_TERMINAL, provider: 'webecr' },
		method: 'card',
		amountInCents: 9000,
		series: { name: 'Απόδειξη παροχής υπηρεσιών', code: 'ΑΠΥ-Α', number: 129 },
		itemCount: 2,
		customerName: null,
		delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false },
		leftMs: null,
		readAt: 0,
		pollMs: 2_000,
		cancellable: false,
		documentId: null,
		cartId: RUN_CART,
		outcome: null,
		startedAt: null,
		serverAt: null,
		awaitsDecision: false,
		closesAt: null,
		providerSays: null,
		providerCheckedAt: null,
		...change
	};
}

// D-W62-DE: each place with the server's id of it (a station of the office, a WebECR terminal's record).
const sunmi = {
	kind: 'target-device',
	id: runId(0xe1),
	name: RUN_SUNMI,
	provider: 'viva'
} as const;
const sms = { method: 'SMS', recipientMasked: RUN_MOBILE, printsOnTarget: false } as const;
const onSunmi = { method: 'PRINT', recipientMasked: null, printsOnTarget: true } as const;

/** 🔴 D-W62-CA: every state of `q13` the web shows (and IRIS), as the prototype draws it. */
export const RUN_SAMPLES = {
	send: sampleRun(),
	wait: sampleRun({
		phase: 'at-provider',
		leftMs: RUN_TERMINAL_LEFT_MS,
		customerName: RUN_PATIENT,
		delivery: sms
	}),
	ask: sampleRun({ phase: 'asking-provider' }),
	answer: sampleRun({ phase: 'approved', documentId: RUN_DOCUMENT }),
	pick: sampleRun({
		phase: 'awaiting-target',
		place: sunmi,
		leftMs: 55_000,
		cancellable: true,
		delivery: onSunmi
	}),
	nopick: sampleRun({
		phase: 'awaiting-target',
		place: sunmi,
		leftMs: 20_000,
		cancellable: true,
		customerName: RUN_PATIENT,
		delivery: sms
	}),
	open: sampleRun({
		phase: 'at-provider',
		place: sunmi,
		leftMs: RUN_DEVICE_LEFT_MS,
		customerName: RUN_PATIENT,
		delivery: sms
	}),
	openprint: sampleRun({
		phase: 'at-provider',
		place: sunmi,
		leftMs: RUN_DEVICE_LEFT_MS,
		delivery: onSunmi
	}),
	iphone: sampleRun({
		phase: 'at-provider',
		place: { kind: 'target-device', id: runId(0xe2), name: RUN_IPHONE, provider: 'viva' },
		leftMs: RUN_DEVICE_LEFT_MS
	}),
	iris: sampleRun({
		phase: 'at-provider',
		place: sunmi,
		method: 'iris',
		leftMs: RUN_DEVICE_LEFT_MS,
		customerName: RUN_PATIENT,
		delivery: sms
	}),
	ended: sampleRun({ phase: 'declined', customerName: RUN_PATIENT, delivery: sms })
} satisfies Record<string, TillSaleRun>;

export type RunSample = keyof typeof RUN_SAMPLES;
