import { describe, expect, it } from 'vitest';
import {
	mapTillCustomer,
	mapTillCustomerCard,
	mapTillCustomerRestored,
	mapTillCustomersPage,
	mapTillCustomerWritten,
	mapTillLookup,
	mapTillPatientLinks,
	mapTillRegistryCheck,
	mergeTillCustomers,
	tillEmailMask,
	tillTaxTail,
	toTillCustomerCreateBody,
	toTillCustomerUpdateBody
} from './map';

/* Wave 6.2 · screen 118 «Πελατολόγιο» (D-W62-40 … 49; card w62-w4). Made-up businesses, ids and synthetic tax numbers only. */

const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;

/** One row as the contract writes it (`ErpTraderListItemView`, `w62-b4` §5). */
const row = (n: number, patch: Record<string, unknown> = {}) => ({
	id: id(n),
	patientId: null,
	name: 'Φαρμακευτική Αττικής Α.Ε.',
	taxNumberMasked: '•••••0152',
	country: 'GR',
	type: 'customer',
	vatCategory: 'standard',
	address: 'Σταδίου 40',
	jobTitle: 'Παροχή υπηρεσιών',
	postalCode: '10564',
	city: 'Αθήνα',
	taxOffice: 'ΔΟΥ Α ΑΘΗΝΩΝ',
	phoneNumber: '2100000000',
	isValidated: true,
	validationSource: 'GSIS',
	validatedAt: '2026-09-05T10:00:00.000Z',
	archivedAt: null,
	lastUsedAt: '2026-11-14T10:00:00.000Z',
	createdAt: '2026-12-04T10:00:00.000Z',
	updatedAt: '2026-12-04T10:00:00.000Z',
	invoiceCount: 3,
	lastInvoiceAt: '2026-11-14T10:00:00.000Z',
	...patch
});

describe('🔴 D-W62-40 · D-W62-48 · one business as FACTS', () => {
	it('D-W62-48: field by field — the id, the name, the four last of the mask, the country, the city, whether a patient, where it was checked, the invoices and the latest; nothing else of the answer', () => {
		expect(mapTillCustomer(row(1))).toEqual({
			id: id(1),
			name: 'Φαρμακευτική Αττικής Α.Ε.',
			taxTail: '0152',
			country: 'GR',
			city: 'Αθήνα',
			patient: false,
			check: 'registry',
			invoices: 3,
			lastInvoiceAt: '2026-11-14T10:00:00.000Z',
			archivedAt: null
		});
		expect(
			mapTillCustomer(
				row(2, {
					name: '  MedTech Diagnostik GmbH ',
					country: 'de',
					taxNumberMasked: '•••••9b01',
					city: 'München',
					validationSource: 'VIES',
					invoiceCount: 0,
					lastInvoiceAt: null
				})
			)
		).toMatchObject({
			name: 'MedTech Diagnostik GmbH',
			country: 'DE',
			taxTail: '9B01',
			check: 'vies',
			invoices: 0,
			lastInvoiceAt: null
		});
		expect(mapTillCustomer(row(3, { patientId: id(9) }))?.patient).toBe(true);
		expect(
			mapTillCustomer(row(4, { isValidated: false, validationSource: null, validatedAt: null }))
				?.check
		).toBe('none');
		expect(mapTillCustomer(row(5, { archivedAt: '2026-08-06T10:00:00.000Z' }))?.archivedAt).toBe(
			'2026-08-06T10:00:00.000Z'
		);
	});

	it('🔴 D-W62-40 · U-169 (negative, planted): a WHOLE tax number never reaches the page — a `taxNumber` is never read, a mask that holds more than four keeps only its four last', () => {
		const planted = row(6, { taxNumber: '094123456', taxNumberMasked: '094123456' });
		const facts = mapTillCustomer(planted);
		expect(facts?.taxTail).toBe('3456');
		expect(JSON.stringify(facts)).not.toContain('094123456');
		expect(JSON.stringify(facts)).not.toContain('0941');
		expect(Object.keys(facts ?? {})).not.toContain('taxNumber');
		expect(tillTaxTail('EL 094 123 456')).toBe('3456');
		expect(tillTaxTail('•••••')).toBe('');
		expect(tillTaxTail('<b>12</b>')).toBe('B12B');
		expect(tillTaxTail(null)).toBe('');
		expect(tillTaxTail(94123456)).toBe('');
	});

	it('U-65.6 (negative): without an id of the server’s or a name it is none; a count that is not a whole number from 0 is 0; a latest only with an invoice; an unreadable country is the domestic one', () => {
		expect(mapTillCustomer(row(1, { id: 'x' }))).toBeNull();
		expect(mapTillCustomer(row(1, { name: '   ' }))).toBeNull();
		expect(mapTillCustomer(row(1, { name: 'α'.repeat(256) }))).toBeNull();
		expect(mapTillCustomer(null)).toBeNull();
		expect(mapTillCustomer([row(1)])).toBeNull();
		expect(mapTillCustomer(row(1, { invoiceCount: -1 }))).toMatchObject({
			invoices: 0,
			lastInvoiceAt: null
		});
		expect(mapTillCustomer(row(1, { invoiceCount: 2.5 }))?.invoices).toBe(0);
		expect(mapTillCustomer(row(1, { lastInvoiceAt: 'yesterday' }))?.lastInvoiceAt).toBeNull();
		expect(mapTillCustomer(row(1, { country: 'Greece' }))?.country).toBe('GR');
		expect(mapTillCustomer(row(1, { country: null }))?.country).toBe('GR');
		expect(mapTillCustomer(row(1, { city: '' }))?.city).toBeNull();
		expect(mapTillCustomer(row(1, { patientId: 'x' }))?.patient).toBe(false);
		// The server's words stay text: a name with markup is that name, never anything else.
		expect(mapTillCustomer(row(1, { name: '<img src=x onerror=alert(1)>' }))?.name).toBe(
			'<img src=x onerror=alert(1)>'
		);
	});
});

