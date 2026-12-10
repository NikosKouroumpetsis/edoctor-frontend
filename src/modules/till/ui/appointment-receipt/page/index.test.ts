import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import type { AppointmentReceipt } from '$shared/lib/appointment-receipt';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './appointment-receipt.harness.svelte';

/*
 * 🔴 Wave 6.2 · screen 117 «Απόδειξη από ραντεβού» on the doctor's pages (card w62-w16; D-W62-G7 · G8 · GC): the receipt of
 * one appointment in its three forms, its press ONE write ⇒ 107, the question when another receipt of the office is open,
 * the appointment read again when it changed. Synthetic: names of nobody, ids tied to no doctor.
 */

const OFFICE = '0199a0d0-0000-7000-8000-0000000117b1';
const APPOINTMENT = '0199a0d0-0000-7000-8000-0000000117a1';
const CART = '0199a0d0-0000-7000-8000-0000000117c1';
const OTHER = '0199a0d0-0000-7000-8000-0000000117c2';
const DOCUMENT = '0199a0d0-0000-7000-8000-0000000117d1';
const NOW = new Date('2026-11-14T10:00:00.000Z');

type Reply = { status: number; body: unknown };
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

const ok = (data: unknown): Reply => ({
	status: 200,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string, details?: unknown): Reply => ({
	status,
	body: { errorCode: status === 409 ? 'EC415' : 'EC422', errorMessage, details }
});
const cartView = (id: string, lines: unknown[] = []) => ({
	id,
	officeId: OFFICE,
	status: 'ACTIVE',
	version: 1,
	counterpart: null,
	lines,
	totals: {
		netAmountInCents: 0,
		vatAmountInCents: 0,
		feeAmountInCents: 0,
		taxAmountInCents: 0,
		totalAmountInCents: lines.length ? 9000 : 0
	}
});
const BEGUN = cartView(OTHER, [
	{ description: 'Ιατρική επίσκεψη', totalAmountInCents: 6000 },
	{ description: 'Ηλεκτροκαρδιογράφημα', totalAmountInCents: 3000 }
]);

function serve(creates: Reply[], active: unknown = null) {
	const calls: Call[] = [];
	const replies = [...creates];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, search: Object.fromEntries(url.searchParams), body });
			let reply: Reply = { status: 404, body: { errorCode: 'EC404', errorMessage: 'none' } };
			if (path === '/erp-cart/carts' && method === 'POST') {
				reply = replies.shift() ?? ok(cartView(CART));
			}
			if (path === '/erp-cart/carts/active') reply = ok(active);
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

