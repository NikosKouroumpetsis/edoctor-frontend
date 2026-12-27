import { deLocalizeHref } from '$paraglide/runtime';
import { staffHomePath, staffPasswordMinimumLength } from '$modules/auth/config/staff';
import { readSafeNext } from '$modules/auth/lib/return-path';

const TOKEN = /^[A-Za-z0-9_-]{16}$/u;

/** Whether an address of this site is the backoffice or a page under it, in either language. */
export function isStaffPath(href: string): boolean {
	const path = deLocalizeHref(href).split(/[?#]/u)[0];
	return path === staffHomePath || path.startsWith(`${staffHomePath}/`);
}

/** Screen 140: a member's way on after the sign-in — a checked `next` inside the backoffice, else its home (`null`). */
export function readStaffNext(next: string | null | undefined): string | null {
	const safe = readSafeNext(next);
	return safe && isStaffPath(safe) ? safe : null;
}

/** 🔴 U-65.6: the token of an invitation from the address's fragment, only in the shape the server writes. */
export function readStaffInvitationToken(hash: string): string | null {
	const token = hash.startsWith('#') ? hash.slice(1) : hash;
	return TOKEN.test(token) ? token : null;
}

/** The team's one rule for a new password (the server's): its length. */
export const isStaffPasswordTooShort = (password: string): boolean =>
	password.length < staffPasswordMinimumLength;