describe('🔴 D-W62-41 / 42 / 48 · a page of businesses', () => {
	it('the rows in the server’s order, at most the rows asked, each once, a broken row none; the counts of the whole filter and of the archived', () => {
		const page = mapTillCustomersPage(
			{
				items: [row(1), row(2), row(1), row(3, { id: 'broken' }), row(4)] as never,
				total: 8,
				archivedTotal: 2,
				limit: 50,
				offset: 0
			},
			3
		);
		expect(page.items.map((item) => item.id)).toEqual([id(1), id(2)]);
		expect(page).toMatchObject({ total: 8, archivedTotal: 2, offset: 0 });
	});

	it('(negative) a broken answer is an empty page: no rows, counts 0 — never fewer in the count than the rows read', () => {
		expect(mapTillCustomersPage(null, 50)).toEqual({
			items: [],
			total: 0,
			archivedTotal: 0,
			offset: 0
		});
		expect(
			mapTillCustomersPage(
				{ items: [row(1)], total: -3, archivedTotal: 'x', limit: 50, offset: 0 } as never,
				50
			)
		).toMatchObject({ total: 1, archivedTotal: 0 });
	});

	it('the businesses read so far and the next page: an id already there not twice', () => {
		const first = mapTillCustomersPage({ items: [row(1), row(2)] } as never, 50).items;
		const next = mapTillCustomersPage({ items: [row(2), row(3)] } as never, 50).items;
		expect(mergeTillCustomers(first, next).map((item) => item.id)).toEqual([id(1), id(2), id(3)]);
	});

	it('🔴 D-W62-42: «Επαναφορά» keeps only the name of its answer', () => {
		expect(mapTillCustomerRestored(row(7, { name: 'Δομική Κατασκευαστική Α.Ε.' }) as never)).toBe(
			'Δομική Κατασκευαστική Α.Ε.'
		);
		expect(mapTillCustomerRestored(null)).toBeNull();
	});
});

/* Wave 6.2 · screen 119 «Ο πελάτης» (D-W62-50 … 55; card w62-w5; `w62-b5` §2). Made-up businesses, `example.test` emails. */

