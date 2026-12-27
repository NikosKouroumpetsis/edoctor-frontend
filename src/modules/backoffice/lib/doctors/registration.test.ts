import { describe, expect, it } from 'vitest';
import { mapStaffDoctorCard } from '$modules/backoffice/api/doctors';
import {
	sampleBlocker,
	sampleDoctorCard,
	sampleReadiness
} from '$modules/backoffice/api/doctors/doctors.sample';
import { buildStaffDoctorMissing, staffApprovalLines, staffDoctorTags } from '.';

/* Wave 7.2 · screens 146, 150: the card of a doctor whose sign-up is not finished (`registrationMissing`, §Η.3). */

type Patch = Parameters<typeof sampleDoctorCard>[1];
function cardOf(registrationMissing: unknown, patch: Patch = {}) {
	const card = mapStaffDoctorCard(
		sampleDoctorCard(1, {
			approval: 'incomplete',
			completedAt: null,
			approvalInfo: null,
			readiness: sampleReadiness([sampleBlocker('ONBOARDING_INCOMPLETE', 'onboardingComplete')], {
				capabilities: { adminVerified: false }
			}),
			registrationMissing,
			...patch
		})
	);
	if (!card) throw new Error('No card');
	return card;
}
const tagOf = (card: ReturnType<typeof cardOf>) =>
	staffDoctorTags(card, 'el').find(({ id }) => id === 'approval')?.label;
const missingOf = (card: ReturnType<typeof cardOf>) =>
	buildStaffDoctorMissing(card, 'el').find(({ id }) => id === 'registration')?.lines;

const FILLED = 'Η εγγραφή είναι συμπληρωμένη.';

describe('a sign-up filled in by the team', () => {
	it.each([
		[['TERMS'], `${FILLED} Περιμένει τον γιατρό να αποδεχθεί τους όρους.`],
		[['CONTACT_EMAIL'], `${FILLED} Περιμένει τον γιατρό να επιβεβαιώσει το email του.`],
		[
			['CONTACT_EMAIL', 'TERMS'],
			`${FILLED} Περιμένει τον γιατρό να επιβεβαιώσει το email του και να αποδεχθεί τους όρους.`
		]
	])('🔴 %j waits for the doctor, and says for what', (sections, line) => {
		const card = cardOf(sections);
		expect(tagOf(card)).toBe('Περιμένει τον γιατρό');
		expect(staffApprovalLines(card, 'el')).toEqual([line]);
		expect(missingOf(card)).not.toContain('Δεν έχει φτάσει στο τέλος της εγγραφής.');
	});

	it('with nothing missing it waits for nobody: only its end is left', () => {
		const card = cardOf([]);
		expect(tagOf(card)).toBe('Ημιτελής εγγραφή');
		expect(staffApprovalLines(card, 'el')).toEqual([`${FILLED} Μένει μόνο η ολοκλήρωση.`]);
	});
});

describe('a sign-up left in the middle', () => {
	it('🔴 names each section in the team’s words, the doctor’s own part among them', () => {
		const card = cardOf(['CONTACT_EMAIL', 'PROFESSIONAL', 'OFFICE_PAYMENTS', 'TERMS']);
		expect(tagOf(card)).toBe('Ημιτελής εγγραφή');
		expect(missingOf(card)).toEqual([
			'Δεν έχει επιβεβαιώσει το email για ειδοποιήσεις.',
			'Δεν έχει διαλέξει ειδικότητα.',
			'Δεν έχει δηλώσει τρόπους πληρωμής για το ιατρείο.',
			'Δεν έχει αποδεχθεί τους όρους.'
		]);
		expect(missingOf(cardOf(['CONTACT_EMAIL'], { notificationEmail: null }))).toEqual([
			'Δεν έχει δώσει email για ειδοποιήσεις.'
		]);
	});

	it('every section has a sentence of its own, about the doctor', () => {
		const sections = [
			'BASIC_INFO',
			'CONTACT_EMAIL',
			'PROFESSIONAL',
			'OFFICE_ADDRESS',
			'OFFICE_PHONE',
			'OFFICE_PAYMENTS',
			'SERVICE_PRICING',
			'CALENDAR',
			'LIABILITY',
			'TERMS',
			'ACTIVATION_INTENT'
		];
		const lines = missingOf(cardOf(sections)) ?? [];
		expect(new Set(lines).size).toBe(sections.length);
		for (const line of lines) expect(line).toMatch(/^[^A-Z_]*(?:eDoctor|email)?[^A-Z_]*\.$/u);
	});

	it('🔴 (negative) a section of a newer server is named, and never taken for the doctor’s own part', () => {
		const card = cardOf(['TERMS', 'SOMETHING_NEW']);
		expect(tagOf(card)).toBe('Ημιτελής εγγραφή');
		expect(missingOf(card)).toContain('Λείπει κάτι ακόμη (κωδικός SOMETHING_NEW).');
	});

	it.each([[undefined], [null], ['TERMS'], [[7]]])(
		'🔴 a server that does not say (%j) leaves the card as it was',
		(value) => {
			const card = cardOf(value);
			expect(card.registrationMissing).toBeNull();
			expect(tagOf(card)).toBe('Ημιτελής εγγραφή');
			expect(staffApprovalLines(card, 'el')).toEqual([
				'Ξεκίνησε την εγγραφή 3/12/2026 και δεν την έχει τελειώσει.'
			]);
			expect(missingOf(card)).toEqual(['Δεν έχει φτάσει στο τέλος της εγγραφής.']);
		}
	);
});
