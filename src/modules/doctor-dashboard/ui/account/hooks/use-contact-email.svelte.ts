import { createMutation, useQueryClient } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getOnBehalfOptional } from '$shared/state/on-behalf';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	cancelDoctorContactEmail,
	readDoctorAccountFailure,
	sendDoctorContactEmailCode,
	verifyDoctorContactEmail,
	writeDoctorContactEmail,
	type DoctorAccountFacts
} from '$modules/doctor-dashboard/api/account';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { DOCTOR_CONTACT_EMAIL_RESEND_SECONDS } from '$modules/doctor-dashboard/config';
import { doctorAccountFailureText } from '$modules/doctor-dashboard/lib/account';

/** One press of the page: a code to a new address (for the team the address alone), a code again, the code, or «Άκυρο». */
type DoctorContactEmailWrite =
	| { kind: 'send'; address: string }
	| { kind: 'write'; address: string }
	| { kind: 'resend' }
	| { kind: 'verify'; code: string }
	| { kind: 'cancel' };

/**
 * Wave 5.3 · screen 94 «Email επικοινωνίας» (U-240.1, D-W53-108.5; `w53-b9` §Β.5 / §Β.11): its two steps and their writes.
 * - The step: the code's when the account has an address that waits (`contactEmail.pending`) — so a return to the page
 *   opens it at once — or once a code has left from here; else the new address's.
 * - «Αποστολή κωδικού» (`{ notificationEmail }`), «Αποστολή ξανά» (`{}`, no sooner than the server's 30″), «Επιβεβαίωση»
 *   (`{ code }` alone, D-W53-107.12), «Άκυρο» of the code's step (`DELETE …/pending`). After each the account is read
 *   again; the confirmation says «Το email άλλαξε.» and leads to the hub, «Άκυρο» leads there too.
 * - A refusal says why in the sign-up's own words; a `401` that is no code's ends the session.
 * - Wave 7.2, screen 151: the eDoctor team only writes the address; its code is the doctor's, so there is no second step.
 */
export function useDoctorContactEmail(options: {
	locale: () => SupportedLocale;
	account: () => DoctorAccountFacts | undefined;
	onDone: (replace: boolean) => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const messages = () => ({ locale: options.locale() });
	const behalf = getOnBehalfOptional();

	let sent = $state(false);
	let failure = $state<string | null>(null);
	let resendAt = $state<number | null>(null);
	const step = $derived<'address' | 'code'>(
		!behalf && (options.account()?.contactEmail.pending || sent) ? 'code' : 'address'
	);

	async function perform(write: DoctorContactEmailWrite): Promise<void> {
		switch (write.kind) {
			case 'send':
				await sendDoctorContactEmailCode(options.locale(), write.address);
				return;
			case 'write':
				await writeDoctorContactEmail(write.address);
				return;
			case 'resend':
				await sendDoctorContactEmailCode(options.locale());
				return;
			case 'verify':
				await verifyDoctorContactEmail(write.code);
				return;
			case 'cancel':
				await cancelDoctorContactEmail();
		}
	}

	const writer = createMutation<void, unknown, DoctorContactEmailWrite>(() => ({
		networkMode: 'always' as const,
		mutationFn: (write) => perform(write)
	}));

	/** The account read again (the masks, the address that waits) — and «who am I as a doctor» is not touched. */
	async function readAgain() {
		await client.invalidateQueries({ queryKey: doctorDashboardQueryKeys.account() });
	}

	/** ONE press, ONE run; `true` when the server kept it. */
	async function run(write: DoctorContactEmailWrite): Promise<boolean> {
		if (writer.isPending) return false;
		failure = null;
		try {
			await writer.mutateAsync(write);
			return true;
		} catch (error) {
			const reason = readDoctorAccountFailure(error, 'email');
			if (reason === 'session') {
				session?.expire({});
				return false;
			}
			failure = doctorAccountFailureText(reason, options.locale(), 'email');
			if (write.kind !== 'send' && write.kind !== 'write') void readAgain();
			return false;
		}
	}

	return {
		get step() {
			return step;
		},
		get busy() {
			return writer.isPending;
		},
		get failure() {
			return failure;
		},
		clearFailure() {
			failure = null;
		},
		/** «Αποστολή κωδικού»: the code leaves for the new address; the page moves to the code's step. */
		async send(address: string) {
			if (behalf) {
				if (!(await run({ kind: 'write', address: address.trim() }))) return;
				await readAgain();
				toasts?.show({ message: m.backoffice_setup_email_saved({}, messages()) });
				options.onDone(true);
				return;
			}
			if (!(await run({ kind: 'send', address: address.trim() }))) return;
			resendAt = Date.now() + DOCTOR_CONTACT_EMAIL_RESEND_SECONDS * 1000;
			// The code's step opens on the server's masks, once the account is read again (never the address typed).
			await readAgain();
			sent = true;
		},
		/** «Αποστολή ξανά»: not before the server's 30″; a new code, «Στείλαμε νέο κωδικό.». */
		async resend() {
			const left = resendAt === null ? 0 : Math.ceil((resendAt - Date.now()) / 1000);
			if (left > 0) {
				failure = m.auth_otp_resend_wait({ seconds: left }, messages());
				return;
			}
			if (!(await run({ kind: 'resend' }))) return;
			resendAt = Date.now() + DOCTOR_CONTACT_EMAIL_RESEND_SECONDS * 1000;
			toasts?.show({ message: m.doctor_account_code_resent({}, messages()) });
			await readAgain();
		},
		/** «Επιβεβαίωση»: the code alone; done ⇒ «Το email άλλαξε.» and the hub. */
		async verify(code: string) {
			if (!(await run({ kind: 'verify', code }))) return;
			await readAgain();
			toasts?.show({ message: m.doctor_account_email_changed({}, messages()) });
			options.onDone(true);
		},
		/** «Άκυρο» of the code's step: the address that waits goes (nothing waits ⇒ the same answer), then the hub. */
		async cancel() {
			if (!options.account()?.contactEmail.pending && !sent) {
				options.onDone(false);
				return;
			}
			if (!(await run({ kind: 'cancel' }))) return;
			await readAgain();
			options.onDone(true);
		}
	};
}

export type DoctorContactEmail = ReturnType<typeof useDoctorContactEmail>;