const doc = (n: number, patch: Record<string, unknown> = {}) => ({
	id: id(100 + n),
	abbreviation: 'ΤΠΥ',
	number: n,
	myDataType: '2.1',
	state: 'ISSUED',
	issuedAt: `2026-1${n % 2}-0${(n % 9) + 1}T10:00:00.000Z`,
	totalAmountInCents: 5000,
	creditOf: null,
	...patch
});

/** The card as the contract writes it (`ErpTraderCardView`). */
const cardView = (patch: Record<string, unknown> = {}) => ({
	...row(2, {
		name: 'Ασφαλιστική Ένωση Υγείας Α.Ε.',
		taxNumberMasked: '•••••3307',
		city: 'Μαρούσι'
	}),
	emailMasked: 'l***o@example.test',
	invoices: {
		invoiceCount: 6,
		totalAmountInCents: 30000,
		firstInvoiceAt: '2026-01-08T10:00:00.000Z',
		lastInvoiceAt: '2026-10-20T10:00:00.000Z',
		documentCount: 7,
		recent: [
			doc(7),
			doc(1, {
				abbreviation: 'ΠΤΥ',
				myDataType: '5.2',
				state: 'CREDIT',
				creditOf: { abbreviation: 'ΤΠΥ', number: 6 }
			}),
			doc(6, { state: 'CANCELLED_BY_CREDIT' }),
			doc(5),
			doc(4)
		]
	},
	...patch
});

describe('🔴 D-W62-55 · D-W62-50 · one business’s card field by field (screen 119)', () => {
	it('🔴 D-W62-55: its details, its email masked, where and when it was checked, and its invoices with the five latest in their states', () => {
		const card = mapTillCustomerCard(cardView());
		expect(card).toMatchObject({
			id: id(2),
			name: 'Ασφαλιστική Ένωση Υγείας Α.Ε.',
			taxTail: '3307',
			country: 'GR',
			address: 'Σταδίου 40',
			postalCode: '10564',
			city: 'Μαρούσι',
			taxOffice: 'ΔΟΥ Α ΑΘΗΝΩΝ',
			activity: 'Παροχή υπηρεσιών',
			phone: '2100000000',
			emailMasked: 'l***o@example.test',
			check: 'registry',
			checkedAt: '2026-09-05T10:00:00.000Z',
			patientId: null,
			archivedAt: null
		});
		expect(card?.invoices).toMatchObject({
			count: 6,
			totalCents: 30000,
			firstAt: '2026-01-08T10:00:00.000Z',
			lastAt: '2026-10-20T10:00:00.000Z',
			documents: 7
		});
		expect(
			card?.invoices.recent.map((entry) => [entry.label, entry.state, entry.creditOf])
		).toEqual([
			['ΤΠΥ 7', 'issued', null],
			['ΠΤΥ 1', 'credit', 'ΤΠΥ 6'],
			['ΤΠΥ 6', 'cancelled', null],
			['ΤΠΥ 5', 'issued', null],
			['ΤΠΥ 4', 'issued', null]
		]);
		// Typed by hand: no day of a check; an archived one keeps its day; a patient by its server id.
		expect(
			mapTillCustomerCard(
				cardView({
					isValidated: false,
					validationSource: null,
					archivedAt: '2026-11-01T10:00:00.000Z',
					patientId: id(90)
				})
			)
		).toMatchObject({
			check: 'none',
			checkedAt: null,
			archivedAt: '2026-11-01T10:00:00.000Z',
			patientId: id(90)
		});
	});

	it('🔴 U-169 (negative, planted): a whole email or a whole tax number in the answer never reaches the page', () => {
		const card = mapTillCustomerCard(
			cardView({
				taxNumber: '094123307',
				taxNumberMasked: '094123307',
				email: 'logistirio@example.test',
				emailMasked: 'logistirio@example.test'
			})
		);
		expect(card?.taxTail).toBe('3307');
		expect(card?.emailMasked).toBe('l***o@example.test');
		const kept = JSON.stringify(card);
		expect(kept).not.toContain('094123');
		expect(kept).not.toContain('logistirio');
		expect(tillEmailMask('a@example.test')).toBe('a***@example.test');
		expect(tillEmailMask('l***o@example.test')).toBe('l***o@example.test');
		for (const value of ['', 'no-at', '@example.test', 'a@', 'a b@example.test', 42, null]) {
			expect(tillEmailMask(value), String(value)).toBeNull();
		}
	});

	it('🔴 U-65.6 (negative): a broken card is none; a broken document, a sixth, the same one twice, a negative count are left out', () => {
		expect(mapTillCustomerCard(null)).toBeNull();
		expect(mapTillCustomerCard(cardView({ id: 'x' }))).toBeNull();
		expect(mapTillCustomerCard(cardView({ name: '' }))).toBeNull();
		const card = mapTillCustomerCard(
			cardView({
				invoices: {
					invoiceCount: -1,
					totalAmountInCents: 2.5,
					firstInvoiceAt: 'not a day',
					lastInvoiceAt: null,
					documentCount: 1,
					recent: [
						doc(1),
						doc(1),
						doc(2, { state: 'PAID' }),
						doc(3, { number: -1 }),
						doc(4, { issuedAt: 'x' }),
						doc(5),
						doc(6),
						doc(7),
						doc(8),
						doc(9)
					]
				}
			})
		);
		expect(card?.invoices.count).toBe(0);
		expect(card?.invoices.totalCents).toBe(0);
		expect(card?.invoices.firstAt).toBeNull();
		expect(card?.invoices.recent.map((entry) => entry.label)).toEqual([
			'ΤΠΥ 1',
			'ΤΠΥ 5',
			'ΤΠΥ 6',
			'ΤΠΥ 7',
			'ΤΠΥ 8'
		]);
		expect(card?.invoices.documents).toBe(5);
		// Markup stays words.
		expect(mapTillCustomerCard(cardView({ name: '<img src=x onerror=alert(1)>' }))?.name).toBe(
			'<img src=x onerror=alert(1)>'
		);
	});
});

