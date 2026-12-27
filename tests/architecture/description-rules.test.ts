import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { DOCTOR_DESCRIPTION_MAX_LENGTH } from '$modules/doctor-dashboard/config';
import { projectRoot } from './source-scan';

/**
 * Wave 7.2 · screen 151 (U-207.2): the bound of the description's field is the server's own bound on one text of a rich
 * document, read from the backend's file. A server that changes it fails here.
 */
it('🔴 a description that fits its field is one the server takes', () => {
	const policy = readFileSync(
		join(projectRoot, '../backend/src/shared/domain/policies/rich-text/Policy.ts'),
		'utf8'
	);
	expect(Number(/maxStringLength:\s*(\d+)/u.exec(policy)?.[1])).toBe(DOCTOR_DESCRIPTION_MAX_LENGTH);
});
