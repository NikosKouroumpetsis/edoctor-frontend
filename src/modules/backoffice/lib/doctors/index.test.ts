import { describe, expect, it } from 'vitest';
import {
	mapStaffDoctorCard,
	mapStaffDoctorRow,
	type StaffDoctorBlockerCode,
	type StaffDoctorCard,
	type StaffDoctorsView
} from '$modules/backoffice/api/doctors';
import {
	SAMPLE_DOCTORS_NOW,
	sampleBlocker,
	sampleDoctorCard,
	sampleDoctorRow,
	sampleLicense,
	sampleReadiness
} from '$modules/backoffice/api/doctors/doctors.sample';
import {
	buildStaffApprovalOutcome,
	buildStaffDoctorListRow,
	buildStaffDoctorMissing,
	isStaffDoctorApproved,
	readStaffDoctorsSearch,
	splitStaffDoctorsSearch,
	staffAccountLine,
	staffApprovalLines,
	staffDoctorBlockerLine,
	staffDoctorContactRows,
	staffDoctorFailureMessage,
	staffDoctorsSearchWords,
	staffDoctorsTabs,
	staffDoctorTags
} from '.';

/* Wave 7.2 · the doctors in the team's words, on Saturday 26 December 2026. Made-up people only. */

type Patch = Record<string, unknown>;
const cardOf = (patch: Patch = {}): StaffDoctorCard => {
	const card = mapStaffDoctorCard(sampleDoctorCard(1, patch));
	if (!card) throw new Error('no card');
	return card;
};
const noteOf = (patch: Patch, view: StaffDoctorsView = 'all', locale: 'el' | 'en' = 'el') => {
	const row = mapStaffDoctorRow(sampleDoctorRow(1, patch));
	if (!row) throw new Error('no row');
	return buildStaffDoctorListRow(row, { view, now: SAMPLE_DOCTORS_NOW, locale }).note;
};
const groupsOf = (card: StaffDoctorCard) =>
	Object.fromEntries(buildStaffDoctorMissing(card, 'el').map(({ id, lines }) => [id, lines]));

describe('the one thing that matters now, under a name (screen 145)', () => {
	it.each([
		[{ approval: 'waiting', marketplace: null }, 'Περιμένει από 23/12'],
		[
			{ approval: 'waiting', marketplace: null, completedAt: '2025-12-23T09:00:00.000Z' },
			'Περιμένει από 23/12/2025'
		],
		[{ approval: 'waiting', marketplace: null, completedAt: null }, 'Περιμένει έγκριση'],
		[{ approval: 'withdrawn' }, 'Η έγκριση ανακλήθηκε'],
		[{ approval: 'incomplete', marketplace: null }, 'Δεν τελείωσε την εγγραφή'],
		[{ approval: 'waiting', banned: true }, 'Αποκλεισμένος λογαριασμός'],
		[{ marketplace: null }, 'Χωρίς άδεια'],
		[
			{ marketplace: sampleLicense('expiring', '2027-01-02T21:59:59.000Z') },
			'Marketplace λήγει σε 7 ημέρες'
		],
		[
			{ marketplace: sampleLicense('expiring', '2026-12-27T21:59:59.000Z') },
			'Marketplace λήγει αύριο'
		],
		[
			{ marketplace: null, payments: sampleLicense('expiring', '2026-12-26T21:59:59.000Z') },
			'Πληρωμές λήγουν σήμερα'
		],
		[
			{
				marketplace: sampleLicense('expired', '2026-12-10T21:59:59.000Z'),
				payments: sampleLicense('active', '2027-01-10T21:59:59.000Z')
			},
			'Marketplace έληξε 10/12 · Πληρωμές έως 10/1/2027'
		],
		[{ marketplace: sampleLicense('revoked') }, 'Marketplace ανακλήθηκε'],
		[{ approval: 'something-new' }, 'Marketplace έως 10/10/2027']
	])('%o ⇒ «%s»', (patch, note) => {
		expect(noteOf(patch)).toBe(note);
	});

	it('under «Λήγουν» the licence comes before a missing approval', () => {
		const patch = {
			approval: 'withdrawn',
			marketplace: sampleLicense('expiring', '2027-01-02T21:59:59.000Z')
		};
		expect(noteOf(patch, 'expiring')).toBe('Marketplace λήγει σε 7 ημέρες');
		expect(noteOf(patch, 'all')).toBe('Η έγκριση ανακλήθηκε');
	});

	it('in English a date reads one way', () => {
		expect(noteOf({ approval: 'waiting' }, 'all', 'en')).toBe('Waiting since Dec 23');
	});

	it('a sign-up with no name yet says so', () => {
		const row = mapStaffDoctorRow(
			sampleDoctorRow(1, { name: null, specialty: null, city: null, approval: 'incomplete' })
		);
		expect(
			row && buildStaffDoctorListRow(row, { view: 'all', now: SAMPLE_DOCTORS_NOW, locale: 'el' })
		).toMatchObject({
			name: 'Χωρίς όνομα ακόμη',
			named: false,
			lines: [],
			note: 'Δεν τελείωσε την εγγραφή'
		});
	});
});