describe('🔴 D-W64-A5 · D-W64-A7 · the card’s invoices are the business’s list (screen 139, card w64-w10)', () => {
	it('🔴 D-W64-A5 (U-309): a refused one and a card that runs keep their state, each row its way of payment, and the list’s own `summary` rides with the card', () => {
		const card = mapTillCustomerCard(
			cardView({
				invoices: {
					...cardView().invoices,
					recent: [
						doc(9, { state: 'REJECTED', paymentMethod: 'pos' }),
						doc(8, { state: 'IN_PROGRESS', paymentMethod: 'pos' }),
						doc(7, { paymentMethod: 'deposit' }),
						doc(6, { paymentMethod: 'not-a-way' }),
						doc(5)
					],
					summary: {
						count: 7,
						takingsInCents: 36000,
						creditsInCents: 6000,
						netInCents: 30000,
						salesCount: 6,
						creditCount: 1
					}
				}
			})
		);
		expect(card?.invoices.recent.map((entry) => [entry.label, entry.state, entry.method])).toEqual([
			['ΤΠΥ 9', 'rejected', 'pos'],
			['ΤΠΥ 8', 'progress', 'pos'],
			['ΤΠΥ 7', 'issued', 'deposit'],
			['ΤΠΥ 6', 'issued', null],
			['ΤΠΥ 5', 'issued', null]
		]);
		expect(card?.invoices.summary).toEqual({
			count: 7,
			takingsInCents: 36000,
			creditsInCents: 6000,
			netInCents: 30000,
			salesCount: 6,
			creditCount: 1
		});
		// An answer without it: none (the head says «Κανένα τιμολόγιο ακόμη», never a count of the rows).
		expect(mapTillCustomerCard(cardView())?.invoices.summary).toBeNull();
	});
});

