import { describe, expect, it } from 'vitest';
import { NO_OFFICE_AMENITIES } from '$shared/lib/office-form';
import {
	mapDoctorOfficeDetail,
	type DoctorOfficeCardFacts,
	type DoctorOfficeDetailFacts
} from '$modules/doctor-dashboard/api/offices';
import { sampleOfficeDetail } from '$modules/doctor-dashboard/api/offices/offices.sample';
import {
	buildDoctorOfficeCard,
	buildDoctorOfficeHoursLine,
	buildDoctorOfficeRows,
	buildDoctorOfficeStatus,
	doctorNewOfficeFailureText,
	doctorOfficeActiveText,
	doctorOfficeAddressDraft,
	doctorOfficeChangeFailureText,
	doctorOfficeDeleteText,
	doctorOfficeMoveText,
	doctorOfficePlaceLine,
	doctorOfficeTitle,
	isDoctorOfficeAddressTaken,
	toDoctorOfficeAmenitiesChange,
	toDoctorOfficeDetailsChange
} from '.';

const day = (weekday: string, ...ranges: [string, string][]) => ({
	weekday: weekday as 'monday',
	intervals: ranges.map(([from, to]) => ({ from, to }))
});
const WORK_WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

const office = (input: Partial<DoctorOfficeCardFacts> = {}): DoctorOfficeCardFacts => ({
	id: '0193d000-0000-7000-8000-0000000000a1',
	isPrimary: false,
	street: 'Λεωφ. Κηφισίας',
	streetNumber: '120',
	postalCode: '11526',
	city: 'Αθήνα',
	floor: null,
	photoUrl: null,
	googlePlaceId: null,
	weeklyHours: [],
	...input
});

describe('screen 86 · the hours of an office in one line (D-W53-22, `sw.js` `hrSummary`)', () => {
	it('🔴 D-W53-22: the same hours on three days or more in a row ⇒ «Δευτέρα–Παρασκευή · 09:00–17:00»', () => {
		const week = WORK_WEEK.map((weekday) => day(weekday, ['09:00', '17:00']));
		expect(buildDoctorOfficeHoursLine(week, 'el')).toBe('Δευτέρα–Παρασκευή · 09:00–17:00');
		expect(buildDoctorOfficeHoursLine(week, 'en')).toBe('Monday–Friday · 09:00–17:00');
	});

	it('🔴 D-W53-22: the same hours on days apart, or two in a row ⇒ each day by name; every range of the day after a comma', () => {
		expect(
			buildDoctorOfficeHoursLine(
				[day('tuesday', ['17:00', '21:00']), day('thursday', ['17:00', '21:00'])],
				'el'
			)
		).toBe('Τρίτη, Πέμπτη · 17:00–21:00');
		expect(
			buildDoctorOfficeHoursLine(
				[
					day('saturday', ['09:00', '13:00'], ['17:00', '20:00']),
					day('sunday', ['09:00', '13:00'], ['17:00', '20:00'])
				],
				'el'
			)
		).toBe('Σάββατο, Κυριακή · 09:00–13:00, 17:00–20:00');
		expect(buildDoctorOfficeHoursLine([day('monday', ['10:00', '14:00'])], 'el')).toBe(
			'Δευτέρα · 10:00–14:00'
		);
	});

	it('🔴 D-W53-22: different hours ⇒ «N ημέρες την εβδομάδα»; no hours ⇒ none (the card says «Χωρίς ώρες»)', () => {
		expect(
			buildDoctorOfficeHoursLine(
				[day('monday', ['09:00', '17:00']), day('wednesday', ['10:00', '14:00'])],
				'el'
			)
		).toBe('2 ημέρες την εβδομάδα');
		expect(
			buildDoctorOfficeHoursLine(
				[day('friday', ['10:00', '14:00']), day('monday', ['09:00', '17:00'])],
				'en'
			)
		).toBe('2 days a week');
		expect(buildDoctorOfficeHoursLine([], 'el')).toBeNull();
		expect(buildDoctorOfficeHoursLine([day('monday')], 'el')).toBeNull();
	});
});

