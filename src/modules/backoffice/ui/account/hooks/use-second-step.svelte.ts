import { onDestroy } from 'svelte';
import { useQueryClient } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	confirmMyPhoneReplacement,
	readStaffAccountFailure,
	readStaffLockMinutes,
	renewMyRecoveryCodes,
	startMyPhoneReplacement
} from '$modules/backoffice/api/account';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import {
	readRecoveryCode,
	STAFF_PHONE_CODE_LENGTH,
	staffAccountFailureWords
} from '$modules/backoffice/lib/account';
import type { StaffPhoneToScan, StaffProofMeans } from '../types';

/**
 * Screen 144 · «Νέο κινητό» and «Νέοι κωδικοί»: prove it is me (six digits of the phone I have, or a code of need), scan
 * with the new phone and write what it shows, keep the eight codes. 🔴 The key, its ticket, the codes and what is typed
 * live in this page's memory alone — never a query's cache, a mutation's, a storage or an address — and go with it.
 * ONE press, ONE request; a ticket that expired starts over, saying so.
 */
export function useStaffSecondStep(options: {
	locale: () => SupportedLocale;
	purpose: 'phone' | 'recovery-codes';
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	const words = () => ({ locale: options.locale() });

	let means = $state<StaffProofMeans>('phone');
	let typed = $state('');
	let error = $state<string | null>(null);
	let busy = $state(false);
	let toScan = $state.raw<StaffPhoneToScan | null>(null);
	let codes = $state.raw<readonly string[]>([]);
	const step = $derived<'prove' | 'scan' | 'codes'>(
		codes.length > 0 ? 'codes' : toScan ? 'scan' : 'prove'
	);
	const whole = $derived(
		step === 'prove' && means === 'recovery'
			? typed.trim() !== ''
			: typed.length === STAFF_PHONE_CODE_LENGTH
	);

	function forget() {
		typed = '';
		toScan = null;
		codes = [];
	}
	onDestroy(forget);

	/** ONE press, ONE request; a refusal is said under what was typed, which is written again. */
	async function run(write: () => Promise<void>) {
		if (busy) return;
		busy = true;
		error = null;
		try {
			await write();
			typed = '';
		} catch (thrown) {
			const reason = readStaffAccountFailure(thrown);
			error = staffAccountFailureWords(
				reason,
				{ minutes: readStaffLockMinutes(thrown), means: step === 'prove' ? means : 'phone' },
				options.locale()
			);
			if (reason === 'wrong-code' && !(step === 'prove' && means === 'recovery')) typed = '';
			if (reason === 'stale-ticket') forget();
		} finally {
			busy = false;
		}
	}

	/** What changed on the server: the codes left, since when a phone is linked, the devices. */
	function reread() {
		void client.invalidateQueries({ queryKey: backofficeQueryKeys.staffMe() });
		void client.invalidateQueries({ queryKey: backofficeQueryKeys.sessions() });
	}

	async function prove() {
		const code = means === 'phone' ? typed : readRecoveryCode(typed);
		if (code === null) {
			error = m.auth_second_step_errors_recovery_shape({}, words());
			return;
		}
		await run(async () => {
			if (options.purpose === 'phone') toScan = await startMyPhoneReplacement(code);
			else {
				codes = await renewMyRecoveryCodes(code);
				reread();
			}
		});
	}

	async function link() {
		const { ticket } = toScan ?? {};
		if (!ticket) return;
		await run(async () => {
			codes = await confirmMyPhoneReplacement(ticket, typed);
			toScan = null;
			toasts?.show({ message: m.backoffice_account_phone_linked({}, words()) });
			reread();
		});
	}

	return {
		get step() {
			return step;
		},
		get means() {
			return means;
		},
		get typed() {
			return typed;
		},
		get error() {
			return error;
		},
		get busy() {
			return busy;
		},
		/** Enough is typed for a press to mean something. */
		get whole() {
			return whole;
		},
		get toScan() {
			return toScan;
		},
		get codes() {
			return codes;
		},
		type(next: string) {
			typed = next;
			if (next) error = null;
		},
		/** «Δεν έχω το κινητό μου» and back: another way to prove it is me, with an empty field. */
		use(next: StaffProofMeans) {
			if (busy) return;
			means = next;
			typed = '';
			error = null;
		},
		submit() {
			if (!whole) return;
			void (step === 'scan' ? link() : prove());
		}
	};
}

export type StaffSecondStep = ReturnType<typeof useStaffSecondStep>;