describe('the choices and the words of the search', () => {
	it('a count only when the server said one, and only for somebody', () => {
		const labels = (counts: Parameters<typeof staffDoctorsTabs>[0]) =>
			staffDoctorsTabs(counts, 'el').map((tab) => tab.label);
		expect(labels(null)).toEqual(['Όλοι', 'Για έγκριση', 'Λήγουν', 'Έληξαν', 'Αποκλεισμένοι']);
		expect(labels({ waiting: 3, expiring: 0, expired: 1200, banned: 1 })).toEqual([
			'Όλοι',
			'Για έγκριση (3)',
			'Λήγουν',
			'Έληξαν (1.200)',
			'Αποκλεισμένοι (1)'
		]);
	});

	it('from two characters, one space between words, a hundred at most', () => {
		expect(staffDoctorsSearchWords(' α ')).toBe('');
		expect(staffDoctorsSearchWords('  νίκος   αλεξίου ')).toBe('νίκος αλεξίου');
		expect(staffDoctorsSearchWords('α'.repeat(300))).toHaveLength(100);
	});
});

describe('🔴 what of a search an address may say', () => {
	it.each(['νίκος', 'Νίκος Αλεξίου', 'κ. Αλεξίου', 'O’Brien', 'παπα-γιαννη'])(
		'«%s» is a name: the address says it, the state nothing',
		(q) => {
			expect(splitStaffDoctorsSearch(` ${q} `)).toEqual({
				address: q,
				state: { backofficeDoctors: { q: '' } }
			});
		}
	);

	it.each([
		['a tax number', '098765432'],
		['its first digits', '09'],
		['a mobile', '6977654321'],
		['a mobile as it is dialled', '+30 697 765 4321'],
		['digits of another script', '٠٩٨٧'],
		['an email', 'nikos.alexiou@example.gr'],
		['an email with no letter after its «@» yet', 'nikos@'],
		['an email before its «@»', 'nikos.alex'],
		['a name with a number beside it', 'Αλεξίου 6977']
	])('%s: only the page’s state keeps it', (_, q) => {
		expect(splitStaffDoctorsSearch(q)).toEqual({
			address: '',
			state: { backofficeDoctors: { q } }
		});
	});

	it('the state is read as a search is: cut, and none for an entry that says nothing or something else', () => {
		expect(readStaffDoctorsSearch({ backofficeDoctors: { q: ' 098765432 ' } })).toBe('098765432');
		expect(readStaffDoctorsSearch({ backofficeDoctors: { q: '' } })).toBe('');
		expect(readStaffDoctorsSearch({ backofficeDoctors: { q: '1'.repeat(300) } })).toHaveLength(100);
		expect(readStaffDoctorsSearch({})).toBeNull();
		expect(
			readStaffDoctorsSearch({ backofficeDoctors: { q: 7 } } as unknown as App.PageState)
		).toBeNull();
	});
});

