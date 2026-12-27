import { untrack } from 'svelte';
import { createMutation } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import {
	confirmSecondStepSetup,
	recoverSecondStep,
	startSecondStepSetup,
	verifySecondStep,
	type SecondStepChallenge
} from '$modules/auth/api/second-step';
import { authCodeLength } from '$modules/auth/config/sign-in';
import { normalizeRecoveryCode, readSecondStepFailure } from '$modules/auth/lib/second-step';

export type SecondStepContext = {
	locale: () => SupportedLocale;
	/** The cookies of the session are here; `recoveryCodes` are the new ones to show, once (none for a connected phone). */
	onPassed: (recoveryCodes: readonly string[]) => void | Promise<void>;
	/** The ticket is over (15 minutes, a spent one): only a new sign-in goes on. */
	onExpired: () => void;
	/** Five wrong answers: `lockedMinutes` says for how long. */
	onLocked: () => void;
};

type Asked = { ticket: string; answer: string };

/**
 * Wave 7.1 · screen 140: the second step of a member of the eDoctor team, one state for the sign-in's window and the
 * invitation's page. 🔴 The ticket, the phone's key and the recovery codes live in this instance alone — no address, no
 * storage — and `clear` takes them, out of the client's memory of writes too.
 */
export class SecondStepState {
	#context: SecondStepContext;
	#ticket = $state.raw<{ value: string; endsAt: number } | null>(null);
	/** From the press to the refusal, and on after a right answer: the queries' own `isPending` comes a moment later. */
	#sending = $state(false);

	stage = $state<'code' | 'setup'>('code');
	code = $state('');
	recoveryCode = $state('');
	error = $state<string | null>(null);
	lockedMinutes = $state(0);

	#verify = createMutation(() => ({
		mutationFn: ({ ticket, answer }: Asked) => verifySecondStep(ticket, answer),
		gcTime: 0
	}));
	#recover = createMutation(() => ({
		mutationFn: ({ ticket, answer }: Asked) => recoverSecondStep(ticket, answer),
		gcTime: 0
	}));
	#start = createMutation(() => ({
		mutationFn: (ticket: string) => startSecondStepSetup(ticket),
		gcTime: 0
	}));
	#confirm = createMutation(() => ({
		mutationFn: ({ ticket, answer }: Asked) => confirmSecondStepSetup(ticket, answer),
		gcTime: 0
	}));

	/** The phone to connect, as the server answered it; `null` until then. `setupFailed`: the read did not get through. */
	readonly setup = $derived(this.#start.data ?? null);
	readonly setupFailed = $derived(this.#start.isError);
	/** The new codes of a phone just connected: they stay in the write's own answer until `clear`. */
	readonly recoveryCodes = $derived<readonly string[]>(this.#confirm.data ?? []);
	/** An answer is on its way, or it was right and the session is being read: no second press. */
	readonly isBusy = $derived(this.#sending);
	/** The phone is being connected right now: leaving would lose the codes that come back. */
	readonly isConfirming = $derived(this.#sending && this.stage === 'setup');
	readonly canSubmitCode = $derived(this.code.length === authCodeLength);

	constructor(context: SecondStepContext) {
		this.#context = context;
	}

	/** Whether the ticket can still be used: «Συνέχεια» with the same email comes back here, with no new code. */
	get isLive(): boolean {
		return this.#liveTicket() !== null;
	}

	begin(challenge: SecondStepChallenge) {
		this.clear();
		this.stage = challenge.state;
		this.#ticket = {
			value: challenge.ticket,
			endsAt: Date.now() + challenge.expiresInSeconds * 1000
		};
		if (challenge.state === 'setup') void this.loadSetup();
	}

	clear() {
		this.#ticket = null;
		this.#sending = false;
		this.code = '';
		this.recoveryCode = '';
		this.error = null;
		this.lockedMinutes = 0;
		untrack(() => {
			for (const write of [this.#verify, this.#recover, this.#start, this.#confirm]) write.reset();
		});
	}

	#liveTicket(): string | null {
		return this.#ticket && Date.now() < this.#ticket.endsAt ? this.#ticket.value : null;
	}

	/** The QR and the key of the phone; the same ticket answers the same ones. */
	async loadSetup() {
		const ticket = this.#liveTicket();
		if (!ticket) return this.#context.onExpired();
		try {
			await this.#start.mutateAsync(ticket);
		} catch (error) {
			if (this.#ticket?.value !== ticket) return;
			if (readSecondStepFailure(error).kind === 'expired') this.#context.onExpired();
		}
	}

	/** «Συνέχεια»: the 6 digits of a connected phone, or the first ones of the phone being connected. */
	submitCode(): Promise<void> {
		if (!this.canSubmitCode) return Promise.resolve();
		const setup = this.stage === 'setup';
		const options = { locale: this.#context.locale() };
		return this.#send(m.auth_second_step_errors_wrong_code({}, options), async (ticket) => {
			const asked = { ticket, answer: this.code };
			if (setup) return this.#confirm.mutateAsync(asked);
			await this.#verify.mutateAsync(asked);
			return [];
		});
	}

	/** «Σύνδεση» with a recovery code, typed with or without its dash. */
	submitRecovery(): Promise<void> {
		const options = { locale: this.#context.locale() };
		const code = normalizeRecoveryCode(this.recoveryCode);
		if (!code) {
			this.error = m.auth_second_step_errors_recovery_shape({}, options);
			return Promise.resolve();
		}
		return this.#send(m.auth_second_step_errors_wrong_recovery({}, options), async (ticket) => {
			await this.#recover.mutateAsync({ ticket, answer: code });
			return [];
		});
	}

	/** One answer at a time. A wrong one is emptied; one that never got through stays as it was typed. */
	async #send(wrong: string, ask: (ticket: string) => Promise<readonly string[]>) {
		if (this.isBusy) return;
		const ticket = this.#liveTicket();
		if (!ticket) return this.#context.onExpired();
		this.error = null;
		this.#sending = true;
		try {
			const recoveryCodes = await ask(ticket);
			if (this.#ticket?.value === ticket) this.#ticket = null;
			await this.#context.onPassed(recoveryCodes);
		} catch (error) {
			if (this.#ticket?.value !== ticket) return;
			this.#sending = false;
			this.#refuse(error, wrong);
		}
	}

	#refuse(error: unknown, wrong: string) {
		const options = { locale: this.#context.locale() };
		const failure = readSecondStepFailure(error);
		if (failure.kind === 'expired') return this.#context.onExpired();
		if (failure.kind === 'locked') {
			this.code = '';
			this.recoveryCode = '';
			this.lockedMinutes = failure.minutes;
			return this.#context.onLocked();
		}
		if (failure.kind === 'wrong') {
			this.code = '';
			this.recoveryCode = '';
			this.error = wrong;
			return;
		}
		const messages = {
			'rate-limited': m.auth_second_step_errors_rate_limited({}, options),
			network: m.auth_second_step_errors_network({}, options),
			unknown: m.auth_second_step_errors_unknown({}, options)
		};
		this.error = messages[failure.kind];
	}
}
