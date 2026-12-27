import { describe, expect, it } from 'vitest';
import { doctorOnboardingProgressSample } from '$modules/doctor-onboarding/lib/onboarding.sample';
import {
	isDoctorOnboardingBeyondProgress,
	isLeftToTheDoctor,
	missingOfWalk,
	nextDoctorOnboardingStep,
	readDoctorOnboardingFill,
	resumeDoctorOnboardingStep
} from '.';

/* Wave 7.2 · screen 150 (`api-contract.md` §Η.3): the doctor of a sign-up the eDoctor team filled in. */

const intent = { wantsMarketplace: true, wantsAppointments: false, wantsPayments: false };
type Patch = Parameters<typeof doctorOnboardingProgressSample>[0];
const left = (patch: Patch) =>
	isLeftToTheDoctor(doctorOnboardingProgressSample({ activationIntent: intent, ...patch }));

describe('a sign-up left to the doctor', () => {
	it('🔴 is one with what to turn on answered and only the terms, the email’s code or both missing', () => {
		expect(left({ missing: ['TERMS'] })).toBe(true);
		expect(left({ missing: ['CONTACT_EMAIL'] })).toBe(true);
		expect(left({ missing: ['CONTACT_EMAIL', 'TERMS'] })).toBe(true);
	});

	it('🔴 (negative) the doctor’s own sign-up is none: nothing answered of 42, another section, nothing missing, finished', () => {
		expect(left({ missing: ['TERMS'], activationIntent: null })).toBe(false);
		expect(left({ missing: ['LIABILITY', 'TERMS'] })).toBe(false);
		expect(left({ missing: [] })).toBe(false);
		expect(left({ missing: ['TERMS'], state: 'COMPLETED' })).toBe(false);
	});
});

describe('its walk', () => {
	it('🔴 ends on the terms, and after the email’s code goes straight to them', () => {
		expect(nextDoctorOnboardingStep('terms', false, 'ready')).toBe('done');
		expect(nextDoctorOnboardingStep('email-code', true, 'ready')).toBe('terms');
		expect(resumeDoctorOnboardingStep({ missing: [] }, 'ready')).toBe('terms');
		expect(resumeDoctorOnboardingStep({ missing: ['TERMS'] }, 'ready')).toBe('terms');
		expect(readDoctorOnboardingFill('terms', false, 'ready')).toEqual({ stage: 2, fill: 1 });
		expect(
			missingOfWalk(
				doctorOnboardingProgressSample({ missing: ['CONTACT_EMAIL', 'TERMS'] }),
				'ready'
			)
		).toEqual(['CONTACT_EMAIL', 'TERMS']);
	});

	it('«Πρόσβαση» is no step of it, even with nothing missing; the pages before the terms are', () => {
		expect(isDoctorOnboardingBeyondProgress('access', { missing: [] }, 'ready')).toBe(true);
		expect(isDoctorOnboardingBeyondProgress('access', { missing: [] })).toBe(false);
		expect(isDoctorOnboardingBeyondProgress('basic', { missing: ['TERMS'] }, 'ready')).toBe(false);
		expect(isDoctorOnboardingBeyondProgress('terms', { missing: ['CONTACT_EMAIL'] }, 'ready')).toBe(
			true
		);
	});
});
