import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { readTillFromServicesFailure } from '$modules/till/api/failure';
import { createTillItemsFromServices } from './endpoints';
import { mapTillItemsFromServices, toTillItemsFromServicesBody } from './map';

/*
 * Wave 6.1 · screen 106 «Από τις υπηρεσίες μου» (D-W61-90 · D-W61-95): the one write of many items — its body, its answer
 * field by field, its address and method, and its refusals in a closed list. Made-up services and items (ids of the
 * server's shape, tied to no doctor; `w61-b9` «Σχήματα» and «Κωδικοί άρνησης»).
 */

const HOLTER = '0199a0d0-0000-7000-8000-00000000c004';
const STRESS = '0199a0d0-0000-7000-8000-00000000c005';
const NEW_A = '0199a0d0-0000-7000-8000-00000000a010';
const NEW_B = '0199a0d0-0000-7000-8000-00000000a011';

/** One new item as the wire may bring it — of the contract's shape (`ErpItemListRowView`), or broken on purpose. */
const row = (id: string, description: string, extra: Record<string, unknown> = {}) => ({
	id,
	description,
	measurementUnit: 'piece',
	type: 'service',
	vatRate: 0,
	vatExemption: 7,
	netAmountInCents: 8500,
	roundingDifference: 0,
	productType: 0,
	maxSellingPriceInCents: null,
	maxSellingQuantity: null,
	netAmount: 85,
	vatAmountInCents: 0,
	vatAmount: 0,
	totalAmountInCents: 8500,
	totalAmount: 85,
	archivedAt: null,
	createdAt: '2026-11-29T05:00:00.000Z',
	updatedAt: '2026-11-29T05:00:00.000Z',
	doctorService: { id: HOLTER, title: 'Holter ρυθμού', priceInCents: 8000 },
	...extra
});

function answer(status: number, body: unknown) {
	const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const ok = (data: unknown) => ({ status: 'success', message: '', data });

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Από τις υπηρεσίες μου» — the write (wave 6.1 · screen 106, D-W61-90)', () => {
	it('🔴 D-W61-90 · U-253 · U-65.6: the body — each chosen service with its text and its final price, in order; a reason only when named; never a VAT, a type, a unit or a doctor', () => {
		const rows = [
			{ doctorServiceId: HOLTER, description: 'Holter ρυθμού 24 ωρών', totalInCents: 8500 },
			{ doctorServiceId: STRESS, description: 'Δοκιμασία κόπωσης', totalInCents: 0 }
		];
		expect(toTillItemsFromServicesBody({ rows, vatExemption: null })).toEqual({
			items: [
				{ doctorServiceId: HOLTER, description: 'Holter ρυθμού 24 ωρών', totalAmountInCents: 8500 },
				{ doctorServiceId: STRESS, description: 'Δοκιμασία κόπωσης', totalAmountInCents: 0 }
			]
		});
		const body = toTillItemsFromServicesBody({ rows, vatExemption: 27 });
		expect(body.vatExemption).toBe(27);
		for (const row of body.items) {
			expect(Object.keys(row).sort()).toEqual([
				'description',
				'doctorServiceId',
				'totalAmountInCents'
			]);
		}
		expect(Object.keys(body).sort()).toEqual(['items', 'vatExemption']);
	});

	it('🔴 D-W61-90 · U-65.6: the answer field by field, in its order — each new item once, a broken row none, markup kept as text; anything but a list none', () => {
		expect(
			mapTillItemsFromServices([
				row(NEW_A, 'Holter ρυθμού 24 ωρών'),
				row(NEW_B, '<b>Δοκιμασία</b>', {
					totalAmountInCents: 0,
					doctorService: { id: STRESS, title: 'Δοκιμασία κόπωσης', priceInCents: 7000 }
				}),
				row(NEW_A, 'twice'),
				row('not-an-id', 'x'),
				row(NEW_B, '', { id: '0199a0d0-0000-7000-8000-00000000a012' })
			] as never)
		).toEqual([
			{
				id: NEW_A,
				description: 'Holter ρυθμού 24 ωρών',
				type: 'service',
				vatRate: 0,
				article22: true,
				totalInCents: 8500,
				archivedAt: null,
				profileService: { id: HOLTER, title: 'Holter ρυθμού' }
			},
			{
				id: NEW_B,
				description: '<b>Δοκιμασία</b>',
				type: 'service',
				vatRate: 0,
				article22: true,
				totalInCents: 0,
				archivedAt: null,
				profileService: { id: STRESS, title: 'Δοκιμασία κόπωσης' }
			}
		]);
		expect(mapTillItemsFromServices(null)).toEqual([]);
		expect(mapTillItemsFromServices({} as never)).toEqual([]);
	});

	it('🔴 D-W61-90: `POST /erp-item/items/actions/from-services` with the cookies — nothing names a doctor (no `tenantUserId`); the new items read back', async () => {
		const fetchMock = answer(201, ok([row(NEW_A, 'Holter ρυθμού')]));
		const made = await createTillItemsFromServices({
			rows: [{ doctorServiceId: HOLTER, description: 'Holter ρυθμού', totalInCents: 8000 }],
			vatExemption: null
		});
		expect(made.map((item) => item.id)).toEqual([NEW_A]);
		const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		const address = new URL(url);
		expect(address.pathname.replace(/^\/api\/v1/u, '')).toBe(
			'/erp-item/items/actions/from-services'
		);
		expect(Object.fromEntries(address.searchParams)).toEqual({});
		expect(init.method).toBe('POST');
		expect(init.credentials).toBe('include');
		expect(JSON.parse(String(init.body))).toEqual({
			items: [{ doctorServiceId: HOLTER, description: 'Holter ρυθμού', totalAmountInCents: 8000 }]
		});
	});

	it('a refusal is an error of the API', async () => {
		answer(409, {
			errorCode: 'EC415',
			errorMessage: 'Already exist: ITEM_SERVICE_TAKEN: taken',
			details: { doctorServiceIds: HOLTER, count: 1 }
		});
		await expect(
			createTillItemsFromServices({
				rows: [{ doctorServiceId: HOLTER, description: 'x', totalInCents: 0 }],
				vatExemption: null
			})
		).rejects.toBeInstanceOf(ApiError);
	});
});

