import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	StaffAccountFailure,
	StaffDeviceBrowser,
	StaffDeviceSystem,
	StaffSessionFacts
} from '$modules/backoffice/api/account';
import { staffWhen } from '$modules/backoffice/lib/format';

/** The bounds of a password of the team, the server's own. */
export const STAFF_PASSWORD_MIN_LENGTH = 12;
export const STAFF_PASSWORD_MAX_LENGTH = 128;

const SYSTEM_NAMES: Record<Exclude<StaffDeviceSystem, 'OTHER'>, string> = {
	IOS: 'iPhone',
	IPADOS: 'iPad',
	ANDROID: 'Android',
	MACOS: 'Mac',
	WINDOWS: 'Windows',
	LINUX: 'Linux'
};
const BROWSER_NAMES: Record<Exclude<StaffDeviceBrowser, 'OTHER'>, string> = {
	CHROME: 'Chrome',
	SAFARI: 'Safari',
	FIREFOX: 'Firefox',
	EDGE: 'Edge'
};

/** «Chrome σε Mac»; the half that is known when the other is not, «Άγνωστη συσκευή» when neither is. */
export function staffDeviceName(
	device: Pick<StaffSessionFacts, 'system' | 'browser'>,
	locale: SupportedLocale
): string {
	const system = device.system === 'OTHER' ? null : SYSTEM_NAMES[device.system];
	const browser =
		device.browser === null || device.browser === 'OTHER' ? null : BROWSER_NAMES[device.browser];
	if (system && browser) return m.backoffice_account_device({ browser, system }, { locale });
	return system ?? browser ?? m.backoffice_account_device_unknown({}, { locale });
}

/** A device as a line of the page: «Chrome σε Mac · τώρα», «Safari σε iPhone · χθες στις 21:40». */
export type StaffDeviceRow = { sessionId: string; current: boolean; name: string; line: string };

/** The devices as lines, in the order the server gave them; one with no last moment is told by its name alone. */
export function buildStaffDeviceRows(
	sessions: readonly StaffSessionFacts[],
	now: number,
	locale: SupportedLocale
): StaffDeviceRow[] {
	return sessions.map((session) => {
		const name = staffDeviceName(session, locale);
		const when = session.current
			? m.backoffice_team_when_now({}, { locale })
			: staffWhen(session.lastActiveAt, now, locale);
		return {
			sessionId: session.sessionId,
			current: session.current,
			name,
			line: when ? m.backoffice_account_device_line({ device: name, when }, { locale }) : name
		};
	});
}

/** «Σας μένουν 7 από τους 8»; `null` when the server did not tell how many. */
export function recoveryCodesLine(left: number | null, locale: SupportedLocale): string | null {
	if (left === null) return null;
	if (left === 0) return m.backoffice_account_codes_left_none({}, { locale });
	return left === 1
		? m.backoffice_account_codes_left_one({}, { locale })
		: m.backoffice_account_codes_left({ left }, { locale });
}

export type StaffPasswordProblems = { current?: string; next?: string };

/** The page's own checks of a password before any request: the current one is asked for, the new one has 12 or more. */
export function staffPasswordProblems(
	input: { current: string; next: string },
	locale: SupportedLocale
): StaffPasswordProblems {
	const problems: StaffPasswordProblems = {};
	if (!input.current) {
		problems.current = m.backoffice_account_password_current_required({}, { locale });
	}
	if (input.next.length < STAFF_PASSWORD_MIN_LENGTH) {
		problems.next = m.backoffice_account_password_too_short({}, { locale });
	} else if (input.next === input.current) {
		problems.next = m.backoffice_account_password_same({}, { locale });
	}
	return problems;
}

/** The digits of an authenticator's code, and the letters of one of need without its dash. */
export const STAFF_PHONE_CODE_LENGTH = 6;
const RECOVERY_CODE_LENGTH = 8;
/** The longest a code of need may be typed, with its dash and any spaces (the server's own bound). */
export const STAFF_RECOVERY_CODE_MAX_LENGTH = 20;

/** A code of need as the server keeps it (`4F7K-2QXM`), however it was typed; `null` for one that is not whole. */
export function readRecoveryCode(typed: string): string | null {
	const letters = typed.replace(/[^a-z0-9]/giu, '').toUpperCase();
	return letters.length === RECOVERY_CODE_LENGTH
		? `${letters.slice(0, 4)}-${letters.slice(4)}`
		: null;
}

/** «Πολλές λάθος προσπάθειες. Δοκιμάστε ξανά σε 12 λεπτά.»; the server's 15 when it did not say how long is left. */
function lockedWords(minutes: number | null, locale: SupportedLocale): string {
	if (minutes === null) return m.backoffice_account_locked_plain({}, { locale });
	return minutes === 1
		? m.backoffice_account_locked_one({}, { locale })
		: m.backoffice_account_locked({ minutes }, { locale });
}

/**
 * The page's own words for a refused write of screen 144; `means` tells which code was wrong. `null` for the session,
 * which the frame takes to the sign-in.
 */
export function staffAccountFailureWords(
	failure: StaffAccountFailure,
	input: { minutes: number | null; means?: 'phone' | 'recovery' },
	locale: SupportedLocale
): string | null {
	switch (failure) {
		case 'session':
			return null;
		case 'wrong-password':
			return m.backoffice_account_password_current_wrong({}, { locale });
		case 'wrong-code':
			return input.means === 'recovery'
				? m.auth_second_step_errors_wrong_recovery({}, { locale })
				: m.auth_second_step_errors_wrong_code({}, { locale });
		case 'locked':
			return lockedWords(input.minutes, locale);
		case 'stale-ticket':
			return m.auth_second_step_errors_expired({}, { locale });
		case 'forbidden':
			return m.backoffice_action_refused({}, { locale });
		case 'rate-limited':
			return m.backoffice_team_error_rate_limited({}, { locale });
		case 'invalid':
			return m.backoffice_team_error_invalid({}, { locale });
		default:
			return m.backoffice_team_error_unknown({}, { locale });
	}
}
