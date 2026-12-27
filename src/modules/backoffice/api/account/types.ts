import type { StaffRole } from '$shared/state/session';

/** The words a device is told in, the server's closed vocabularies; a word outside them is `OTHER`, never printed. */
export type StaffDeviceSystem =
	| 'IOS'
	| 'IPADOS'
	| 'ANDROID'
	| 'MACOS'
	| 'WINDOWS'
	| 'LINUX'
	| 'OTHER';
export type StaffDeviceBrowser = 'CHROME' | 'SAFARI' | 'FIREFOX' | 'EDGE' | 'OTHER';

/**
 * One device a member of the team is signed in from: its stable id, whether it is the one asking, when it was last
 * active (`null` when the server did not tell) and its two words. Never a User-Agent, an address or a token.
 */
export type StaffSessionFacts = {
	sessionId: string;
	current: boolean;
	lastActiveAt: number | null;
	system: StaffDeviceSystem;
	browser: StaffDeviceBrowser | null;
};

/**
 * Screen 144 · who I am (`GET /auth/staff/me`): the role, the name, the sign-in address as the SERVER hides it, since
 * when a phone is linked and how many recovery codes are unused (`null` for what the server did not tell).
 */
export type StaffAccountFacts = {
	tenantUserId: string;
	role: StaffRole | null;
	firstName: string | null;
	lastName: string | null;
	maskedEmail: string | null;
	secondStepSince: number | null;
	recoveryCodesLeft: number | null;
};

/** What a new phone scans: the secret in base32 for typing by hand, the address of the QR, and the single-use ticket. */
export type StaffPhoneSetup = { ticket: string; secret: string; otpauthUri: string };

/**
 * Why a write of screen 144 was refused: the session, a wrong current password, a wrong code (of the phone or of need),
 * the lock of 15 minutes after five wrong ones, a ticket that expired, a value the server would not take, the rate.
 */
export type StaffAccountFailure =
	| 'session'
	| 'wrong-password'
	| 'wrong-code'
	| 'locked'
	| 'stale-ticket'
	| 'invalid'
	| 'rate-limited'
	| 'gone'
	| 'forbidden'
	| 'unknown';