describe('screen 86 · the card of an office (D-W53-22, `sw.js` `ofCard`)', () => {
	it('🔴 D-W53-22 · U-231.2: «Κύριο», the street and number, «Τ.Κ. πόλη · όροφος», the week or none', () => {
		const card = buildDoctorOfficeCard(
			office({
				isPrimary: true,
				floor: 2,
				photoUrl: 'https://media.example.test/a.jpg',
				weeklyHours: WORK_WEEK.map((weekday) => day(weekday, ['09:00', '17:00']))
			}),
			'el'
		);
		expect(card).toEqual({
			id: '0193d000-0000-7000-8000-0000000000a1',
			primary: true,
			title: 'Λεωφ. Κηφισίας 120',
			line: '115 26 Αθήνα · 2ος όροφος',
			hours: 'Δευτέρα–Παρασκευή · 09:00–17:00',
			photoUrl: 'https://media.example.test/a.jpg'
		});
		expect(buildDoctorOfficeCard(office({ floor: 0 }), 'el').line).toBe('115 26 Αθήνα · Ισόγειο');
		expect(buildDoctorOfficeCard(office({ floor: -1 }), 'el').line).toBe('115 26 Αθήνα · Υπόγειο');
		expect(buildDoctorOfficeCard(office({ postalCode: '', streetNumber: '' }), 'el')).toMatchObject(
			{ title: 'Λεωφ. Κηφισίας', line: 'Αθήνα', hours: null, primary: false }
		);
	});
});

describe('screen 86 · the same address twice (D-W53-13, the server’s `isSameAddress`)', () => {
	const offices = [
		office({ googlePlaceId: 'ChIJsampleKifisias120' }),
		office({
			id: '0193d000-0000-7000-8000-0000000000a2',
			street: 'Πατησίων',
			streetNumber: '45',
			city: 'Αθήνα'
		})
	];

	it('🔴 D-W53-13: the same Google place, or the same street, number and town without accents, capitals, a final «ς» or extra spaces', () => {
		const taken = (streetLine: string, city: string, placeId: string | null = null) =>
			isDoctorOfficeAddressTaken({ streetLine, city, placeId }, offices);
		expect(taken('Άλλη 1', 'Πάτρα', 'ChIJsampleKifisias120')).toBe(true);
		expect(taken('Λεωφ. Κηφισίας 120', 'Αθήνα')).toBe(true);
		expect(taken('  ΛΕΩΦ.   ΚΗΦΙΣΙΑΣ   120 ', 'αθηνα')).toBe(true);
		expect(taken('Λεωφ. Κηφισιας 120', 'ΑΘΗΝΑ')).toBe(true);
		expect(taken('ΠΑΤΗΣΙΩΝ 45,', 'Αθήνα')).toBe(true);
		expect(taken('Πατησίων\u200b 45', 'Αθήνα')).toBe(true);
	});

	it('D-W53-13 (negative): another number, another town, another street, a street with no number against one with, an empty street or town — not the same', () => {
		const taken = (streetLine: string, city: string, placeId: string | null = null) =>
			isDoctorOfficeAddressTaken({ streetLine, city, placeId }, offices);
		expect(taken('Λεωφ. Κηφισίας 122', 'Αθήνα')).toBe(false);
		expect(taken('Λεωφ. Κηφισίας 120', 'Μαρούσι')).toBe(false);
		expect(taken('Κηφισίας 120', 'Αθήνα')).toBe(false);
		expect(taken('Πατησίων', 'Αθήνα')).toBe(false);
		expect(taken('', 'Αθήνα')).toBe(false);
		expect(taken('Πατησίων 45', '')).toBe(false);
		expect(taken('Λεωφ. Κηφισίας 120', 'Αθήνα', 'ChIJanotherPlace1')).toBe(true);
		expect(
			isDoctorOfficeAddressTaken({ streetLine: 'Πατησίων 45', city: 'Αθήνα', placeId: null }, [])
		).toBe(false);
	});
});

