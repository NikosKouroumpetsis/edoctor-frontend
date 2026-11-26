import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { Session } from '$shared/state/session';
import {
	SAMPLE_IMAGE_1,
	SAMPLE_IMAGE_2,
	SAMPLE_OFFICE_A,
	sampleOfficeDetail,
	sampleOfficeImage
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import Harness from './office-photos.harness.svelte';

/*
 * Wave 5.3 · screen 87 «Φωτογραφίες» of an office (U-233.1, D-W53-33, D-W53-39): screen 78's ONE flow with the office's
 * own source — its read, its writes at `/doctor/profile/offices/:id/images…`, its 12, its words. The flow itself (the
 * queue, the drag, the window) is screen 78's spec; this one holds what the source changes. Made-up offices only.
 */

type Call = { path: string; method: string; body?: unknown };
let calls: Call[];
let images: unknown[];

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });
const OFFICE_API = `/doctor/profile/offices/${SAMPLE_OFFICE_A}`;
const OFFICE = `/doctor/practice-settings/offices/${SAMPLE_OFFICE_A}`;
const user = () => userEvent.setup({ delay: null });

beforeEach(() => {
	calls = [];
	images = [sampleOfficeImage(SAMPLE_IMAGE_1, 0), sampleOfficeImage(SAMPLE_IMAGE_2, 1)];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v\d+/u, '');
			calls.push({ path, method, body: init.body ? JSON.parse(String(init.body)) : undefined });
			if (path === OFFICE_API) return json(sampleOfficeDetail({ images }));
			if (method === 'DELETE') return json(images[0]);
			return json({});
		})
	);
});

afterEach(() => vi.unstubAllGlobals());

function open() {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const onWrite = vi.fn();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire: vi.fn()
	});
	return {
		onWrite,
		...render(Harness, { props: { client, session, officeId: SAMPLE_OFFICE_A, onWrite } })
	};
}

const settled = () =>
	waitFor(() => expect(screen.getByTestId('doctor-photos')).toHaveAttribute('data-view', 'ready'));

describe('«Φωτογραφίες» of an office (wave 5.3 · screen 87, D-W53-39)', () => {
	it('🔴 D-W53-40 (`87-office/shots/m-photos.png`): the street over the title, the office’s line and its 12 — «Έως 12 φωτογραφίες · JPG, PNG ή WebP · έως 10 MB η καθεμία.» — no footnote; «‹» to the office; each photo’s «Προσαρμογή» under the office', async () => {
		open();
		await settled();
		expect(screen.getByTestId('doctor-photos-eyebrow')).toHaveTextContent('Λεωφ. Κηφισίας 120');
		expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Φωτογραφίες');
		expect(screen.getByTestId('doctor-photos-lead')).toHaveTextContent(
			'Η πρώτη είναι η κύρια: φαίνεται πρώτη στη σελίδα του ιατρείου.'
		);
		expect(screen.getByTestId('doctor-photos-hint')).toHaveTextContent(
			'Έως 12 φωτογραφίες · JPG, PNG ή WebP · έως 10 MB η καθεμία.'
		);
		expect(screen.queryByTestId('doctor-photos-foot')).toBeNull();
		expect(screen.getByTestId('doctor-photos-back')).toHaveAttribute('href', OFFICE);
		const grid = screen.getByTestId('doctor-photos-grid');
		expect(
			[...grid.querySelectorAll<HTMLElement>('[data-photo-id]')].map((tile) => tile.dataset.photoId)
		).toEqual([SAMPLE_IMAGE_1, SAMPLE_IMAGE_2]);
		expect(calls).toEqual([{ path: OFFICE_API, method: 'GET', body: undefined }]);
	});

	it('🔴 D-W53-40 (`m-photos-empty.png`): no photo ⇒ «Προσθέστε φωτογραφίες του ιατρείου» and its line', async () => {
		images = [];
		open();
		await settled();
		const empty = screen.getByTestId('doctor-photos-empty');
		expect(empty).toHaveTextContent('Προσθέστε φωτογραφίες του ιατρείου');
		expect(empty).toHaveTextContent(
			'Η είσοδος, η αίθουσα αναμονής, το ιατρείο. Βοηθούν τον ασθενή να το βρει και να νιώσει οικεία.'
		);
	});

	it('🔴 D-W53-33: at 12 nothing more can be added — the tile «Προσθήκη» goes', async () => {
		images = Array.from({ length: 12 }, (_, index) =>
			sampleOfficeImage(
				`0193d000-0000-7000-8000-0000000002${String(index).padStart(2, '0')}`,
				index
			)
		);
		open();
		await settled();
		expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(12);
		expect(
			within(screen.getByTestId('doctor-photos-grid')).queryByTestId('doctor-photos-add')
		).toBeNull();
	});

	it('a deletion goes to the office’s own address, with the empty body, and makes the office and the public page old', async () => {
		const view = open();
		await settled();
		await user().click(screen.getByTestId('doctor-photo-menu-2'));
		await user().click(await screen.findByTestId('doctor-photo-delete'));
		await user().click(await screen.findByTestId('doctor-photo-delete-confirm'));
		await waitFor(() =>
			expect(calls.filter((call) => call.method === 'DELETE')).toEqual([
				{ path: `${OFFICE_API}/images/${SAMPLE_IMAGE_2}`, method: 'DELETE', body: {} }
			])
		);
		await waitFor(() => expect(view.onWrite).toHaveBeenCalled());
	});
});