function open({
	receipt = { state: 'none' } as AppointmentReceipt,
	place = 'detail' as 'detail' | 'row',
	till = 'ACTIVE' as 'ACTIVE' | 'EXPIRED',
	creates = [] as Reply[],
	active = null as unknown,
	services = ['Επίσκεψη'],
	totalInCents = 4500 as number | null,
	officeId = OFFICE as string | null
} = {}) {
	const calls = serve(creates, active);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire: vi.fn()
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind: 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: till, endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	const reread = vi.fn();
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			place,
			appointment: { id: APPOINTMENT, officeId, receipt, services, totalInCents, reread }
		}
	});
	return {
		calls,
		reread,
		writes: () => calls.filter((call) => call.method !== 'GET'),
		messages: () => show.mock.calls.map(([options]) => options.message)
	};
}

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	vi.mocked(goto).mockClear();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 D-W62-G7 · 68 «Απόδειξη» in its three forms (card w62-w16, screen 117)', () => {
	it('D-W62-G7 (none): «Απόδειξη» · «Επίσκεψη · 45,00 €. Ανοίγει με τον ασθενή και την υπηρεσία του ραντεβού.» · «Απόδειξη 45,00 €» — nothing written by opening', () => {
		const { calls } = open();
		const box = screen.getByTestId('till-appointment-receipt');
		expect(box).toHaveAttribute('data-state', 'none');
		expect(box).toHaveTextContent('Απόδειξη');
		expect(box).toHaveTextContent(
			'Επίσκεψη · 45,00 €. Ανοίγει με τον ασθενή και την υπηρεσία του ραντεβού.'
		);
		expect(within(box).getByTestId('till-appointment-receipt-cut')).toHaveTextContent(
			'Απόδειξη 45,00 €'
		);
		expect(calls).toEqual([]);
	});

	it('D-W62-G7 (open): «Η απόδειξη είναι ανοιχτή» · «Ξεκίνησε 09:15 · δεν πληρώθηκε ακόμη.» · «Συνέχεια» = its 107 (a link, nothing written)', () => {
		const { calls } = open({
			receipt: { state: 'open', cartId: CART, startedAt: '2026-11-14T07:15:00.000Z' }
		});
		const box = screen.getByTestId('till-appointment-receipt');
		expect(box).toHaveTextContent('Η απόδειξη είναι ανοιχτή');
		expect(box).toHaveTextContent('Ξεκίνησε 09:15 · δεν πληρώθηκε ακόμη.');
		const resume = within(box).getByTestId('till-appointment-receipt-resume');
		expect(resume).toHaveTextContent('Συνέχεια');
		expect(resume).toHaveAttribute('href', `/doctor/till-sale/${CART}`);
		expect(calls).toEqual([]);
	});

	it('D-W62-G7 · G8 (issued): «Απόδειξη ΑΠΥ-Α 129 · 60,00 €» · «Μετρητά · σήμερα 09:20» · «Δείτε την απόδειξη» = its 115', () => {
		open({
			receipt: {
				state: 'issued',
				documentId: DOCUMENT,
				code: 'ΑΠΥ-Α',
				number: 129,
				totalInCents: 6000,
				method: 'cash',
				issuedAt: '2026-11-14T07:20:00.000Z'
			}
		});
		const box = screen.getByTestId('till-appointment-receipt');
		expect(box).toHaveTextContent('Απόδειξη ΑΠΥ-Α 129 · 60,00 €');
		expect(box).toHaveTextContent('Μετρητά · σήμερα 09:20');
		const view = within(box).getByTestId('till-appointment-receipt-view');
		expect(view).toHaveTextContent('Δείτε την απόδειξη');
		expect(view).toHaveAttribute('href', `/doctor/till-sale/done/${DOCUMENT}`);
	});

	it('🔴 D-W62-01 (negative): an ended licence reads the open receipt, never continues it', () => {
		open({
			till: 'EXPIRED',
			receipt: { state: 'open', cartId: CART, startedAt: '2026-11-14T07:15:00.000Z' }
		});
		const box = screen.getByTestId('till-appointment-receipt');
		expect(box).toHaveTextContent('Η απόδειξη είναι ανοιχτή');
		expect(within(box).queryByRole('link')).toBeNull();
		expect(within(box).queryByRole('button')).toBeNull();
	});

	it('🔴 D-W62-01 · E4 (negative): an ended licence reads the issued one’s number, with no way to a 115 that is «Ταμείο» for it', () => {
		open({
			till: 'EXPIRED',
			receipt: {
				state: 'issued',
				documentId: DOCUMENT,
				code: 'ΑΠΥ-Α',
				number: 129,
				totalInCents: 6000,
				method: 'cash',
				issuedAt: '2026-11-14T07:20:00.000Z'
			}
		});
		const box = screen.getByTestId('till-appointment-receipt');
		expect(box).toHaveTextContent('Απόδειξη ΑΠΥ-Α 129 · 60,00 €');
		expect(within(box).queryByRole('link')).toBeNull();
	});
});

