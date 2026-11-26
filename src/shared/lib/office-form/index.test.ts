import { describe, expect, it } from 'vitest';
import {
	NO_OFFICE_AMENITIES,
	OFFICE_FLOOR,
	OFFICE_GETTING_THERE_MAX_LENGTH,
	OFFICE_PARKING_KINDS,
	OFFICE_PAYMENT_OPTIONS,
	OFFICE_PHONE_MAX_LENGTH,
	isValidOfficePhone,
	keepGettingThere,
	officeAmenitiesAfterChoice,
	officeAmenityChoicesOf,
	officeAmenityWords,
	officeDetailsWords,
	officeFloorOf,
	officePaymentOptionsOf,
	officePaymentWords,
	toggleOfficeParkingKind,
	withOfficeAmenityParents
} from '.';

describe('the rules of an office’s facts (D-W53-39: one for the sign-up and «Το ιατρείο»)', () => {
	it('the server’s bounds: a phone as typed 16, the directions 1000, the floor −1 … 20 from the ground floor; the kinds and the five ways in the server’s order', () => {
		expect(OFFICE_PHONE_MAX_LENGTH).toBe(16);
		expect(OFFICE_GETTING_THERE_MAX_LENGTH).toBe(1000);
		expect(OFFICE_FLOOR).toEqual({ min: -1, max: 20, start: 0 });
		expect(OFFICE_PARKING_KINDS).toEqual(['PRIVATE', 'PUBLIC_NEARBY', 'STREET']);
		expect(OFFICE_PAYMENT_OPTIONS).toEqual([
			'CASH',
			'CARD',
			'IRIS',
			'STUDENT_CARD',
			'UNEMPLOYMENT_CARD'
		]);
	});

	it('U-65.6 (negative): a phone of 10 to 16 digits and spaces with an optional «+» — letters, markup, too short or too long are not; the directions cut at 1000', () => {
		for (const ok of ['210 692 4410', '+30 210 692 4410', '6912345678']) {
			expect(isValidOfficePhone(ok), ok).toBe(true);
		}
		for (const no of ['', '210abc4410', '<b>2106924410</b>', '12345', '+30 210 692 4410 99']) {
			expect(isValidOfficePhone(no), no).toBe(false);
		}
		expect(keepGettingThere('α'.repeat(1001))).toHaveLength(1000);
		expect(keepGettingThere('<script>x</script>')).toBe('<script>x</script>');
	});

	it('🔴 D-W3-26: the server’s floor, or the ground floor for none or one outside the schema', () => {
		expect(officeFloorOf(3)).toBe(3);
		expect(officeFloorOf(-1)).toBe(-1);
		for (const floor of [null, undefined, 21, -2, 2.5]) expect(officeFloorOf(floor)).toBe(0);
	});

	it('Ε6: a detail never without its parent; the elevator never on the ground floor; a parent let go takes its details', () => {
		const all = {
			...NO_OFFICE_AMENITIES,
			parkingKinds: ['STREET' as const],
			accessibleToilet: true,
			accessibleParking: true,
			elevator: true
		};
		expect(withOfficeAmenityParents(all, 0)).toEqual(NO_OFFICE_AMENITIES);
		const chosen = officeAmenitiesAfterChoice(
			{ ...all, parking: true, disabilityAccess: true },
			['parking', 'elevator'],
			2
		);
		expect(chosen).toMatchObject({
			parking: true,
			parkingKinds: ['STREET'],
			disabilityAccess: false,
			accessibleToilet: false,
			accessibleParking: false,
			elevator: true
		});
		expect(officeAmenityChoicesOf({ ...chosen, nearPublicTransport: true }, 2)).toEqual([
			'parking',
			'elevator',
			'nearPublicTransport'
		]);
		expect(officeAmenityChoicesOf(chosen, 0)).toEqual(['parking']);
		expect(toggleOfficeParkingKind(['STREET'], 'PRIVATE')).toEqual(['PRIVATE', 'STREET']);
		expect(toggleOfficeParkingKind(['PRIVATE', 'STREET'], 'PRIVATE')).toEqual(['STREET']);
	});

	it('🔴 U-111.2 (negative): only the five offered, in their order, each once — an online way or a word is never kept', () => {
		expect(officePaymentOptionsOf(['IRIS', 'ONLINE_CARD', 'CASH', 'CASH', 'x'])).toEqual([
			'CASH',
			'IRIS'
		]);
	});

	it('🔴 U-140: the registration’s words — the elevator’s line says the floor; each floor in the profile’s words; the count', () => {
		expect(officeAmenityWords('el', 2)).toMatchObject({
			parking: 'Parking',
			access: 'Πρόσβαση ΑμεΑ',
			elevator: 'Ανελκυστήρας',
			elevatorHint: 'Το ιατρείο είναι στον 2ο όροφο.',
			transit: 'Κοντά σε μέσα μεταφοράς',
			parkingKind: {
				PRIVATE: 'Ιδιωτικό parking',
				PUBLIC_NEARBY: 'Δημόσιο parking κοντά',
				STREET: 'Στάθμευση στον δρόμο'
			}
		});
		expect(officeAmenityWords('el', -1).elevatorHint).toBe('Το ιατρείο είναι στο υπόγειο.');
		expect(officePaymentWords('el').options.CASH).toEqual({
			title: 'Μετρητά',
			description: 'Την ημέρα της επίσκεψης.'
		});
		expect(officePaymentWords('el').options.STUDENT_CARD).toEqual({ title: 'Φοιτητική κάρτα' });
		const details = officeDetailsWords('el');
		expect(details.phone).toBe('Τηλέφωνο ιατρείου');
		expect([-1, 0, 3].map(details.floorValue)).toEqual(['Υπόγειο', 'Ισόγειο', '3ος']);
		expect(details.directions).toBe('Οδηγίες για να σας βρουν (προαιρετικό)');
		expect(details.directionsCount(49)).toBe('49/1000');
		expect(officeAmenityWords('en', 0).parking).toBeTruthy();
	});
});
