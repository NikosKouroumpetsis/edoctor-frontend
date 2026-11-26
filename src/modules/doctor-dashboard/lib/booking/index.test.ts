import { describe, expect, it } from 'vitest';
import type {
	DoctorBookingRulesFacts,
	DoctorOfficeRulesFacts
} from '$modules/doctor-dashboard/api/booking';
import { mapDoctorOfficeCards } from '$modules/doctor-dashboard/api/offices';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import {
	buildDoctorBookingOffices,
	buildDoctorBookingSave,
	DOCTOR_BOOKING_SAME,
	doctorBookingChoices,
	doctorBookingFailureText,
	doctorBookingHasOffices,
	doctorBookingMissing,
	doctorBookingOfficeLine,
	doctorBookingOnline,
	doctorBookingRuleNote,
	doctorBookingValueText,
	readDoctorBookingKey
} from '.';

const RULES: DoctorBookingRulesFacts = {
	online: true,
	mode: 'MANUAL',
	cancellationHours: 8,
	noticeHours: 2,
	horizonDays: 60
};
const SCHEDULE_A = '0193d000-0000-7000-8000-0000000000b1';
const SCHEDULE_B = '0193d000-0000-7000-8000-0000000000b2';
const office = (
	scheduleId: string,
	officeId: string,
	rules: Partial<DoctorOfficeRulesFacts> = {}
): DoctorOfficeRulesFacts => ({
	scheduleId,
	officeId,
	mode: null,
	cancellationHours: null,
	noticeHours: null,
	...rules
});
const cards = () => mapDoctorOfficeCards(sampleOffices() as never);
const both = (b: Partial<DoctorOfficeRulesFacts> = { mode: 'AUTO' }) =>
	buildDoctorBookingOffices(
		[office(SCHEDULE_A, SAMPLE_OFFICE_A), office(SCHEDULE_B, SAMPLE_OFFICE_B, b)],
		cards()
	);