describe('screen 86 · a refusal of «Προσθήκη ιατρείου» in the page’s words (D-W53-22)', () => {
	it('🔴 D-W53-12 · D-W53-13: the limit and the same address in the prototype’s words; the rest the 5.2 pages’ own', () => {
		expect(doctorNewOfficeFailureText('limit', 10, 'el')).toBe(
			'Έχετε 10 ιατρεία, όσα επιτρέπονται.'
		);
		expect(doctorNewOfficeFailureText('taken', 10, 'el')).toBe(
			'Έχετε ήδη ιατρείο σε αυτή τη διεύθυνση.'
		);
		expect(doctorNewOfficeFailureText('rate-limited', 10, 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		for (const failure of ['invalid', 'forbidden', 'unknown'] as const) {
			expect(doctorNewOfficeFailureText(failure, 10, 'el')).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});

const detail = (input: Parameters<typeof sampleOfficeDetail>[0] = {}): DoctorOfficeDetailFacts => {
	const facts = mapDoctorOfficeDetail(sampleOfficeDetail(input) as never);
	if (!facts) throw new Error('the sample is an office');
	return facts;
};
const rowOf = (facts: DoctorOfficeDetailFacts, id: string) =>
	buildDoctorOfficeRows(facts, 'el').find((row) => row.id === id);

describe('screen 87 · «Το ιατρείο» (D-W53-40, `sw.js` `ooHub`)', () => {
	it('🔴 D-W53-40: the street as the title, the postal code and the town with «Κύριο ιατρείο» on the main one only', () => {
		const main = detail();
		expect(doctorOfficeTitle(main.card)).toBe('Λεωφ. Κηφισίας 120');
		expect(doctorOfficePlaceLine(main.card, 'el')).toBe('115 26 Αθήνα · Κύριο ιατρείο');
		expect(doctorOfficePlaceLine(detail({ isPrimary: false }).card, 'el')).toBe('115 26 Αθήνα');
	});

	it('🔴 D-W53-40 · D-W53-31: «Δέχεται ραντεβού» only when the server books it AND it has hours; else «Δεν σας κλείνουν ραντεβού εδώ» with what to do', () => {
		expect(buildDoctorOfficeStatus(detail(), 'el')).toEqual({
			tone: 'done',
			icon: 'checkmark-circle-outline',
			title: 'Δέχεται ραντεβού',
			lines: ['Οι ασθενείς κλείνουν εδώ στις ώρες του.']
		});
		const fresh = detail({ phone: null, bookable: false, weeklyHours: [] });
		expect(buildDoctorOfficeStatus(fresh, 'el')).toEqual({
			tone: 'warm',
			icon: 'alert-circle-outline',
			title: 'Δεν σας κλείνουν ραντεβού εδώ',
			lines: ['Βάλτε τηλέφωνο και ώρες.']
		});
		expect(buildDoctorOfficeStatus(detail({ weeklyHours: [] }), 'el').lines).toEqual([
			'Βάλτε ώρες.'
		]);
		// A phone and hours the server still does not book (an area missing): no words were approved for a line.
		const unbooked = buildDoctorOfficeStatus(detail({ bookable: false }), 'el');
		expect(unbooked.title).toBe('Δεν σας κλείνουν ραντεβού εδώ');
		expect(unbooked.lines).toEqual([]);
	});

	it('🔴 D-W53-40: the six rows in their order, each what it holds — the count of photos, the whole address, the phone · the floor · «Οδηγίες», the amenities, the ways, the week', () => {
		const rows = buildDoctorOfficeRows(detail(), 'el');
		expect(rows.map((row) => [row.id, row.label, row.has, row.missing])).toEqual([
			['photos', 'Φωτογραφίες', '2 φωτογραφίες', null],
			['address', 'Διεύθυνση', 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα', null],
			['reach', 'Πώς θα σας βρουν', '210\u00a0692\u00a04410 · 2ος όροφος · Οδηγίες', null],
			[
				'amenities',
				'Παροχές',
				'Parking, Πρόσβαση ΑμεΑ, Ανελκυστήρας, Κοντά σε μέσα μεταφοράς',
				null
			],
			['payments', 'Πληρωμές', 'Μετρητά, Κάρτα, IRIS', null],
			['hours', 'Ώρες', 'Δευτέρα–Παρασκευή · 09:00–17:00', null]
		]);
		expect(rows.map((row) => row.icon)).toEqual([
			'camera-outline',
			'location-outline',
			'call-outline',
			'house',
			'card-outline',
			'time-outline'
		]);
	});

	it('🔴 D-W53-40 (`87-office/shots/m-hub-new.png`): a new office — «Καμία φωτογραφία», «Ισόγειο» with the pink «Χωρίς τηλέφωνο…», «Καμία», the pink «Διαλέξτε πώς πληρώνουν οι ασθενείς» and «Χωρίς ώρες…»; one photo is «1 φωτογραφία»', () => {
		const fresh = detail({
			phone: null,
			gettingThere: null,
			floor: null,
			images: [],
			paymentOptions: [],
			weeklyHours: [],
			amenities: { ...NO_OFFICE_AMENITIES }
		});
		expect(rowOf(fresh, 'photos')?.has).toBe('Καμία φωτογραφία');
		expect(rowOf(fresh, 'reach')).toMatchObject({
			has: 'Ισόγειο',
			missing: 'Χωρίς τηλέφωνο: χρειάζεται για να ανοίξουν οι ώρες'
		});
		expect(rowOf(fresh, 'amenities')?.has).toBe('Καμία');
		expect(rowOf(fresh, 'payments')).toMatchObject({
			has: null,
			missing: 'Διαλέξτε πώς πληρώνουν οι ασθενείς'
		});
		expect(rowOf(fresh, 'hours')).toMatchObject({
			has: null,
			missing: 'Χωρίς ώρες: δεν σας κλείνουν ραντεβού εδώ'
		});
		expect(rowOf(detail({ images: [{}] }), 'photos')?.has).toBe('Καμία φωτογραφία');
	});

	it('the elevator is no amenity on the ground floor, whatever the server keeps', () => {
		expect(rowOf(detail({ floor: 0 }), 'amenities')?.has).toBe(
			'Parking, Πρόσβαση ΑμεΑ, Κοντά σε μέσα μεταφοράς'
		);
	});

	it('🔴 U-232.3 · U-233 (`sw.js` `ofSheet`): the words of the sheet and of the two windows of the deletion, one and many', () => {
		expect(doctorOfficeMoveText('Λεωφ. Κηφισίας 120', 4, 'el')).toBe(
			'Τα 4 ραντεβού που έχουν ήδη κλειστεί μένουν στο «Λεωφ. Κηφισίας 120», όπως κλείστηκαν. Η νέα διεύθυνση ισχύει για τα νέα ραντεβού.'
		);
		expect(doctorOfficeMoveText('Πατησίων 45', 1, 'el')).toBe(
			'Το ραντεβού που έχει ήδη κλειστεί μένει στο «Πατησίων 45», όπως κλείστηκε. Η νέα διεύθυνση ισχύει για τα νέα ραντεβού.'
		);
		expect(doctorOfficeDeleteText('Λεωφ. Κηφισίας 120', 'Πατησίων 45', 'el')).toBe(
			'Το «Λεωφ. Κηφισίας 120» φεύγει από τη σελίδα σας, μαζί με τις ώρες και τις φωτογραφίες του. Κύριο γίνεται το «Πατησίων 45».'
		);
		expect(doctorOfficeDeleteText('Πατησίων 45', null, 'el')).toBe(
			'Το «Πατησίων 45» φεύγει από τη σελίδα σας, μαζί με τις ώρες και τις φωτογραφίες του.'
		);
		expect(doctorOfficeActiveText('Πατησίων 45', 2, 'el')).toBe(
			'Το «Πατησίων 45» έχει 2 ραντεβού που δεν έχουν ολοκληρωθεί. Όταν ολοκληρωθούν ή ακυρωθούν, μπορείτε να το διαγράψετε.'
		);
		expect(doctorOfficeActiveText('Πατησίων 45', 1, 'el')).toBe(
			'Το «Πατησίων 45» έχει 1 ραντεβού που δεν έχει ολοκληρωθεί. Όταν ολοκληρωθεί ή ακυρωθεί, μπορείτε να το διαγράψετε.'
		);
	});

	it('🔴 D-W53-40: «Διεύθυνση» opens with the office’s own address, its point and its Google place (no proof: the server keeps its own point)', () => {
		expect(doctorOfficeAddressDraft(detail())).toEqual({
			streetLine: 'Λεωφ. Κηφισίας 120',
			postalCode: '115 26',
			city: 'Αθήνα',
			latitude: 37.99,
			longitude: 23.76,
			placeId: 'ChIJsampleKifisias120',
			pointProof: null,
			pinMoved: false,
			source: 'google'
		});
	});

	it('🔴 D-W53-30: the details group — the directions trimmed (blank ⇒ none), the phone as composed; brought to the ground floor, the elevator off in the same write; the amenities with their parents', () => {
		expect(
			toDoctorOfficeDetailsChange(
				{ phone: '210 692 4410', floor: 3, directions: '  ' },
				'+302106924410',
				{ ...NO_OFFICE_AMENITIES, elevator: true }
			)
		).toEqual({ details: { phone: '+302106924410', floor: 3, gettingThere: null } });
		expect(
			toDoctorOfficeDetailsChange({ phone: '', floor: 0, directions: ' Πίσω ' }, null, {
				...NO_OFFICE_AMENITIES,
				elevator: true,
				parking: true
			})
		).toEqual({
			details: { phone: null, floor: 0, gettingThere: 'Πίσω' },
			amenities: { ...NO_OFFICE_AMENITIES, parking: true, elevator: false }
		});
		expect(
			toDoctorOfficeAmenitiesChange(
				{ ...NO_OFFICE_AMENITIES, parkingKinds: ['STREET'], elevator: true },
				0
			)
		).toEqual({ amenities: NO_OFFICE_AMENITIES });
	});

	it('the refusals in the page’s words: the same address (86’s), the phone (the sign-up’s), the phone that stays, the rest', () => {
		expect(doctorOfficeChangeFailureText('taken', 'el')).toBe(
			'Έχετε ήδη ιατρείο σε αυτή τη διεύθυνση.'
		);
		expect(doctorOfficeChangeFailureText('phone', 'el')).toBe('Συμπληρώστε έγκυρο τηλέφωνο.');
		expect(doctorOfficeChangeFailureText('phone-required', 'el')).toBe(
			'Το ιατρείο έχει ώρες και ραντεβού: το τηλέφωνο δεν αφαιρείται.'
		);
		expect(doctorOfficeChangeFailureText('unknown', 'el')).toBe(
			doctorNewOfficeFailureText('unknown', 10, 'el')
		);
	});
});