describe('the tags of the card, for every kind of doctor', () => {
	const tagsOf = (patch: Patch) => staffDoctorTags(cardOf(patch), 'el').map((tag) => tag.label);
	it.each([
		['the marketplace alone', {}, ['Με έγκριση', 'Μόνο Marketplace']],
		[
			'the till alone',
			{ marketplace: null, payments: sampleLicense('active') },
			['Με έγκριση', 'Μόνο Πληρωμές']
		],
		['both', { payments: sampleLicense('expiring') }, ['Με έγκριση', 'Marketplace και Πληρωμές']],
		['an ended one', { marketplace: sampleLicense('expired') }, ['Με έγκριση', 'Ληγμένη άδεια']],
		[
			'one that starts later',
			{ marketplace: sampleLicense('scheduled') },
			['Με έγκριση', 'Η άδεια δεν ξεκίνησε ακόμη']
		],
		[
			'a sign-up left in the middle',
			{ approval: 'incomplete', marketplace: null },
			['Ημιτελής εγγραφή', 'Χωρίς άδεια']
		],
		[
			'a banned one',
			{ banned: true },
			['Αποκλεισμένος λογαριασμός', 'Με έγκριση', 'Μόνο Marketplace']
		]
	])('%s', (_, patch, tags) => {
		expect(tagsOf(patch)).toEqual(tags);
	});
});