describe('«Ρυθμίσεις κρατήσεων» (wave 5.3 · screen 91), what the page says and writes', () => {
	it('🔴 U-237.1 (`sw.js` `BK_OPT`): each value in words — the mode, the cancellation, the notice, the horizon, one hour and many', () => {
		expect(doctorBookingValueText('mode', 'AUTO', 'el')).toBe('Άμεσα');
		expect(doctorBookingValueText('mode', 'MANUAL', 'el')).toBe('Με έγκριση');
		expect(doctorBookingValueText('cancellation', 1, 'el')).toBe('Έως 1 ώρα πριν');
		expect(doctorBookingValueText('cancellation', 8, 'el')).toBe('Έως 8 ώρες πριν');
		expect(doctorBookingValueText('notice', 0, 'el')).toBe('Μέχρι την ώρα του ραντεβού');
		expect(doctorBookingValueText('notice', 1, 'el')).toBe('Τουλάχιστον 1 ώρα πριν');
		expect(doctorBookingValueText('notice', 2, 'el')).toBe('Τουλάχιστον 2 ώρες πριν');
		expect(doctorBookingValueText('horizon', 60, 'el')).toBe('Έως 60 ημέρες μπροστά');
		expect(doctorBookingValueText('cancellation', 8, 'en')).toBe('Up to 8 hours before');
	});

	it('🔴 U-237.1: the choices of each rule are the page’s lists, in order — 1–48, 0–72, 7–180 — and the mode’s two with their line', () => {
		const words = (rule: Parameters<typeof doctorBookingChoices>[0]) =>
			doctorBookingChoices(rule, 'el').map((choice) => choice.value);
		expect(words('cancellation')).toEqual(['1', '2', '4', '8', '12', '24', '48']);
		expect(words('notice')).toEqual(['0', '1', '2', '4', '12', '24', '48', '72']);
		expect(words('horizon')).toEqual(['7', '14', '30', '60', '90', '180']);
		expect(doctorBookingChoices('mode', 'el')).toEqual([
			{
				value: 'AUTO',
				label: 'Άμεσα',
				detail: 'Ο ασθενής κλείνει και το ραντεβού επιβεβαιώνεται αμέσως.'
			},
			{
				value: 'MANUAL',
				label: 'Με έγκριση',
				detail: 'Ο ασθενής στέλνει αίτημα, και εσείς το επιβεβαιώνετε ή το απορρίπτετε.'
			}
		]);
	});

	it('🔴 D-W53-88.2: a value of the server outside the list is its own row in its place by size, with the same words — never twice, never `null`', () => {
		const choices = doctorBookingChoices('cancellation', 'el', [3, 8, null]);
		expect(choices.map((choice) => choice.value)).toEqual([
			'1',
			'2',
			'3',
			'4',
			'8',
			'12',
			'24',
			'48'
		]);
		expect(choices[2]).toEqual({ value: '3', label: 'Έως 3 ώρες πριν' });
		expect(doctorBookingChoices('horizon', 'el', [45]).map((choice) => choice.label)).toContain(
			'Έως 45 ημέρες μπροστά'
		);
	});

	it('🔴 D-W53-90 (`sw.js` `bkOffTxt`): under a value the offices that differ, the words with a small first letter; none for an office «Όπως παραπάνω» and never for the horizon', () => {
		const offices = both({ mode: 'AUTO', cancellationHours: 24, noticeHours: 0 });
		expect(doctorBookingOfficeLine('mode', offices, 'el')).toBe('Πατησίων 45: άμεσα');
		expect(doctorBookingOfficeLine('cancellation', offices, 'el')).toBe(
			'Πατησίων 45: έως 24 ώρες πριν'
		);
		expect(doctorBookingOfficeLine('notice', offices, 'el')).toBe(
			'Πατησίων 45: μέχρι την ώρα του ραντεβού'
		);
		expect(doctorBookingOfficeLine('horizon', offices, 'el')).toBeNull();
		expect(doctorBookingOfficeLine('mode', both({}), 'el')).toBeNull();
		const two = buildDoctorBookingOffices(
			[
				office(SCHEDULE_A, SAMPLE_OFFICE_A, { mode: 'AUTO' }),
				office(SCHEDULE_B, SAMPLE_OFFICE_B, { mode: 'MANUAL' })
			],
			cards()
		);
		expect(doctorBookingOfficeLine('mode', two, 'el')).toBe(
			'Λεωφ. Κηφισίας 120: άμεσα · Πατησίων 45: με έγκριση'
		);
	});

	it('🔴 D-W53-88.1: the offices are those WITH a schedule, in the order of the doctor’s offices; a schedule of an office no longer the doctor’s is none', () => {
		const read = buildDoctorBookingOffices(
			[
				office(SCHEDULE_B, SAMPLE_OFFICE_B),
				office('0193d000-0000-7000-8000-0000000000b9', '0193d000-0000-7000-8000-0000000000a9'),
				office(SCHEDULE_A, SAMPLE_OFFICE_A)
			],
			cards()
		);
		expect(read.map((entry) => entry.title)).toEqual(['Λεωφ. Κηφισίας 120', 'Πατησίων 45']);
		expect(
			buildDoctorBookingOffices([office(SCHEDULE_A, SAMPLE_OFFICE_A)], cards()).map(
				(entry) => entry.officeId
			)
		).toEqual([SAMPLE_OFFICE_A]);
	});

	it('🔴 D-W53-90: «Σε κάποιο ιατρείο διαφορετικά» with 2+ offices with a schedule, never for the horizon; with ONE only when it keeps a value of its own (shown, so it can go back)', () => {
		expect(doctorBookingHasOffices('mode', both())).toBe(true);
		expect(doctorBookingHasOffices('horizon', both())).toBe(false);
		const one = buildDoctorBookingOffices([office(SCHEDULE_A, SAMPLE_OFFICE_A)], cards());
		expect(doctorBookingHasOffices('mode', one)).toBe(false);
		const ownMode = buildDoctorBookingOffices(
			[office(SCHEDULE_A, SAMPLE_OFFICE_A, { mode: 'MANUAL' })],
			cards()
		);
		expect(doctorBookingHasOffices('mode', ownMode)).toBe(true);
		expect(doctorBookingHasOffices('notice', ownMode)).toBe(false);
		expect(doctorBookingHasOffices('mode', [])).toBe(false);
	});

	it('🔴 D-W53-91 (`w53-b6` §8.3): what is missing — the mobile (the fact `false` only), then the hours; the switch on only with nothing missing', () => {
		expect(doctorBookingMissing({ phoneVerified: true, hoursMissing: false })).toEqual([]);
		expect(doctorBookingMissing({ phoneVerified: false, hoursMissing: true })).toEqual([
			'phone',
			'hours'
		]);
		expect(doctorBookingMissing({ phoneVerified: null, hoursMissing: false })).toEqual([]);
		expect(doctorBookingOnline(RULES, [])).toBe(true);
		expect(doctorBookingOnline(RULES, ['hours'])).toBe(false);
		expect(doctorBookingOnline({ ...RULES, online: false }, [])).toBe(false);
	});

	it('🔴 D-W53-91 («Αποθήκευση» only with the field that changed): the doctor’s rule only if it changed, each office only if its choice changed, `null` for «Όπως παραπάνω»; nothing ⇒ nothing', () => {
		const offices = both({ mode: 'AUTO' });
		const draft = (value: string, chosen: Record<string, string> = {}) => ({
			value,
			offices: {
				[SAMPLE_OFFICE_A]: DOCTOR_BOOKING_SAME,
				[SAMPLE_OFFICE_B]: 'AUTO',
				...chosen
			}
		});
		expect(
			buildDoctorBookingSave({ rule: 'mode', draft: draft('MANUAL'), rules: RULES, offices })
		).toEqual({
			doctor: null,
			offices: []
		});
		expect(
			buildDoctorBookingSave({ rule: 'mode', draft: draft('AUTO'), rules: RULES, offices })
		).toEqual({
			doctor: { mode: 'AUTO' },
			offices: []
		});
		expect(
			buildDoctorBookingSave({
				rule: 'mode',
				draft: draft('MANUAL', { [SAMPLE_OFFICE_B]: DOCTOR_BOOKING_SAME }),
				rules: RULES,
				offices
			})
		).toEqual({ doctor: null, offices: [{ scheduleId: SCHEDULE_B, change: { mode: null } }] });
		expect(
			buildDoctorBookingSave({
				rule: 'cancellation',
				draft: {
					value: '4',
					offices: { [SAMPLE_OFFICE_A]: '24', [SAMPLE_OFFICE_B]: DOCTOR_BOOKING_SAME }
				},
				rules: RULES,
				offices
			})
		).toEqual({
			doctor: { cancellationHours: 4 },
			offices: [{ scheduleId: SCHEDULE_A, change: { cancellationHours: 24 } }]
		});
		// The horizon is the doctor's alone: no office is ever written.
		expect(
			buildDoctorBookingSave({
				rule: 'horizon',
				draft: { value: '90', offices: { [SAMPLE_OFFICE_A]: '30' } },
				rules: RULES,
				offices
			})
		).toEqual({ doctor: { horizonDays: 90 }, offices: [] });
	});

	it('U-65.6 (negative): a key of no choice writes nothing — not a number, a fraction, another mode, markup', () => {
		const offices = both();
		for (const key of ['', 'x', '1.5', '-1', 'SEMI_AUTO', '<b>4</b>', '9999']) {
			const save = buildDoctorBookingSave({
				rule: 'notice',
				draft: { value: key, offices: { [SAMPLE_OFFICE_A]: key } },
				rules: RULES,
				offices
			});
			expect(save, key).toEqual({ doctor: null, offices: [] });
		}
		expect(readDoctorBookingKey('mode', 'SEMI_AUTO')).toBeUndefined();
		expect(readDoctorBookingKey('cancellation', '12')).toBe(12);
	});

	it('🔴 D-W53-88.4: the note of the cancellation says a shorter limit holds for the visits already booked, a longer only for the new; the mode has its own, the others none', () => {
		expect(doctorBookingRuleNote('cancellation', 'el')).toBe(
			'Αν μικρύνετε το όριο (π.χ. από 8 σε 4 ώρες), ισχύει και για τα ραντεβού που έχουν ήδη κλειστεί, γιατί βολεύει τον ασθενή. Αν το μεγαλώσετε, μόνο για τα νέα.'
		);
		expect(doctorBookingRuleNote('mode', 'el')).toBe(
			'Ισχύει για τα νέα ραντεβού. Όσα αιτήματα περιμένουν, περιμένουν την απάντησή σας.'
		);
		expect(doctorBookingRuleNote('notice', 'el')).toBeNull();
		expect(doctorBookingRuleNote('horizon', 'el')).toBeNull();
	});

	it('🔴 D-W53-91: a refusal in the page’s words — the switch without a mobile, an office without a phone, too many writes, else the change was not saved', () => {
		expect(doctorBookingFailureText('phone-unverified', 'el')).toBe(
			'Επαληθευμένο κινητό: εκεί σας στέλνουμε τα SMS των ραντεβού.'
		);
		expect(doctorBookingFailureText('office-phone-required', 'el')).toBe(
			'Χωρίς τηλέφωνο δεν ανοίγουν οι ώρες.'
		);
		expect(doctorBookingFailureText('rate-limited', 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		for (const failure of ['invalid', 'forbidden', 'unknown'] as const) {
			expect(doctorBookingFailureText(failure, 'el')).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});
