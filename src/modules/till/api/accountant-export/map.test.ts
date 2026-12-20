import { afterEach, describe, expect, it, vi } from 'vitest';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	downloadTillExportPdf,
	getTillExportPreview,
	mapTillExportPreview,
	mapTillExportSends,
	mapTillExportSettings,
	saveTillExportAutoMonthly,
	saveTillExportEmail,
	sendTillExport,
	tillExportPreviewQuery,
	tillExportSendsQuery,
	tillExportSettingsQuery,
	TILL_EXPORT_AUTO_PATH,
	TILL_EXPORT_EMAIL_PATH,
	TILL_EXPORT_PDF_PATH,
	TILL_EXPORT_PREVIEW_PATH,
	TILL_EXPORT_SENDS_PATH
} from './index';

/*
 * 🔴 Wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» (card w64-w9; D-W64-91 … 95): the contract's answers (`w64-b9` §2),
 * made-up ids and amounts only, addresses of `example.test` alone.
 */

const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const SEND = '0199a0d0-0000-7000-8000-000000000501';

const preview = (extra: Record<string, unknown> = {}) => ({
	from: '2026-10-01',
	to: '2026-10-31',
	officeId: null,
	receipts: 144,
	invoices: 3,
	credits: 2,
	takingsInCents: 931000,
	pending: { rejected: 2, awaitingTransmission: 1 },
	sentAt: '2026-11-02T06:00:00.000Z',
	...extra
});

const send = (extra: Record<string, unknown> = {}) => ({
	id: SEND,
	from: '2026-10-01',
	to: '2026-10-31',
	officeId: null,
	trigger: 'AUTO',
	status: 'SENT',
	recipientMasked: 'a***t@example.test',
	documents: 147,
	sentAt: '2026-11-02T06:00:00.000Z',
	settledAt: '2026-11-02T06:01:00.000Z',
	...extra
});

type Asked = { method: string; path: string; search: Record<string, string>; body: unknown };

function serve(reply: (path: string) => Response) {
	const asked: Asked[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			asked.push({
				method: init.method ?? 'GET',
				path,
				search: Object.fromEntries(url.searchParams),
				body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined
			});
			return reply(path);
		})
	);
	return asked;
}