describe('«Τι λείπει» in the team’s words', () => {
	const EVERY_CODE = {
		ONBOARDING_INCOMPLETE: 'onboardingComplete',
		DOCTOR_NOTIFICATION_EMAIL_MISSING: 'onboardingComplete',
		DOCTOR_NOTIFICATION_EMAIL_UNVERIFIED: 'onboardingComplete',
		DOCTOR_PHONE_UNVERIFIED: 'schedulingReady',
		DOCTOR_NOT_ADMIN_VERIFIED: 'adminVerified',
		MARKETPLACE_LICENSE_INACTIVE: 'marketplaceLicensed',
		PAYMENTS_LICENSE_INACTIVE: 'paymentsLicensed',
		PAYMENTS_SETUP_MISSING: 'paymentsReady',
		ESP_MISSING: 'paymentsReady',
		ESP_UNVERIFIED: 'paymentsReady',
		ERP_ISSUER_MISSING: 'paymentsReady',
		ERP_ISSUER_HQ_MISSING: 'paymentsReady',
		ERP_SERIES_MISSING: 'paymentsReady',
		ERP_PAYMENT_METHOD_MISSING: 'paymentsReady',
		DEFAULT_ONBOARDING_SERVICE_NOT_CONFIGURED: 'publicVisible',
		DEFAULT_ONBOARDING_SERVICE_AMBIGUOUS: 'publicVisible',
		DEFAULT_DOCTOR_SERVICE_MISSING: 'publicVisible',
		DEFAULT_DOCTOR_SERVICE_DUPLICATE: 'publicVisible',
		DEFAULT_DOCTOR_SERVICE_PRICE_INVALID: 'publicVisible',
		DEFAULT_DOCTOR_SERVICE_DURATION_INVALID: 'publicVisible',
		OFFICE_MISSING: 'publicVisible',
		OFFICE_PHONE_MISSING: 'publicVisible',
		OFFICE_ADDRESS_MISSING: 'publicVisible',
		OFFICE_LOCATION_NOT_RESOLVED: 'publicVisible',
		APPOINTMENT_INTENT_MISSING: 'schedulingReady',
		APPOINTMENTS_DISABLED: 'schedulingReady',
		NO_ENABLED_AVAILABILITY: 'schedulingReady',
		CALENDAR_MODE_REQUIRED: 'schedulingReady',
		EXTERNAL_CALENDAR_CONNECTION_REQUIRED: 'schedulingReady',
		EXTERNAL_CALENDAR_SELECTION_REQUIRED: 'schedulingReady',
		EXTERNAL_CALENDAR_SYNC_INACTIVE: 'schedulingReady'
	} as const satisfies Record<StaffDoctorBlockerCode, string>;
	const CODES = Object.keys(EVERY_CODE) as StaffDoctorBlockerCode[];

	it.each(['el', 'en'] as const)('every code has a sentence of its own (%s)', (locale) => {
		const lines = CODES.map((code) => staffDoctorBlockerLine({ code, missing: null }, locale));
		expect(new Set(lines).size).toBe(CODES.length);
		for (const line of lines) {
			expect(line).toMatch(/\.$/u);
			expect(line).not.toMatch(/[A-Z]+_[A-Z]+/u);
			// The member reads about the doctor, never about oneself.
			expect(line).not.toMatch(/\b(?:σας|your)\b/iu);
		}
	});

	it('a code of a newer server is named, never hidden', () => {
		const code = 'SOMETHING_NEW' as StaffDoctorBlockerCode;
		expect(staffDoctorBlockerLine({ code, missing: null }, 'el')).toBe(
			'Λείπει κάτι ακόμη (κωδικός SOMETHING_NEW).'
		);
	});

	it('under what each thing holds back; the approval itself is not a missing thing', () => {
		const card = cardOf({
			approval: 'waiting',
			marketplace: null,
			readiness: sampleReadiness([
				sampleBlocker('DOCTOR_NOTIFICATION_EMAIL_UNVERIFIED', 'onboardingComplete'),
				sampleBlocker('DOCTOR_NOT_ADMIN_VERIFIED', 'adminVerified'),
				sampleBlocker('MARKETPLACE_LICENSE_INACTIVE', 'marketplaceLicensed'),
				sampleBlocker('PAYMENTS_LICENSE_INACTIVE', 'paymentsLicensed'),
				sampleBlocker('ONBOARDING_INCOMPLETE', 'publicVisible', 'professional'),
				sampleBlocker('NO_ENABLED_AVAILABILITY', 'schedulingReady')
			])
		});
		expect(groupsOf(card)).toEqual({
			registration: ['Δεν έχει επιβεβαιώσει το email για ειδοποιήσεις.'],
			search: ['Δεν έχει άδεια Marketplace που ισχύει σήμερα.', 'Δεν έχει διαλέξει ειδικότητα.'],
			appointments: ['Κανένα ιατρείο δεν έχει ωράριο.']
		});
	});

	const everything = sampleReadiness(
		CODES.map((code) => sampleBlocker(code, EVERY_CODE[code])).filter(
			(blocker) => blocker.code !== 'APPOINTMENT_INTENT_MISSING'
		)
	);
	it('the till alone hears nothing of the search; the marketplace alone nothing of the till', () => {
		const till = cardOf({
			marketplace: null,
			payments: sampleLicense('active'),
			readiness: {
				...everything,
				facts: {
					intent: { wantsMarketplace: false, wantsPayments: true, wantsAppointments: false }
				}
			}
		});
		expect(Object.keys(groupsOf(till))).toEqual(['registration', 'till']);
		expect(Object.keys(groupsOf(cardOf({ readiness: everything })))).toEqual([
			'registration',
			'search',
			'appointments'
		]);
	});

	it('both hear of both, and so does whoever once had the other licence', () => {
		const card = cardOf({ payments: sampleLicense('expired'), readiness: everything });
		expect(Object.keys(groupsOf(card))).toEqual(['registration', 'search', 'appointments', 'till']);
	});

	it('whoever did not ask for appointments hears that alone', () => {
		const card = cardOf({
			readiness: sampleReadiness([
				sampleBlocker('APPOINTMENT_INTENT_MISSING', 'schedulingReady'),
				sampleBlocker('APPOINTMENTS_DISABLED', 'schedulingReady'),
				sampleBlocker('NO_ENABLED_AVAILABILITY', 'schedulingReady')
			])
		});
		expect(groupsOf(card)).toEqual({
			appointments: ['Δεν έχει ζητήσει ραντεβού μέσα από το eDoctor.']
		});
	});
});