describe('🔴 D-W62-G8 · GC · the press of «Απόδειξη» (card w62-w16, screen 117)', () => {
	it('D-W62-G8: ONE write — the office and the appointment alone ⇒ its 107; the appointment read again', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { writes, reread } = open();
		await user.click(screen.getByTestId('till-appointment-receipt-cut'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}`, { replaceState: false })
		);
		expect(writes()).toEqual([
			{
				method: 'POST',
				path: '/erp-cart/carts',
				search: {},
				body: { officeId: OFFICE, appointmentId: APPOINTMENT }
			}
		]);
		expect(reread).toHaveBeenCalled();
	});

	it('🔴 D-W62-G8 · G3: issued meanwhile (409 with its document) ⇒ the appointment read again — no 107, no word', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { writes, reread, messages } = open({
			creates: [
				refused(409, 'Already exist: ERP_CART_APPOINTMENT_ALREADY_ISSUED: issued', {
					documentId: DOCUMENT
				})
			]
		});
		await user.click(screen.getByTestId('till-appointment-receipt-cut'));
		await waitFor(() => expect(reread).toHaveBeenCalled());
		expect(writes()).toHaveLength(1);
		expect(goto).not.toHaveBeenCalled();
		expect(messages()).toEqual([]);
	});

	it('🔴 D-W62-GC · EL: another receipt of the office begun ⇒ «Υπάρχει ανοιχτή απόδειξη»; «Ακύρωση και νέα απόδειξη» ⇒ ONE write with `replace` and the appointment ⇒ its 107', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { writes, messages } = open({
			creates: [refused(409, 'Already exist: An active cart already exists for this office.')],
			active: BEGUN
		});
		await user.click(screen.getByTestId('till-appointment-receipt-cut'));
		const ask = await screen.findByTestId('till-new-receipt-ask');
		expect(ask).toHaveTextContent('Υπάρχει ανοιχτή απόδειξη');
		expect(goto).not.toHaveBeenCalled();
		await user.click(within(ask).getByTestId('till-new-receipt-ask-replace'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}`, { replaceState: false })
		);
		expect(writes().map((call) => [call.search, call.body])).toEqual([
			[{}, { officeId: OFFICE, appointmentId: APPOINTMENT }],
			[{ replace: 'true' }, { officeId: OFFICE, appointmentId: APPOINTMENT }]
		]);
		expect(messages()).toContain('Η προηγούμενη απόδειξη ακυρώθηκε');
	});

	it('🔴 D-W62-GC: «Συνέχεια αυτής» opens the open one’s 107 — nothing more written', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { writes } = open({
			creates: [refused(409, 'Already exist: An active cart already exists for this office.')],
			active: BEGUN
		});
		await user.click(screen.getByTestId('till-appointment-receipt-cut'));
		const ask = await screen.findByTestId('till-new-receipt-ask');
		await user.click(within(ask).getByTestId('till-new-receipt-ask-keep'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${OTHER}`, { replaceState: false })
		);
		expect(writes()).toHaveLength(1);
	});

	it('🔴 D-W62-EL: an EMPTY open receipt of the office is replaced without a question — this appointment’s receipt', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { writes } = open({
			creates: [refused(409, 'Already exist: An active cart already exists for this office.')],
			active: cartView(OTHER)
		});
		await user.click(screen.getByTestId('till-appointment-receipt-cut'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}`, { replaceState: false })
		);
		expect(screen.queryByTestId('till-new-receipt-ask')).toBeNull();
		expect(writes().map((call) => call.search)).toEqual([{}, { replace: 'true' }]);
	});

	it('🔴 D-W62-G8 (negative): a double press is ONE write', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { writes } = open();
		const cut = screen.getByTestId('till-appointment-receipt-cut');
		await user.dblClick(cut);
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(writes()).toHaveLength(1);
	});
});

describe('🔴 D-W62-G7 · 66 «Ολοκληρώθηκαν σήμερα» (card w62-w16, screen 117)', () => {
	it('D-W62-G7: «Απόδειξη» (a press) · «Συνέχεια απόδειξης» (its 107) · the number in the place of the button', () => {
		open({ place: 'row' });
		expect(screen.getByTestId('till-appointment-receipt-cut')).toHaveTextContent('Απόδειξη');
		cleanup();
		open({ place: 'row', receipt: { state: 'open', cartId: CART, startedAt: null } });
		const resume = screen.getByTestId('till-appointment-receipt-resume');
		expect(resume).toHaveTextContent('Συνέχεια απόδειξης');
		expect(resume).toHaveAttribute('href', `/doctor/till-sale/${CART}`);
		cleanup();
		open({
			place: 'row',
			receipt: {
				state: 'issued',
				documentId: DOCUMENT,
				code: 'ΑΠΥ-Α',
				number: 129,
				totalInCents: 6000,
				method: 'cash',
				issuedAt: null
			}
		});
		const row = screen.getByTestId('till-appointment-receipt-row');
		expect(row).toHaveTextContent('Απόδειξη ΑΠΥ-Α 129 · 60,00 €');
		expect(within(row).queryByRole('button')).toBeNull();
		expect(within(row).queryByRole('link')).toBeNull();
	});
});
