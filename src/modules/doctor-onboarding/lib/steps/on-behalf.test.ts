import { describe, expect, it } from 'vitest';
import { doctorOnboardingProgressSample } from '$modules/doctor-onboarding/lib/onboarding.sample';
import {
	DOCTOR_ONBOARDING_STEPS,
	isDoctorOnboardingBeyondProgress,
	isDoctorOnboardingWalked,
	missingOfWalk,
	nextDoctorOnboardingStep,
	previousDoctorOnboardingStep,
	readDoctorOnboardingFill,
	resumeDoctorOnboardingStep,
	type DoctorOnboardingStep
} from '.';

/* Wave 7.2 · screen 150 (`api-contract.md` §Η.3): the same steps, walked by the team for the doctor. */

function walk(needsEmail: boolean) {
	const steps: DoctorOnboardingStep[] = ['overview'];
	while (steps.at(-1) !== 'done') {
		steps.push(nextDoctorOnboardingStep(steps.at(-1) ?? 'done', needsEmail, 'on-behalf'));
	}
	return steps;
}

describe('the team’s walk', () => {
	it('every step of the doctor’s but the code, the terms last', () => {
		const steps = walk(true);
		expect(steps).not.toContain('email-code');
		expect(steps.slice(-4)).toEqual(['stage-3', 'access', 'terms', 'done']);
		expect([...steps, 'email-code'].sort()).toEqual([...DOCTOR_ONBOARDING_STEPS].sort());
		expect(walk(false)).toEqual(steps.filter((step) => step !== 'email'));
		for (const [at, step] of steps.entries()) {
			if (at === 0 || step === 'done') continue;
			expect(previousDoctorOnboardingStep(step, true, 'on-behalf')).toBe(steps[at - 1]);
		}
	});

	it('the code has no page of its own for the team', () => {
		expect(isDoctorOnboardingWalked('email-code', 'on-behalf')).toBe(false);
		expect(isDoctorOnboardingWalked('email-code', 'own')).toBe(true);
		expect(isDoctorOnboardingWalked('specialty-list', 'on-behalf')).toBe(true);
	});

	it('the terms are never the team’s to give; an email it wrote is its part done', () => {
		const verified = doctorOnboardingProgressSample({
			missing: ['CONTACT_EMAIL', 'LIABILITY', 'TERMS', 'ACTIVATION_INTENT'],
			contactEmail: { notificationEmailMasked: 'd***r@example.test', verified: false }
		});
		expect(missingOfWalk(verified, 'on-behalf')).toEqual(['ACTIVATION_INTENT', 'LIABILITY']);
		expect(missingOfWalk(verified, 'own')).toBe(verified.missing);
		const none = {
			...verified,
			contactEmail: { notificationEmailMasked: null, verified: false }
		};
		expect(missingOfWalk(none, 'on-behalf')[0]).toBe('CONTACT_EMAIL');
	});

	it('goes on from what is missing, and with nothing missing ends on the terms', () => {
		const missing = (...sections: Parameters<typeof missingOfWalk>[0]['missing']) => ({
			missing: sections
		});
		expect(resumeDoctorOnboardingStep(missing('ACTIVATION_INTENT', 'LIABILITY'), 'on-behalf')).toBe(
			'access'
		);
		expect(resumeDoctorOnboardingStep(missing(), 'on-behalf')).toBe('terms');
		expect(resumeDoctorOnboardingStep(missing())).toBe('access');
		expect(
			isDoctorOnboardingBeyondProgress('terms', missing('ACTIVATION_INTENT'), 'on-behalf')
		).toBe(true);
		expect(isDoctorOnboardingBeyondProgress('access', missing('LIABILITY'), 'on-behalf')).toBe(
			false
		);
		expect(
			isDoctorOnboardingBeyondProgress('specialty', missing('CONTACT_EMAIL'), 'on-behalf')
		).toBe(true);
	});

	it('the bar counts the team’s own steps', () => {
		expect(readDoctorOnboardingFill('terms', false, 'on-behalf')).toEqual({ stage: 2, fill: 1 });
		expect(readDoctorOnboardingFill('access', false, 'on-behalf')?.fill).toBeCloseTo(2 / 3);
		expect(readDoctorOnboardingFill('access', false)).toEqual({ stage: 2, fill: 1 });
	});
});