describe('🔴 D-W62-52 · the registry’s check (screen 119)', () => {
	const check = (patch: Record<string, unknown> = {}) => ({
		outcome: 'CHANGED',
		provider: 'GSIS',
		checkedAt: '2026-12-04T10:40:00.000Z',
		errorCode: null,
		changes: [{ field: 'address', current: 'Σταδίου 40', registry: 'Μεσογείων 230' }],
		registry: {
			name: 'Φαρμακευτική Αττικής Α.Ε.',
			taxOffice: 'ΔΟΥ ΦΑΕ ΑΘΗΝΩΝ',
			address: 'Μεσογείων 230',
			postalCode: '10564',
			city: 'Αθήνα',
			jobTitle: 'Χονδρικό εμπόριο φαρμάκων'
		},
		receiptId: id(241),
		receiptExpiresAt: '2026-12-04T10:55:00.000Z',
		trader: row(1),
		...patch
	});

	it('🔴 D-W62-52: «άλλαξαν» with each field, the registry’s details and the receipt; the same, not found, no answer without them', () => {
		expect(mapTillRegistryCheck(check())).toEqual({
			outcome: 'changed',
			provider: 'registry',
			checkedAt: '2026-12-04T10:40:00.000Z',
			changes: [{ field: 'address', current: 'Σταδίου 40', registry: 'Μεσογείων 230' }],
			registry: {
				name: 'Φαρμακευτική Αττικής Α.Ε.',
				taxOffice: 'ΔΟΥ ΦΑΕ ΑΘΗΝΩΝ',
				address: 'Μεσογείων 230',
				postalCode: '10564',
				city: 'Αθήνα',
				activity: 'Χονδρικό εμπόριο φαρμάκων'
			},
			receiptId: id(241)
		});
		expect(
			mapTillRegistryCheck(check({ outcome: 'SAME', changes: [], receiptId: null }))
		).toMatchObject({
			outcome: 'same',
			changes: [],
			registry: null,
			receiptId: null
		});
		expect(mapTillRegistryCheck(check({ outcome: 'NOT_FOUND', provider: 'VIES' }))).toMatchObject({
			outcome: 'not-found',
			provider: 'vies',
			receiptId: null
		});
		expect(
			mapTillRegistryCheck(check({ outcome: 'UNAVAILABLE', errorCode: 'CREDENTIALS_MISSING' }))
		).toMatchObject({
			outcome: 'unavailable'
		});
	});

	it('(negative) an unknown outcome, a change without a receipt, a field the page cannot name or a receipt that is no id write nothing', () => {
		expect(mapTillRegistryCheck(check({ outcome: 'MAYBE' }))?.outcome).toBe('unavailable');
		expect(mapTillRegistryCheck(check({ receiptId: 'x' }))?.outcome).toBe('unavailable');
		expect(
			mapTillRegistryCheck(
				check({
					changes: [
						{ field: 'taxNumber', current: '1', registry: '2' },
						{ field: 'address', current: 'a', registry: '' }
					]
				})
			)?.changes
		).toEqual([]);
		expect(mapTillRegistryCheck(null)).toBeNull();
	});
});