describe('what «Έγκριση» will do', () => {
	it('nothing missing: the search at once, the message at once, no warning', () => {
		const card = cardOf({
			approval: 'waiting',
			readiness: sampleReadiness([sampleBlocker('DOCTOR_NOT_ADMIN_VERIFIED', 'adminVerified')])
		});
		expect(buildStaffApprovalOutcome(card, 'el')).toEqual({
			happens: [
				'Το προφίλ φαίνεται αμέσως στην αναζήτηση.',
				'Ο γιατρός παίρνει μήνυμα ότι ο λογαριασμός ενεργοποιήθηκε.'
			],
			warnings: []
		});
	});

	it('something missing: allowed, with what will not work until it is filled in', () => {
		const card = cardOf({
			approval: 'waiting',
			marketplace: null,
			readiness: sampleReadiness(
				[
					sampleBlocker('MARKETPLACE_LICENSE_INACTIVE', 'marketplaceLicensed'),
					sampleBlocker('NO_ENABLED_AVAILABILITY', 'schedulingReady')
				],
				{ capabilities: { marketplaceLicensed: false } }
			)
		});
		const { happens, warnings } = buildStaffApprovalOutcome(card, 'el');
		expect(happens).toEqual([
			'Η έγκριση ισχύει αμέσως.',
			'Το μήνυμα ενεργοποίησης φεύγει μόλις τελειώσει η εγγραφή και ισχύει η άδεια.'
		]);
		expect(warnings).toHaveLength(2);
		expect(warnings[0]).toContain('δεν θα φαίνεται στην αναζήτηση');
		expect(warnings[1]).toContain('ραντεβού');
	});

	it('the till alone: not a word about the search', () => {
		const card = cardOf({
			approval: 'waiting',
			marketplace: null,
			payments: sampleLicense('active'),
			readiness: sampleReadiness([sampleBlocker('ERP_SERIES_MISSING', 'paymentsReady')], {
				intent: { wantsMarketplace: false, wantsPayments: true, wantsAppointments: false },
				capabilities: { marketplaceLicensed: false, paymentsLicensed: true }
			})
		});
		const { happens, warnings } = buildStaffApprovalOutcome(card, 'el');
		expect(happens[1]).toBe('Ο γιατρός παίρνει μήνυμα ότι ο λογαριασμός ενεργοποιήθηκε.');
		expect(warnings).toEqual(['Το ταμείο δεν θα δουλεύει μέχρι να συμπληρωθεί ό,τι λείπει.']);
		expect([...happens, ...warnings].join(' ')).not.toContain('αναζήτηση');
	});

	it('🔴 rev-web m13: a banned doctor is promised neither the search nor a message before the ban is lifted', () => {
		const ban = { at: '2026-12-26T09:00:00.000Z', byName: null, reason: 'Ψευδή στοιχεία' };
		const { happens } = buildStaffApprovalOutcome(cardOf({ approval: 'waiting', ban }), 'el');
		expect(happens).toEqual([
			'Ο λογαριασμός είναι αποκλεισμένος. Το προφίλ θα φανεί στην αναζήτηση μόλις γίνει άρση.'
		]);
	});

	it('a readiness that was not read warns too, never «nothing is missing»', () => {
		const { warnings } = buildStaffApprovalOutcome(cardOf({ readiness: null }), 'el');
		expect(warnings).toHaveLength(1);
	});
});

