import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
import { phoneNumberOf, phoneNumberShown } from '$modules/auth/lib/identifier';
import { doctorQueryKeys } from '$modules/doctor/api/profile';
import { useDoctorPracticeSettingsScreen } from './use-screen.svelte';

const client = new QueryClient();
vi.mock('@tanstack/svelte-query', async (actual) => ({
	...(await actual<typeof import('@tanstack/svelte-query')>()),
	useQueryClient: () => client
}));

/**
 * 🔴 D-W53-39 / 40 (card w53-w2): what only the screen of «Ρυθμίσεις ιατρείου» may compose from two modules — the
 * sign-in's rule for an office's phone (the sign-up's own), and a write of an office making the public page's reads old
 * in the same tab (`study/w53-web.md` §0 risk 4).
 */
describe('the screen of «Ρυθμίσεις ιατρείου» (wave 5.3 · screen 87)', () => {
	it('🔴 W8-Σ1 · D-W53-39: the phone’s rule is the sign-in’s — a national number takes +30, a kept one shows as the field shows it', () => {
		const screen = useDoctorPracticeSettingsScreen(() => ({ address: { section: null } }));
		expect(screen.phone.compose).toBe(phoneNumberOf);
		expect(screen.phone.show).toBe(phoneNumberShown);
		expect(screen.phone.compose('210 692 4410')).toBe('+302106924410');
	});

	it('🔴 D-W53-40 (risk 4): a write of an office makes every read of the public page old — the `doctor` module’s root', () => {
		const invalidate = vi.spyOn(client, 'invalidateQueries');
		const screen = useDoctorPracticeSettingsScreen(() => ({ address: { section: null } }));
		screen.onOfficeWrite();
		expect(invalidate).toHaveBeenCalledWith({ queryKey: doctorQueryKeys.all });
		expect(doctorQueryKeys.all).toEqual(['doctor']);
	});

	it('🔴 D-W53-92 (screen 91): «Κινητό» is the account’s own mobile flow — «Προσωπικά στοιχεία» with the way back to screen 91; 🔴 D-W53-90 the hours opened from it say so', () => {
		const screen = useDoctorPracticeSettingsScreen(() => ({
			address: { section: 'booking', rule: null }
		}));
		expect(screen.accountPhone).toBe('/profile/account-settings/personal?back=doctor-booking');
		expect(screen.fromBooking).toBe(false);
		const hours = useDoctorPracticeSettingsScreen(() => ({
			address: { section: 'hours', officeId: null, page: null },
			fromBooking: true
		}));
		expect(hours.fromBooking).toBe(true);
	});

	it('🔴 D-W53-100.3 (screen 92): the return from a provider’s consent page reaches the hub as the route read it; none — `null`', () => {
		const back = useDoctorPracticeSettingsScreen(() => ({
			address: { section: 'calendar-sync', choice: null },
			calendarSyncReturn: { outcome: { code: 'CONNECTED', provider: 'google' } }
		}));
		expect(back.calendarSyncReturn).toEqual({ outcome: { code: 'CONNECTED', provider: 'google' } });
		const none = useDoctorPracticeSettingsScreen(() => ({
			address: { section: 'calendar-sync', choice: null }
		}));
		expect(none.calendarSyncReturn).toBeNull();
	});
});
