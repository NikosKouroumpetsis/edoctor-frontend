import { useQueryClient } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import {
	changeMyStaffPassword,
	readStaffAccountFailure,
	readStaffLockMinutes
} from '$modules/backoffice/api/account';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { staffAccountFailureWords, staffPasswordProblems } from '$modules/backoffice/lib/account';

/**
 * Screen 144 «Αλλαγή κωδικού». 🔴 U-168: the two passwords live in this page alone — never a cache, a storage, an address
 * or a log — and are gone once the change is kept. A wrong current password is said under its field and nobody is signed
 * out; the words stay on any refusal.
 */
export function useStaffPasswordChange(options: {
	locale: () => SupportedLocale;
	onChanged: () => void;
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	let current = $state('');
	let next = $state('');
	let errors = $state<{ current?: string; next?: string }>({});
	let failure = $state<string | null>(null);
	let saving = $state(false);

	function refused(error: unknown) {
		const reason = readStaffAccountFailure(error);
		const words = staffAccountFailureWords(
			reason,
			{ minutes: readStaffLockMinutes(error) },
			options.locale()
		);
		if (reason === 'wrong-password' && words) errors = { current: words };
		else if (reason === 'invalid') {
			errors = { next: m.backoffice_account_password_refused({}, { locale: options.locale() }) };
		} else failure = words;
	}

	return {
		get current() {
			return current;
		},
		set current(value: string) {
			current = value;
			if (errors.current) errors = { ...errors, current: undefined };
		},
		get next() {
			return next;
		},
		set next(value: string) {
			next = value;
			if (errors.next) errors = { ...errors, next: undefined };
		},
		get errors() {
			return errors;
		},
		get failure() {
			return failure;
		},
		get saving() {
			return saving;
		},
		async save() {
			if (saving) return;
			failure = null;
			errors = staffPasswordProblems({ current, next }, options.locale());
			if (errors.current || errors.next) return;
			saving = true;
			try {
				await changeMyStaffPassword({ currentPassword: current, newPassword: next });
				current = '';
				next = '';
				toasts?.show({
					message: m.backoffice_account_password_changed({}, { locale: options.locale() })
				});
				options.onChanged();
				void client.invalidateQueries({ queryKey: backofficeQueryKeys.sessions() });
			} catch (error) {
				refused(error);
			} finally {
				saving = false;
			}
		}
	};
}

export type StaffPasswordChange = ReturnType<typeof useStaffPasswordChange>;
