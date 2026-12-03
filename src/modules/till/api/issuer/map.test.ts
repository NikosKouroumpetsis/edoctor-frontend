import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	createTillIssuer,
	getTillIssuer,
	lookupTillIssuerRegistry,
	updateTillIssuer
} from './endpoints';
import {
	mapTillIssuer,
	mapTillRegistryLookup,
	toTillIssuerCreateBody,
	toTillIssuerUpdateBody
} from './map';
import { tillIssuerQuery } from './queries';

// A made-up root: a tax number computed by the rule (`server-rules` test data: tied to no name, never leaving localhost).
const ROOT = {
	id: '0199c000-0000-7000-8000-000000000099',
	businessName: 'Ιατρείο Παράδειγμα',
	taxNumber: '094259216',
	jobTitle: 'Καρδιολόγος',
	vatCategory: 'standard',
	telephoneNumber: '210 1234567',
	others: 'Δεν διαβάζεται',
	// D-W61-4A (card w61-w4): the contract's view names the registry's tax office — none here.
	registryTaxOffice: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z'
} as const;

function answer(status: number, body: unknown) {
	const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

/** The query's own read, as TanStack calls it (its function, never `skipToken`). */
const read = () =>
	(tillIssuerQuery().queryFn as (context: { signal?: AbortSignal }) => Promise<unknown>)({});

const sent = (fetchMock: ReturnType<typeof vi.fn>) => {
	const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
	return { url, method: init.method, body: init.body ? JSON.parse(String(init.body)) : undefined };
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('the issuer’s root of the till (wave 6.1, screen 99, D-W61-2G)', () => {
	it('🔴 D-W61-2G · U-65.6: the root field by field — no id, no `others`, no dates; an empty phone is none', () => {
		expect(mapTillIssuer(ROOT)).toEqual({
			businessName: 'Ιατρείο Παράδειγμα',
			taxNumber: '094259216',
			activity: 'Καρδιολόγος',
			regime: 'standard',
			phone: '210 1234567'
		});
		expect(mapTillIssuer({ ...ROOT, telephoneNumber: null })?.phone).toBeNull();
		expect(mapTillIssuer({ ...ROOT, telephoneNumber: '   ' })?.phone).toBeNull();
		expect(mapTillIssuer({ ...ROOT, vatCategory: 'zero' })?.regime).toBe('zero');
	});

	it('U-65.6 (negative): an answer that is no root — no name, a tax number of letters, a regime out of the list, a word past 255 — is none', () => {
		for (const broken of [
			null,
			undefined,
			[],
			'text',
			{ ...ROOT, businessName: '' },
			{ ...ROOT, taxNumber: 'EL094259216' },
			{ ...ROOT, taxNumber: '0942592160' },
			{ ...ROOT, jobTitle: 'x'.repeat(256) },
			{ ...ROOT, vatCategory: 'exempt' }
		]) {
			expect(mapTillIssuer(broken as never), JSON.stringify(broken)).toBeNull();
		}
		expect(mapTillIssuer({ ...ROOT, telephoneNumber: '1'.repeat(33) })?.phone).toBeNull();
	});

	it('🔴 D-W61-22: the first write is whole, in the contract’s words (an empty phone `null`); a later one names only what changed — never `others`, never a `tenantUserId`', () => {
		expect(
			toTillIssuerCreateBody({
				businessName: 'Ιατρείο Παράδειγμα',
				taxNumber: '094259216',
				activity: 'Καρδιολόγος',
				regime: 'reduced',
				phone: null
			})
		).toEqual({
			businessName: 'Ιατρείο Παράδειγμα',
			taxNumber: '094259216',
			jobTitle: 'Καρδιολόγος',
			vatCategory: 'reduced',
			telephoneNumber: null
		});
		expect(toTillIssuerUpdateBody({ activity: 'Παθολόγος' })).toEqual({ jobTitle: 'Παθολόγος' });
		expect(toTillIssuerUpdateBody({ phone: null })).toEqual({ telephoneNumber: null });
		expect(toTillIssuerUpdateBody({ phone: '' })).toEqual({ telephoneNumber: null });
		expect(toTillIssuerUpdateBody({ regime: 'zero', taxNumber: '094259216' })).toEqual({
			taxNumber: '094259216',
			vatCategory: 'zero'
		});
		expect(toTillIssuerUpdateBody({})).toEqual({});
	});

	it('🔴 D-W61-2G (the orchestrator’s measure, 27/11 19:58): «none yet» is the server’s 200 with `data: null` — the page’s first time, not a failure', async () => {
		const fetchMock = answer(200, {
			status: 'success',
			message: 'ERP issuer not configured',
			data: null
		});
		await expect(getTillIssuer()).resolves.toBeNull();
		expect(sent(fetchMock)).toMatchObject({ method: 'GET' });
		expect(sent(fetchMock).url).toMatch(/\/erp-issuer\/issuer$/u);
		answer(200, { status: 'success', message: '', data: null });
		await expect(read()).resolves.toBeNull();
	});

	it('(negative) an answer that is no root is a failed read; a real 404 or a 5xx stays a failure («Δοκιμάστε ξανά»)', async () => {
		answer(200, { status: 'success', message: '', data: { businessName: 'x' } });
		await expect(getTillIssuer()).resolves.toBeUndefined();
		answer(200, { status: 'success', message: '', data: { businessName: 'x' } });
		await expect(read()).rejects.toThrow(ApiError);
		answer(404, { errorCode: 'EC404', errorMessage: 'Not found' });
		await expect(getTillIssuer()).rejects.toMatchObject({ status: 404 });
		answer(503, {});
		await expect(getTillIssuer()).rejects.toMatchObject({ status: 503 });
	});

	it('🔴 D-W61-22: `POST` the first time, `PATCH` with only what changed — each answers the root as the server keeps it', async () => {
		const created = answer(201, { status: 'success', message: '', data: ROOT });
		await expect(
			createTillIssuer({
				businessName: 'Ιατρείο Παράδειγμα',
				taxNumber: '094259216',
				activity: 'Καρδιολόγος',
				regime: 'standard',
				phone: '210 1234567'
			})
		).resolves.toMatchObject({ taxNumber: '094259216' });
		expect(sent(created)).toMatchObject({
			method: 'POST',
			body: {
				businessName: 'Ιατρείο Παράδειγμα',
				taxNumber: '094259216',
				jobTitle: 'Καρδιολόγος',
				vatCategory: 'standard',
				telephoneNumber: '210 1234567'
			}
		});
		const changed = answer(200, { status: 'success', message: '', data: ROOT });
		await updateTillIssuer({ businessName: 'Νέα επωνυμία' });
		expect(sent(changed)).toEqual({
			url: expect.stringMatching(/\/erp-issuer\/issuer$/u),
			method: 'PATCH',
			body: { businessName: 'Νέα επωνυμία' }
		});
	});

	it('the query is personal, read each time its page opens, never by a focus, and asks no more after an answer that is a refusal', () => {
		const options = tillIssuerQuery();
		expect(options.queryKey).toEqual(['till', 'issuer']);
		expect(options.meta).toMatchObject({ personal: true });
		expect(options.staleTime).toBe(0);
		expect(options.refetchOnWindowFocus).toBe(false);
		const retry = options.retry as (failures: number, error: unknown) => boolean;
		expect(retry(0, new ApiError('x', 403, '/erp-issuer/issuer'))).toBe(false);
		expect(retry(0, new ApiError('x', 401, '/erp-issuer/issuer'))).toBe(false);
		expect(retry(0, new ApiError('x', 503, '/erp-issuer/issuer'))).toBe(true);
		expect(retry(1, new ApiError('x', 503, '/erp-issuer/issuer'))).toBe(false);
	});
});

describe('the AADE registry for the issuer (wave 6.1, screen 101 · 99, D-W61-46, D-W61-47)', () => {
	const LOOKED = { country: 'GR', taxNumber: '094259216', isValidated: true } as const;

	it('🔴 D-W61-47: the registry’s tax office is a fact of the root only when the server keeps one; it goes in a write only when given', () => {
		expect(mapTillIssuer({ ...ROOT, registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ' })?.registryTaxOffice).toBe(
			'Α΄ ΠΕΙΡΑΙΑ'
		);
		expect(mapTillIssuer(ROOT)).not.toHaveProperty('registryTaxOffice');
		expect(mapTillIssuer({ ...ROOT, registryTaxOffice: 'x'.repeat(256) })).not.toHaveProperty(
			'registryTaxOffice'
		);
		expect(
			toTillIssuerCreateBody({
				businessName: 'Ιατρείο',
				taxNumber: '094259216',
				activity: 'Καρδιολόγος',
				regime: 'standard',
				phone: null,
				registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ'
			})
		).toMatchObject({ registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ' });
		expect(toTillIssuerUpdateBody({ registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ' })).toEqual({
			registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ'
		});
		expect(toTillIssuerUpdateBody({ activity: 'x' })).not.toHaveProperty('registryTaxOffice');
	});

	it('🔴 D-W61-46: a found business by its words within their bounds; each code of the server to its closed outcome', () => {
		expect(
			mapTillRegistryLookup({
				success: true,
				provider: 'GSIS',
				checkedAt: '2026-11-28T08:00:00.000Z',
				trader: {
					...LOOKED,
					name: 'ΙΑΤΡΕΙΟ ΔΟΚΙΜΗΣ',
					jobTitle: 'ΔΡΑΣΤΗΡΙΟΤΗΤΕΣ ΙΑΤΡΩΝ',
					taxOffice: 'Α΄ ΠΕΙΡΑΙΑ',
					address: 'ΚΑΡΑΪΣΚΟΥ 74'
				}
			})
		).toEqual({
			kind: 'found',
			businessName: 'ΙΑΤΡΕΙΟ ΔΟΚΙΜΗΣ',
			activity: 'ΔΡΑΣΤΗΡΙΟΤΗΤΕΣ ΙΑΤΡΩΝ',
			taxOffice: 'Α΄ ΠΕΙΡΑΙΑ'
		});
		const failed = (errorCode: string) =>
			mapTillRegistryLookup({
				success: false,
				provider: 'GSIS',
				errorCode,
				errorMessage: 'the server’s words, never shown',
				trader: { isValidated: false }
			} as never).kind;
		expect(failed('CREDENTIALS_MISSING')).toBe('missing');
		expect(failed('CREDENTIALS_REFUSED')).toBe('refused');
		expect(failed('TAX_NUMBER_NOT_FOUND')).toBe('not-found');
		expect(failed('INACTIVE_TAX_NUMBER')).toBe('not-found');
		for (const code of [
			'SERVICE_UNAVAILABLE',
			'SERVER_CONNECTION_ERROR',
			'SERVER_THROWN_ERROR',
			'UNKNOWN_ERROR',
			'toString',
			'credentials_missing'
		]) {
			expect(failed(code), code).toBe('unavailable');
		}
	});

	it('U-65.6 (negative): a found business with neither name nor activity, a word past 255, a broken answer — of no use', () => {
		const found = (trader: Record<string, unknown>) =>
			mapTillRegistryLookup({
				success: true,
				provider: 'GSIS',
				checkedAt: 'x',
				trader: { ...LOOKED, ...trader }
			} as never);
		expect(found({ taxOffice: 'Α΄ ΠΕΙΡΑΙΑ' })).toEqual({ kind: 'unavailable' });
		expect(found({ name: 'x'.repeat(256), jobTitle: 'Δραστηριότητα' })).toEqual({
			kind: 'found',
			businessName: null,
			activity: 'Δραστηριότητα',
			taxOffice: null
		});
		for (const broken of [null, undefined, [], 'text', { success: 'yes' }]) {
			expect(mapTillRegistryLookup(broken as never), JSON.stringify(broken)).toEqual({
				kind: 'unavailable'
			});
		}
	});

	it('🔴 D-W61-46: `POST /erp-issuer/issuer/actions/registry-lookup` with the tax number alone; nothing else is sent', async () => {
		const fetchMock = answer(200, {
			status: 'success',
			message: '',
			data: { success: false, provider: 'GSIS', errorCode: 'CREDENTIALS_MISSING', trader: {} }
		});
		await expect(lookupTillIssuerRegistry('094259216')).resolves.toEqual({ kind: 'missing' });
		expect(sent(fetchMock)).toMatchObject({ method: 'POST', body: { taxNumber: '094259216' } });
		expect(sent(fetchMock).url).toMatch(/\/erp-issuer\/issuer\/actions\/registry-lookup$/u);
	});
});
