import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { mapStaffSmsLedgerPage, mapStaffSmsPackages, readStaffPackagesFailure } from '.';
import {
	samplePackage,
	samplePackageId,
	samplePackages,
	sampleSmsId,
	sampleSmsLine
} from './packages.sample';

describe('backoffice/api/packages (wave 7.2 · screen 148, U-65.6)', () => {
	it('reads every package, newest first, with who gave it, who took it back and the note', () => {
		const packages = mapStaffSmsPackages(samplePackages());
		expect(packages?.map((entry) => entry.id)).toEqual([2, 1, 4, 3, 5].map(samplePackageId));
		expect(packages?.[0]).toEqual({
			id: samplePackageId(2),
			units: 1000,
			remaining: 1000,
			grantedAt: '2026-12-01T09:00:00.000Z',
			expiresAt: null,
			revokedAt: null,
			note: 'Δώρο εγγραφής',
			grantedByName: 'Ελένη Παππά',
			revokedByName: null
		});
		expect(packages?.[2].revokedByName).toBe('Μάνος Ρήγας');
	});

	it('🔴 (negative) one package the page cannot read makes the whole answer a failed one: the balance would be a wrong number', () => {
		for (const broken of [
			{ units: '500' },
			{ remainingUnits: -1 },
			{ expiresAt: 'soon' },
			{ revokedAt: '2025-02-06' },
			{ grantedAt: null },
			{ id: 'x' }
		]) {
			expect(mapStaffSmsPackages([samplePackage(1), samplePackage(2, broken)])).toBeNull();
		}
		expect(mapStaffSmsPackages({ items: [] })).toBeNull();
		expect(mapStaffSmsPackages([])).toEqual([]);
	});

	it('🔴 U-169: a line’s recipient only as the server hides it; the provider’s words of a failure never reach the page', () => {
		const page = mapStaffSmsLedgerPage({
			items: [
				sampleSmsLine(1, { recipientMasked: '+306912345678' }),
				sampleSmsLine(2, { status: 'SKIPPED', error: 'NO_SMS_UNITS' }),
				sampleSmsLine(3, { status: 'FAILED', error: 'provider said 6912345678' }),
				sampleSmsLine(4, { status: 'SKIPPED', error: 'TEMPLATE_RENDER_FAILED' }),
				sampleSmsLine(5, { status: 'QUEUED' }),
				sampleSmsLine(6, { templateKey: 'SOMETHING_NEW' })
			],
			nextCursor: 'abc_-1'
		});
		expect(page?.items.map((line) => [line.id, line.recipient, line.reason])).toEqual([
			[sampleSmsId(1), null, null],
			[sampleSmsId(2), '***78', 'NO_SMS_UNITS'],
			[sampleSmsId(3), '***78', null],
			[sampleSmsId(4), '***78', null],
			[sampleSmsId(6), '***78', null]
		]);
		expect(page?.items.at(-1)?.template).toBeNull();
		expect(page?.nextCursor).toBe('abc_-1');
		expect(mapStaffSmsLedgerPage({ items: [], nextCursor: 'a b' })?.nextCursor).toBeNull();
		expect(mapStaffSmsLedgerPage([])).toBeNull();
	});

	it('🔴 the two 409 of a reservation are told apart by the word at the end of the message', () => {
		const refused = (message: string) =>
			readStaffPackagesFailure(new ApiError(message, 409, '/x', 'EC415'));
		expect(refused('Already exist: IDEMPOTENCY_IN_PROGRESS')).toBe('in-progress');
		expect(refused('Already exist: IDEMPOTENCY_KEY_REUSED')).toBe('key-reused');
		expect(refused('Already exist')).toBe('conflict');
	});

	it('reads a refusal by its status', () => {
		const refused = (status: number) => readStaffPackagesFailure(new ApiError('x', status, '/x'));
		expect([401, 403, 404, 409, 422, 429, 503, 0].map(refused)).toEqual([
			'session',
			'forbidden',
			'gone',
			'conflict',
			'invalid',
			'rate-limited',
			'unknown',
			'unknown'
		]);
	});
});