describe('🔴 D-W62-53 · D-W62-5C · links, the lookup, what a write sends (screen 119)', () => {
	it('🔴 D-W62-53: the links of the doctor’s patients, each patient once, a broken row none', () => {
		expect(
			mapTillPatientLinks({
				items: [
					{ patientId: id(90), traderId: id(3), name: 'Αθανάσιος Δήμου' },
					{ patientId: id(90), traderId: id(4), name: 'Δεύτερη' },
					{ patientId: 'x', traderId: id(5), name: 'Κακή' },
					{ patientId: id(91), traderId: id(6), name: '' }
				]
			})
		).toEqual([{ patientId: id(90), traderId: id(3), name: 'Αθανάσιος Δήμου' }]);
		expect(mapTillPatientLinks(null)).toEqual([]);
	});

	it('🔴 D-W62-5C: found with its details (never the number it repeats), not found, no answer — 🔴 D-W62-A3 (card w62-w10): with its receipt, none without one', () => {
		const answer = {
			success: true,
			provider: 'GSIS',
			checkedAt: '2026-12-04T10:40:00.000Z',
			receiptId: id(250),
			trader: {
				isValidated: true,
				country: 'GR',
				taxNumber: '801234418',
				name: 'Ιατρικά Εργαλεία Νότου Ι.Κ.Ε.',
				address: 'Λεωφ. Συγγρού 120',
				postalCode: '11745',
				city: 'Αθήνα',
				taxOffice: 'ΚΕΦΟΔΕ Αττικής',
				jobTitle: 'Χονδρικό εμπόριο ιατρικών ειδών'
			}
		};
		const found = mapTillLookup(answer);
		expect(found).toMatchObject({ kind: 'found', provider: 'registry', receiptId: id(250) });
		expect(JSON.stringify(found)).not.toContain('801234418');
		// D-W62-A3 (negative): a found answer without a receipt (or with one that is no id) could save nothing.
		expect(mapTillLookup({ ...answer, receiptId: null })).toEqual({ kind: 'down' });
		expect(mapTillLookup({ ...answer, receiptId: 'x' })).toEqual({ kind: 'down' });
		for (const code of ['TAX_NUMBER_NOT_FOUND', 'INACTIVE_TAX_NUMBER', 'INVALID_VAT_NUMBER']) {
			expect(
				mapTillLookup({
					success: false,
					provider: 'GSIS',
					errorCode: code,
					trader: { isValidated: false }
				})
			).toEqual({
				kind: 'not-found'
			});
		}
		for (const code of [
			'CREDENTIALS_MISSING',
			'SERVICE_UNAVAILABLE',
			'SERVER_CONNECTION_ERROR',
			'x'
		]) {
			expect(
				mapTillLookup({
					success: false,
					provider: 'GSIS',
					errorCode: code,
					trader: { isValidated: false }
				})
			).toEqual({
				kind: 'down'
			});
		}
		expect(
			mapTillLookup({ success: true, provider: 'GSIS', trader: { isValidated: true } })
		).toEqual({ kind: 'down' });
		expect(mapTillLookup(null)).toEqual({ kind: 'down' });
	});

	it('🔴 D-W62-50 … 53: a change sends ONLY what changed, in the contract’s words — never the tax number or the country', () => {
		expect(toTillCustomerUpdateBody({ phone: '2106901200', email: null })).toEqual({
			phoneNumber: '2106901200',
			email: null
		});
		expect(toTillCustomerUpdateBody({ patientId: null })).toEqual({ patientId: null });
		expect(toTillCustomerUpdateBody({ name: 'Α', activity: null, taxOffice: 'ΔΟΥ' })).toEqual({
			name: 'Α',
			jobTitle: null,
			taxOffice: 'ΔΟΥ'
		});
		expect(toTillCustomerUpdateBody({})).toEqual({});
		const created = toTillCustomerCreateBody({
			country: 'GR',
			taxNumber: '801234418',
			name: 'Α',
			address: 'Β',
			postalCode: '11745',
			city: 'Αθήνα',
			taxOffice: null,
			activity: 'Δ'
		});
		expect(created).toEqual({
			name: 'Α',
			taxNumber: '801234418',
			country: 'GR',
			type: 'customer',
			vatCategory: 'standard',
			address: 'Β',
			postalCode: '11745',
			city: 'Αθήνα',
			jobTitle: 'Δ'
		});
		expect(created).not.toHaveProperty('tenantUserId');
		// 🔴 D-W62-AE (card w62-w10): from the registry ONLY the receipt beside the tax number — never its values.
		expect(
			toTillCustomerCreateBody({ country: 'GR', taxNumber: '801234418', receiptId: id(250) })
		).toEqual({
			taxNumber: '801234418',
			country: 'GR',
			type: 'customer',
			vatCategory: 'standard',
			receiptId: id(250)
		});
		expect(mapTillCustomerWritten(row(1))).toEqual({
			id: id(1),
			name: 'Φαρμακευτική Αττικής Α.Ε.'
		});
		expect(mapTillCustomerWritten({ id: 'x', name: 'Α' })).toBeNull();
	});
});
