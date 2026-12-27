import { describe, expect, it } from 'vitest';
import * as paths from '.';

/* Wave 7.2 · screen 151 (`api-contract.md` §Η.4): where a doctor's own pages stand for the team. */

const ID = '0193d000-0000-7000-8000-0000000000d1';
const OTHER = '0193d000-0000-7000-8000-0000000000d2';
const to = {
	base: `/backoffice/doctors/${ID}/setup`,
	home: `/backoffice/doctors/${ID}`
};
const mapped = (path: string) => paths.doctorSetupPath(path, to);

/** Every address the two pages write, by the builders they use. */
const PAGES = [
	paths.doctorProfilePath,
	paths.doctorProfilePhotosPath,
	paths.doctorProfilePhotoCropPath(OTHER),
	paths.doctorProfileAboutPath,
	paths.doctorProfileSpecialtyPath,
	paths.doctorProfileSpecializationsPath,
	paths.doctorProfileCvPath,
	paths.doctorProfileCvItemPath('STUDY', OTHER),
	paths.doctorProfileCvItemPath('STUDY', null),
	paths.doctorProfileLanguagesPath,
	paths.doctorProfileSpokenLanguagesPath,
	paths.doctorProfileNetworksPath,
	paths.doctorProfileServicesPath,
	paths.doctorProfileServicePath(OTHER),
	paths.doctorProfileNewServicePath,
	paths.doctorProfileNewServiceItemPath(OTHER),
	paths.doctorPracticeSettingsPath,
	paths.doctorOfficesPath,
	paths.doctorNewOfficeStepPath('find'),
	paths.doctorNewOfficeStepPath('pin'),
	paths.doctorOfficePath(OTHER),
	paths.doctorOfficePagePath(OTHER, { view: 'reach' }),
	paths.doctorInsurersPath,
	paths.doctorHoursPath,
	paths.doctorHoursOfficePath(OTHER),
	paths.doctorBookingPath,
	paths.doctorBookingRulePath('mode'),
	paths.doctorAccountPath,
	paths.doctorAccountPagePath('email'),
	paths.doctorAccountPagePath('insurance')
];

describe('the setup’s addresses', () => {
	it.each(PAGES)(
		'%s is the same page under the doctor’s card, and the route reads it back',
		(path) => {
			const address = mapped(path);
			expect(address).toBe(`${to.base}/${path.slice('/doctor/'.length)}`);
			const read = paths.readDoctorSetupAddress(address.slice(to.base.length + 1));
			const rest = path.replace(/^\/doctor\/(?:profile|practice-settings)\/?/u, '');
			expect(read?.address).toEqual(
				path.startsWith(paths.doctorProfilePath)
					? paths.readDoctorProfileAddress(rest)
					: paths.readDoctorPracticeSettingsAddress(rest)
			);
		}
	);

	it('🔴 what only the doctor has leads to the card, never to `/doctor`', () => {
		for (const path of [
			'/doctor',
			paths.doctorMenuPath,
			paths.doctorProfilePreviewPath,
			paths.doctorAppointmentsPath,
			paths.doctorAppointmentPath(OTHER),
			paths.doctorCalendarPath,
			paths.doctorCalendarSyncPath,
			paths.doctorNotificationSettingsPath,
			paths.doctorSmsHistoryPath,
			paths.doctorAccountPagePath('licences'),
			paths.doctorTillSettingsPath,
			`${paths.doctorProfilePath}/unknown`
		]) {
			expect(mapped(path), path).toBe(to.home);
		}
	});

	it.each([
		['name', 'about'],
		['description', 'about'],
		['profession', 'specialty'],
		['licence', 'specialty']
	] as const)('🔴 the correction «%s» is a page of the team alone, under «%s»', (kind, section) => {
		const path = paths.doctorProfileCorrectionPath(kind);
		expect(mapped(path)).toBe(`${to.base}/profile/${section}/${kind}`);
		expect(paths.readDoctorSetupAddress(`profile/${section}/${kind}`)).toMatchObject({
			area: 'profile',
			address: { section },
			correction: kind
		});
		expect(paths.readDoctorProfileAddress(`${section}/${kind}`)).toBeUndefined();
		expect(paths.readDoctorSetupAddress(`profile/${section}/${kind}/more`)).toBeNull();
	});

	it('a search stays with its page; an address outside the doctor’s pages stays as it is', () => {
		expect(mapped(`${paths.doctorHoursPath}?from=booking`)).toBe(
			`${to.base}/practice-settings/hours?from=booking`
		);
		expect(mapped('/help#help-contact')).toBe('/help#help-contact');
		expect(mapped('/doctors/nikos-alexiou')).toBe('/doctors/nikos-alexiou');
	});

	it('the bare address is the profile; what is not the team’s is no page', () => {
		expect(paths.readDoctorSetupAddress('')).toEqual({
			area: 'profile',
			address: { section: null }
		});
		for (const rest of [
			'profile/preview',
			'practice-settings/calendar-sync',
			'practice-settings/calendar-sync/google/read',
			'practice-settings/notifications',
			'practice-settings/notifications/history',
			'practice-settings/account/licences',
			'till-settings',
			'appointments',
			'profile/photos/1/crop'
		]) {
			expect(paths.readDoctorSetupAddress(rest), rest).toBeNull();
		}
	});
});