describe('the lines of the card', () => {
	it('who decided and when, a name never bent into a sentence', () => {
		const linesOf = (patch: Patch = {}) => staffApprovalLines(cardOf(patch), 'el');
		const none = { at: null, byName: null, note: null };
		expect(linesOf()).toEqual(['Εγκρίθηκε 24/12/2026 · Μαρία Κωστή']);
		expect(linesOf({ approvalInfo: none })).toEqual(['Εγκρίθηκε']);
		expect(linesOf({ approval: 'waiting', approvalInfo: none })).toEqual([
			'Τελείωσε την εγγραφή 23/12/2026 και περιμένει έγκριση.'
		]);
		expect(linesOf({ approval: 'x', approvalInfo: none })).toEqual([
			'Δεν μπορέσαμε να δούμε αν έχει έγκριση.'
		]);
	});

	it('a sign-up left in the middle, with the approval already given and without it', () => {
		const middle = 'Ξεκίνησε την εγγραφή 3/12/2026 και δεν την έχει τελειώσει.';
		const without = cardOf({
			approval: 'incomplete',
			approvalInfo: null,
			readiness: sampleReadiness([], { capabilities: { adminVerified: false } })
		});
		expect(isStaffDoctorApproved(without)).toBe(false);
		expect(staffApprovalLines(without, 'el')).toEqual([middle]);
		const given = cardOf({ approval: 'incomplete' });
		expect(isStaffDoctorApproved(given)).toBe(true);
		expect(staffApprovalLines(given, 'el')).toEqual([middle, 'Εγκρίθηκε 24/12/2026 · Μαρία Κωστή']);
	});

	it('a note of an approval, a reason of its withdrawal', () => {
		const approvalInfo = { at: null, byName: null, note: 'Έληξε η ασφάλεια' };
		expect(staffApprovalLines(cardOf({ approvalInfo }), 'el')).toEqual([
			'Εγκρίθηκε',
			'Σημείωση: Έληξε η ασφάλεια'
		]);
		expect(staffApprovalLines(cardOf({ approvalInfo, approval: 'withdrawn' }), 'el')).toEqual([
			'Η έγκριση ανακλήθηκε',
			'Λόγος: Έληξε η ασφάλεια'
		]);
	});

	it('the account: active since the sign-up, or banned, when and by whom', () => {
		expect(staffAccountLine(cardOf(), 'el')).toBe('Ενεργός λογαριασμός, από 3/12/2026');
		const ban = { at: '2026-12-20T10:00:00.000Z', reason: 'x', byName: 'Μάνος Ρήγας' };
		expect(staffAccountLine(cardOf({ ban }), 'el')).toBe(
			'Αποκλεισμένος λογαριασμός 20/12/2026 · Μάνος Ρήγας'
		);
	});

	it('the contact: whole, the second email only when it is another', () => {
		const rows = staffDoctorContactRows(cardOf(), 'el');
		expect(rows.map(({ id, copy, href }) => [id, copy, href])).toEqual([
			['phone', '+306977654321', 'tel:+306977654321'],
			['email', 'nikos.alexiou@example.gr', 'mailto:nikos.alexiou@example.gr'],
			['notification-email', 'iatreio@example.gr', 'mailto:iatreio@example.gr'],
			['tax-number', '098765432', null]
		]);
		const same = cardOf({ notificationEmail: 'Nikos.Alexiou@example.gr', phone: null });
		expect(staffDoctorContactRows(same, 'el').map((row) => row.id)).toEqual([
			'phone',
			'email',
			'tax-number'
		]);
		expect(staffDoctorContactRows(same, 'el')[0]).toMatchObject({ value: null, copy: null });
	});

	it('a session that ended has no words of the card’s: the frame goes to the sign-in', () => {
		expect(staffDoctorFailureMessage('session', 'el')).toBeNull();
		expect(staffDoctorFailureMessage('conflict', 'el')).toContain('Κάποιος άλλος');
		expect(staffDoctorFailureMessage('forbidden', 'el')).toBe(
			'Η ενέργεια δεν έγινε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.'
		);
		expect(staffDoctorFailureMessage('own-account', 'el')).toContain('ο δικός σας λογαριασμός');
		expect(staffDoctorFailureMessage('team-member', 'el')).toContain('Αφαιρέστε το πρώτα');
		expect(staffDoctorFailureMessage('team-admin', 'el')).toContain('μόνο ένας admin');
	});
});