const ok = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W64-91 … 95 · the export’s reads and writes as facts (card w64-w9, screen 138)', () => {
	it('🔴 D-W64-95: «Τι θα πάρει» as the server answers it — its period, three counts, the takings, what waits, when last sent', () => {
		expect(mapTillExportPreview(preview({ officeId: OFFICE }))).toEqual({
			from: '2026-10-01',
			to: '2026-10-31',
			officeId: OFFICE,
			receipts: 144,
			invoices: 3,
			credits: 2,
			takingsInCents: 931000,
			pending: { rejected: 2, awaitingTransmission: 1 },
			sentAt: '2026-11-02T06:00:00.000Z'
		});
		expect(mapTillExportPreview(preview({ sentAt: null })).sentAt).toBeNull();
	});

	it('🔴 D-W64-95 · U-65.6 (negative): an answer without its period, a count, the takings or what waits is no answer — it fails, never «0 αποδείξεις»', () => {
		for (const broken of [
			null,
			'x',
			preview({ from: '1/10/2026' }),
			preview({ receipts: -1 }),
			preview({ invoices: 1.5 }),
			preview({ takingsInCents: '931000' }),
			preview({ pending: { rejected: 2 } }),
			preview({ pending: null })
		]) {
			expect(() => mapTillExportPreview(broken), JSON.stringify(broken)).toThrow(/till export/u);
		}
		// An office of another shape is every office (none named), never a word of the answer.
		expect(mapTillExportPreview(preview({ officeId: '../x' })).officeId).toBeNull();
	});

	it('🔴 D-W64-92 · U-169: the accountant ONLY masked — a value without its mask is never shown («•••» in its place), none is none; an answer without the switch fails', () => {
		expect(
			mapTillExportSettings({ emailMasked: 'g***o@logistis.example.test', autoMonthly: true })
		).toEqual({ emailMasked: 'g***o@logistis.example.test', autoMonthly: true });
		expect(mapTillExportSettings({ emailMasked: null, autoMonthly: false })).toEqual({
			emailMasked: null,
			autoMonthly: false
		});
		expect(
			mapTillExportSettings({ emailMasked: 'grafeio@logistis.example.test', autoMonthly: true })
				.emailMasked
		).toBe('•••');
		expect(
			mapTillExportSettings({ emailMasked: `a***${'b'.repeat(400)}`, autoMonthly: true })
				.emailMasked
		).toBe('•••');
		expect(() => mapTillExportSettings({ emailMasked: null })).toThrow(/till export/u);
	});

	it('🔴 D-W64-93 · U-65.6: «Αποστολές» — every send as the server keeps it; a row of no id, period, trigger or status is dropped, an unmasked address never shown; at most twenty; an answer of no list fails', () => {
		const read = mapTillExportSends({
			items: [
				send(),
				send({ id: '../x' }),
				send({ id: '0199a0d0-0000-7000-8000-000000000502', trigger: 'CRON' }),
				send({ id: '0199a0d0-0000-7000-8000-000000000503', status: 'BOUNCED' }),
				send({ id: '0199a0d0-0000-7000-8000-000000000504', from: '2026-10' }),
				send({
					id: '0199a0d0-0000-7000-8000-000000000505',
					status: 'FAILED',
					trigger: 'MANUAL',
					recipientMasked: 'old@example.test',
					officeId: OFFICE,
					settledAt: null
				})
			]
		});
		expect(read).toEqual([
			{
				id: SEND,
				from: '2026-10-01',
				to: '2026-10-31',
				officeId: null,
				trigger: 'AUTO',
				status: 'SENT',
				recipientMasked: 'a***t@example.test',
				documents: 147,
				sentAt: '2026-11-02T06:00:00.000Z',
				settledAt: '2026-11-02T06:01:00.000Z'
			},
			expect.objectContaining({
				id: '0199a0d0-0000-7000-8000-000000000505',
				status: 'FAILED',
				trigger: 'MANUAL',
				recipientMasked: '•••',
				officeId: OFFICE,
				settledAt: null
			})
		]);
		expect(
			mapTillExportSends({
				items: Array.from({ length: 25 }, (_, index) =>
					send({ id: `0199a0d0-0000-7000-8000-0000000006${String(index).padStart(2, '0')}` })
				)
			})
		).toHaveLength(20);
		expect(() => mapTillExportSends({ items: null })).toThrow(/till export/u);
		// A send told twice is one row (its first place): a list of the page is keyed by the send.
		expect(
			mapTillExportSends({ items: [send(), send({ from: '2026-09-01', to: '2026-09-30' })] })
		).toEqual([expect.objectContaining({ id: SEND, from: '2026-10-01' })]);
	});

	it('🔴 D-W64-95 · D-W64-92 · D-W64-93: ONE read of a period with its days and its office (none for every office); the email, the switch and a send each ONE write with the contract’s body — the office only when named, the note `null` when none', async () => {
		const asked = serve((path) =>
			path === TILL_EXPORT_SENDS_PATH
				? ok(send({ trigger: 'MANUAL' }), 201)
				: path === TILL_EXPORT_PREVIEW_PATH
					? ok(preview())
					: ok({ emailMasked: 'a***t@example.test', autoMonthly: true })
		);
		await getTillExportPreview({ from: '2026-10-01', to: '2026-10-31', officeId: OFFICE });
		await getTillExportPreview({ from: '2026-11-01', to: '2026-11-14', officeId: null });
		await saveTillExportEmail('accountant@example.test');
		await saveTillExportAutoMonthly(false);
		const sent = await sendTillExport(
			{ from: '2026-10-01', to: '2026-10-31', officeId: null },
			null
		);
		await sendTillExport(
			{ from: '2026-07-01', to: '2026-09-30', officeId: OFFICE },
			'Καλημέρα, σας στέλνω το τρίμηνο.'
		);
		expect(asked).toEqual([
			{
				method: 'GET',
				path: TILL_EXPORT_PREVIEW_PATH,
				search: { from: '2026-10-01', to: '2026-10-31', officeId: OFFICE },
				body: undefined
			},
			{
				method: 'GET',
				path: TILL_EXPORT_PREVIEW_PATH,
				search: { from: '2026-11-01', to: '2026-11-14' },
				body: undefined
			},
			{
				method: 'PUT',
				path: TILL_EXPORT_EMAIL_PATH,
				search: {},
				body: { email: 'accountant@example.test' }
			},
			{ method: 'PUT', path: TILL_EXPORT_AUTO_PATH, search: {}, body: { autoMonthly: false } },
			{
				method: 'POST',
				path: TILL_EXPORT_SENDS_PATH,
				search: {},
				body: { from: '2026-10-01', to: '2026-10-31', note: null }
			},
			{
				method: 'POST',
				path: TILL_EXPORT_SENDS_PATH,
				search: {},
				body: {
					from: '2026-07-01',
					to: '2026-09-30',
					officeId: OFFICE,
					note: 'Καλημέρα, σας στέλνω το τρίμηνο.'
				}
			}
		]);
		expect(sent).toMatchObject({ id: SEND, trigger: 'MANUAL', status: 'SENT' });
		// The preview under `documents()` (the issue of a document makes it old); the accountant and the sends together.
		expect(
			tillExportPreviewQuery({
				from: '2026-10-01',
				to: '2026-10-31',
				officeId: null
			}).queryKey.slice(0, 3)
		).toEqual([...tillQueryKeys.documents(), 'export']);
		expect(tillExportSettingsQuery().queryKey.slice(0, 2)).toEqual(
			tillQueryKeys.exportAccountant()
		);
		expect(tillExportSendsQuery().queryKey.slice(0, 2)).toEqual(tillQueryKeys.exportAccountant());
	});

	it('🔴 D-W64-91 · D-W64-2I: «Λήψη PDF» — ONE read of the file with its days and office, the server’s name from `Content-Disposition`; (negative) anything but a PDF is refused', async () => {
		const asked = serve(
			() =>
				new Response(new Uint8Array([37, 80, 68, 70]), {
					status: 200,
					headers: {
						'Content-Type': 'application/pdf',
						'Content-Disposition': `attachment; filename="accountant-export-2026-10-01-2026-10-31.pdf"; filename*=UTF-8''${encodeURIComponent('Εξαγωγή Οκτώβριος 2026.pdf')}`
					}
				})
		);
		const file = await downloadTillExportPdf({
			from: '2026-10-01',
			to: '2026-10-31',
			officeId: OFFICE
		});
		expect(file.fileName).toBe('Εξαγωγή Οκτώβριος 2026.pdf');
		expect(file.blob.type).toBe('application/pdf');
		expect(asked).toEqual([
			{
				method: 'GET',
				path: TILL_EXPORT_PDF_PATH,
				search: { from: '2026-10-01', to: '2026-10-31', officeId: OFFICE },
				body: undefined
			}
		]);
		serve(
			() =>
				new Response(JSON.stringify({ status: 'success', data: {} }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' }
				})
		);
		await expect(
			downloadTillExportPdf({ from: '2026-10-01', to: '2026-10-31', officeId: null })
		).rejects.toThrow(/not a PDF/u);
	});
});
