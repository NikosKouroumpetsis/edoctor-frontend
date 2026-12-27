import { redirect, type ServerLoadEvent } from '@sveltejs/kit';
import type { DoctorProfile } from '$modules/doctor/api/profile';
import { doctorAddressOfNow } from '$modules/doctor/lib/detail';

/**
 * Owner, 27/12/2026: an old link of a doctor goes on to the same page at the address of now (308). `no-cache`, so a doctor
 * who takes the old name back is never sent round in circles by a browser that remembers.
 */
export function toCurrentAddress(
	{ url, setHeaders }: Pick<ServerLoadEvent, 'url' | 'setHeaders'>,
	asked: string,
	profile: Pick<DoctorProfile, 'doctorSlug'>
): void {
	const now = doctorAddressOfNow(url, asked, profile.doctorSlug);
	if (now === null) return;
	setHeaders({ 'cache-control': 'no-cache' });
	redirect(308, now);
}