describe('«Από τις υπηρεσίες μου» — its refusals (D-W61-95, `w61-b9` «Κωδικοί άρνησης»)', () => {
	const refusal = (status: number, words: string) =>
		new ApiError(words, status, '/erp-item/items/actions/from-services', `EC${status}`);

	it.each([
		[409, 'Already exist: ITEM_SERVICE_TAKEN: An item already has this service.', 'changed'],
		[404, 'Not found: ITEM_SERVICE_NOT_FOUND: no such service.', 'changed'],
		[422, 'Validation Error: ITEM_EXEMPTION_NOT_ALLOWED: not here.', 'changed'],
		[422, 'Validation Error: ITEM_EXEMPTION_REQUIRED: a reason.', 'vat-regime'],
		[422, 'Validation Error: ITEM_VAT_IN_EXEMPT_REGIME: no VAT.', 'vat-regime'],
		[422, 'Validation Error: ITEM_SERVICE_TWICE: twice.', 'invalid'],
		[422, 'Validation failed fields: items', 'invalid'],
		[409, 'Conflict', 'changed'],
		[404, 'Not found', 'changed'],
		[403, 'Doctor PAYMENTS license must be active before ERP module access.', 'forbidden'],
		[429, 'Too many', 'rate-limited'],
		[401, 'Unauthorized', 'session'],
		[500, 'Internal', 'unknown']
	] as const)('🔴 D-W61-95: a %s «%s» reads «%s»', (status, words, reason) => {
		expect(readTillFromServicesFailure(refusal(status, words))).toBe(reason);
	});

	it('(negative) a code inside a sentence, under another status, or another case counts for nothing; anything but an API error is «unknown»', () => {
		expect(
			readTillFromServicesFailure(refusal(422, 'The words ITEM_EXEMPTION_REQUIRED are here.'))
		).toBe('invalid');
		expect(
			readTillFromServicesFailure(refusal(500, 'Validation Error: ITEM_EXEMPTION_REQUIRED: x'))
		).toBe('unknown');
		expect(
			readTillFromServicesFailure(refusal(422, 'Validation Error: item_exemption_required: x'))
		).toBe('invalid');
		expect(
			readTillFromServicesFailure(refusal(422, 'Validation Error: ITEM_EXEMPTION_REQUIREDX: x'))
		).toBe('invalid');
		expect(readTillFromServicesFailure(new Error('offline'))).toBe('unknown');
		expect(readTillFromServicesFailure(undefined)).toBe('unknown');
	});
});
