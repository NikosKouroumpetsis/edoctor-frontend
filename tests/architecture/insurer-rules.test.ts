// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	mapDoctorInsurerOptions,
	readDoctorInsurersFailure
} from '$modules/doctor-dashboard/api/insurers';
import {
	DOCTOR_INSURER_ID_PATTERN,
	DOCTOR_INSURER_LIMIT,
	DOCTOR_OFFICE_LIMIT
} from '$modules/doctor-dashboard/config';
import { projectRoot } from './source-scan';

/**
 * 🔴 Wave 5.3 · screen 88 (U-234, D-W53-50 … 54): the rules the web keeps for the insurers are the server's own, read
 * where they live (the backend's files, the `language-rules` way) — the shape of a catalogue id, the size of the
 * catalogue (the most a doctor picks), its two groups, the most offices of one insurer, and the marker of an id the
 * catalogue does not hold. A server that says them otherwise fails here (S-22: ask), never the client silently.
 */
const readBackend = (path: string) => readFileSync(join(projectRoot, '../backend', path), 'utf8');

const CATALOGUE_CONFIG = 'src/shared/config/insurers/index.ts';
const CATALOGUE_FILE = 'src/shared/config/insurers/catalogue.json';
const DOCTOR_CONFIG = 'src/shared/config/doctor/index.ts';
const POLICY = 'src/modules/doctor/domain/policies/insurer/Policy.ts';

const wordOf = (text: string, name: string): string | null =>
	new RegExp(`export const ${name} = '([^']+)';`, 'u').exec(text)?.[1] ?? null;
const numberOf = (text: string, name: string): number | null => {
	const match = new RegExp(`export const ${name} = (\\d+);`, 'u').exec(text);
	return match ? Number(match[1]) : null;
};

/** Ids on both sides of the server's pattern: the web's reader and pattern take exactly those the server takes. */
const ID_VECTORS = [
	'EOPYY',
	'NN_ORANGE_CROSS',
	'Y1',
	'E',
	'eopyy',
	'Eopyy',
	'1EOPYY',
	'_EOPYY',
	'EOPYY-1',
	'EOPYY ',
	' EOPYY',
	`E${'A'.repeat(39)}`,
	`E${'A'.repeat(40)}`,
	'ΕΟΠΥΥ',
	''
];

function idFindings(config: string): string[] {
	const pattern = wordOf(config, 'INSURER_ID_PATTERN');
	if (pattern === null) return [`${CATALOGUE_CONFIG}: no INSURER_ID_PATTERN`];
	const server = new RegExp(pattern);
	return ID_VECTORS.flatMap((id) => {
		const read =
			mapDoctorInsurerOptions([
				{ id, name: 'Φορέας', group: 'PRIVATE', description: null, normalized: 'φορεας' }
			])?.length === 1;
		const shaped = DOCTOR_INSURER_ID_PATTERN.test(id);
		return read === server.test(id) && shaped === server.test(id)
			? []
			: [`«${id}»: the server ${server.test(id) ? 'takes' : 'refuses'} it, the web does not agree`];
	});
}

describe('the rules of the insurers are the server’s own (wave 5.3 · screen 88)', () => {
	it('🔴 D-W53-51: the shape of a catalogue id — the mapper and the web’s pattern agree with the server on every vector', () => {
		expect(idFindings(readBackend(CATALOGUE_CONFIG))).toEqual([]);
	});

	it('🔴 D-W53-50 · D-W53-54: the catalogue’s 17 are the most a doctor picks; its two groups; its ids all of the shape', () => {
		const catalogue = JSON.parse(readBackend(CATALOGUE_FILE)) as { id: string; group: string }[];
		expect(catalogue).toHaveLength(DOCTOR_INSURER_LIMIT);
		expect([...new Set(catalogue.map((line) => line.group))]).toEqual(['PUBLIC_FUND', 'PRIVATE']);
		expect(catalogue.every((line) => DOCTOR_INSURER_ID_PATTERN.test(line.id))).toBe(true);
		const policy = readBackend(POLICY);
		expect(policy).toMatch(/export const DOCTOR_INSURER_LIMIT = INSURER_CATALOGUE\.length;/u);
	});

	it('🔴 D-W53-54: one insurer holds at most every office of a doctor — the server’s `DOCTOR_OFFICE_LIMIT`', () => {
		expect(numberOf(readBackend(DOCTOR_CONFIG), 'DOCTOR_OFFICE_LIMIT')).toBe(DOCTOR_OFFICE_LIMIT);
		expect(readBackend(POLICY)).toMatch(/officeIds\.length > DOCTOR_OFFICE_LIMIT/u);
	});

	it('🔴 D-W53-54: the marker of an id the catalogue does not hold is the server’s own word, and the web reads it', () => {
		const marker = wordOf(readBackend(POLICY), 'DOCTOR_INSURER_NOT_IN_CATALOGUE');
		expect(marker).toBe('DOCTOR_INSURER_NOT_IN_CATALOGUE');
		expect(
			readDoctorInsurersFailure(
				new ApiError(`Validation Error: ${marker}`, 422, '/doctor/profile/insurers')
			)
		).toBe('not-in-catalogue');
	});
});
