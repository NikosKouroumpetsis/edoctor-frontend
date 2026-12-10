import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './sale.harness.svelte';

/*
 * 🔴 Wave 6.2 · screen 117 on 107 (card w62-w16; D-W62-G9 · GA · G1): a receipt cut from an appointment — «Ραντεβού» in the
 * head's card, a service without an item («Διαλέξτε είδος»), the window that ties it, «Πληρωμή» waiting with its reason.
 * Synthetic: names of nobody, ids tied to no doctor.
 */

const CART = '0199a0d0-0000-7000-8000-0000000011d1';
const SEAT = '0199a0d0-0000-7000-8000-0000000011b1';
const APPOINTMENT = '0199a0d0-0000-7000-8000-0000000011a1';
const ECHO = '0199a0d0-0000-7000-8000-0000000011e1';
const VISIT = '0199a0d0-0000-7000-8000-0000000011f1';
const RECHECK = '0199a0d0-0000-7000-8000-0000000011f2';
const SUPPLIES = '0199a0d0-0000-7000-8000-0000000011f3';
const NOW = new Date('2026-11-14T10:00:00.000Z');

type Row = Record<string, unknown>;
type Cart = Record<string, unknown> & { version: number; lines: Row[]; appointment: Row | null };
type Reply = { status: number; body: unknown };
type Call = { method: string; path: string; body: unknown };

const ok = (data: unknown): Reply => ({
	status: 200,
	body: { status: 'success', message: '', data }
});

const item = (id: string, description: string, cents: number, extra = {}): Row => ({
	id,
	description,
	measurementUnit: 'piece',
	type: 'service',
	vatRate: 0,
	vatExemption: 7,
	netAmountInCents: cents,
	totalAmountInCents: cents,
	archivedAt: null,
	doctorService: null,
	...extra
});
const ITEMS: Row[] = [
	item(VISIT, 'Ιατρική επίσκεψη', 6000),
	item(RECHECK, 'Επανέλεγχος', 0),
	item(SUPPLIES, 'Ιατρικά αναλώσιμα', 1860, { type: 'good', vatRate: 24, vatExemption: null })
];

const service = (doctorServiceId: string, title: string, cents: number, missing: boolean) => ({
	doctorServiceId,
	title,
	quantity: 1,
	amountInCents: cents,
	itemId: missing ? null : VISIT,
	missingItem: missing
});

/** «Υπέρηχος καρδιάς» of the appointment has no item (`cartnoitem`): no line, the blocker, the patient linked. */
function cart(extra: Partial<Cart> = {}): Cart {
	return {
		id: CART,
		officeId: SEAT,
		status: 'ACTIVE',
		version: 1,
		series: {
			id: '0199a0d0-0000-7000-8000-0000000011c1',
			series: 'Α',
			abbreviation: 'ΑΠΥ-Α',
			description: 'Απόδειξη παροχής υπηρεσιών',
			nextNumberPeek: 129,
			characteristics: { isInvoice: false }
		},
		counterpart: null,
		notes: null,
		patient: {
			key: { kind: 'account', id: '0199a0d0-0000-7000-8000-0000000011aa' },
			displayName: 'Παύλος Μιχαηλίδης',
			kind: 'ACCOUNT',
			appointmentToday: { startTime: '2026-11-14T07:30:00.000Z' }
		},
		appointment: {
			id: APPOINTMENT,
			startTime: '2026-11-14T07:30:00.000Z',
			status: 'completed',
			services: [service(ECHO, 'Υπέρηχος καρδιάς', 8000, true)]
		},
		lines: [],
		vatTable: [],
		taxes: [],
		totals: {
			netAmountInCents: 0,
			vatAmountInCents: 0,
			feeAmountInCents: 0,
			taxAmountInCents: 0,
			totalAmountInCents: 0
		},
		readiness: {
			account: { blocked: false },
			checkoutBlockers: ['CART_EMPTY', 'APPOINTMENT_ITEM_MISSING']
		},
		...extra
	};
}

/** The server after «Διαλέξτε είδος»: the line of the item at the appointment's price, tied when asked and allowed. */
function answered(before: Cart, body: Row, tie: boolean): Cart {
	const tied = tie && body.linkDoctorService === true;
	return {
		...before,
		version: before.version + 1,
		lines: [
			{
				id: '0199a0d0-0000-7000-8000-000000001101',
				lineNumber: 1,
				sourceErpItemId: body.sourceErpItemId,
				sourceDoctorServiceId: body.sourceDoctorServiceId,
				description: 'Ιατρική επίσκεψη',
				measurementUnit: 'piece',
				type: 'service',
				quantity: 1,
				grossUnitAmountInCents: 8000,
				vatRate: 0,
				vatExemption: 7,
				totalAmountInCents: 8000,
				itemGrossUnitAmountInCents: 6000,
				ownPrice: true,
				warnings: []
			}
		],
		appointment: {
			...(before.appointment as Row),
			services: [
				{
					...service(ECHO, 'Υπέρηχος καρδιάς', 8000, false),
					itemId: tied ? body.sourceErpItemId : null
				}
			]
		},
		totals: {
			netAmountInCents: 8000,
			vatAmountInCents: 0,
			feeAmountInCents: 0,
			taxAmountInCents: 0,
			totalAmountInCents: 8000
		},
		readiness: { account: { blocked: false }, checkoutBlockers: [] }
	};
}

function open({ start = cart(), tie = true }: { start?: Cart; tie?: boolean } = {}) {
	const calls: Call[] = [];
	const stored = { cart: start };
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, body });
			let reply: Reply = { status: 404, body: { errorCode: 'EC404', errorMessage: 'none' } };
			if (path === '/doctor/activation/readiness') {
				reply = ok({ blockers: [], facts: { payments: { offices: [{ officeId: SEAT }] } } });
			}
			if (path === '/erp-item/items' && method === 'GET') {
				reply = ok({ rows: ITEMS, total: ITEMS.length, limit: 100, offset: 0 });
			}
			if (path === `/erp-cart/carts/${CART}` && method === 'GET') reply = ok(stored.cart);
			if (path === `/erp-cart/carts/${CART}/lines` && method === 'POST') {
				stored.cart = answered(stored.cart, body, tie);
				reply = ok(stored.cart);
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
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
			till: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, { props: { client, session, standing, toasts, cartId: CART } });
	return {
		calls,
		writes: () => calls.filter((call) => call.method !== 'GET'),
		messages: () => show.mock.calls.map(([options]) => options.message)
	};
}

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 D-W62-G9 · «Ραντεβού» in the head of 107 (card w62-w16, screen 117)', () => {
	it('D-W62-G9: «Ραντεβού · Σήμερα 09:30 · Υπέρηχος καρδιάς · Η απόδειξη θα φαίνεται και στο ραντεβού.», no «Αλλαγή»; the patient «Ασθενής · ραντεβού σήμερα 09:30»', async () => {
		open();
		const row = await screen.findByTestId('till-sale-appointment');
		expect(row).toHaveTextContent('Ραντεβού');
		expect(within(row).getByTestId('till-sale-appointment-value')).toHaveTextContent(
			'Σήμερα 09:30 · Υπέρηχος καρδιάς'
		);
		expect(row).toHaveTextContent('Η απόδειξη θα φαίνεται και στο ραντεβού.');
		expect(within(row).queryByRole('button')).toBeNull();
		expect(within(row).queryByRole('link')).toBeNull();
		expect(screen.getByTestId('till-sale-customer-line')).toHaveTextContent(
			'Ασθενής · ραντεβού σήμερα 09:30'
		);
	});

	it('🔴 D-W62-G9 · A0 (negative): a receipt whose patient changed holds no appointment (the server’s pair) — the row goes', async () => {
		open({ start: cart({ appointment: null, readiness: { checkoutBlockers: ['CART_EMPTY'] } }) });
		await screen.findByTestId('till-sale-customer');
		expect(screen.queryByTestId('till-sale-appointment')).toBeNull();
		expect(screen.queryByTestId('till-sale-missing')).toBeNull();
	});

	it('🔴 D-W62-67 (negative): opening a receipt from an appointment writes nothing', async () => {
		const { writes } = open();
		await screen.findByTestId('till-sale-missing');
		await waitFor(() => expect(screen.getByTestId('till-sale-total')).toBeInTheDocument());
		expect(writes()).toEqual([]);
	});
});

describe('🔴 D-W62-GA · a service without an item (card w62-w16, screen 117)', () => {
	it('D-W62-GA: the warm box «Η «Υπέρηχος καρδιάς» δεν έχει είδος» · «… Μένει η τιμή του ραντεβού, 80,00 €.» · «Διαλέξτε είδος»; «Πληρωμή» waits with «Διαλέξτε είδος για την «Υπέρηχος καρδιάς».» (the bar: «Λείπει είδος»)', async () => {
		open();
		const box = await screen.findByTestId('till-sale-missing');
		expect(box).toHaveTextContent('Η «Υπέρηχος καρδιάς» δεν έχει είδος');
		expect(box).toHaveTextContent(
			'Διαλέξτε με ποιο είδος κόβεται. Μένει η τιμή του ραντεβού, 80,00 €.'
		);
		expect(within(box).getByTestId('till-sale-missing-pick')).toHaveTextContent('Διαλέξτε είδος');
		expect(screen.getByTestId('till-sale-total')).toHaveTextContent(
			'Διαλέξτε είδος για την «Υπέρηχος καρδιάς».'
		);
		expect(screen.queryByTestId('till-sale-total-pay')?.getAttribute('href') ?? null).toBeNull();
		expect(screen.getByTestId('till-sale-bar')).toHaveTextContent('Λείπει είδος');
	});

	it('D-W62-GA: the window — its title and words, the services alone as radio rows (none chosen), «Να κόβεται πάντα» on, «Προσθήκη 80,00 €»', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		open();
		await user.click(await screen.findByTestId('till-sale-missing-pick'));
		const dialog = await screen.findByTestId('till-sale-item-dialog');
		expect(dialog).toHaveTextContent('Ποιο είδος κόβει την «Υπέρηχος καρδιάς»');
		expect(dialog).toHaveTextContent(
			'Η απόδειξη γράφει την περιγραφή και τον ΦΠΑ του είδους, με την τιμή του ραντεβού (80,00 €).'
		);
		const radios = await within(dialog).findAllByRole('radio');
		expect(radios).toHaveLength(2);
		expect(radios[0]).toHaveTextContent('Ιατρική επίσκεψη');
		expect(radios[0]).toHaveTextContent('60,00 € · Χωρίς ΦΠΑ');
		expect(radios[1]).toHaveTextContent('Επανέλεγχος');
		expect(radios[1]).toHaveTextContent('Χωρίς σταθερή τιμή · Χωρίς ΦΠΑ');
		expect(dialog).not.toHaveTextContent('Ιατρικά αναλώσιμα');
		expect(radios.every((radio) => radio.getAttribute('aria-checked') === 'false')).toBe(true);
		const keep = within(dialog).getByRole('checkbox');
		expect(keep).toHaveAttribute('aria-checked', 'true');
		expect(keep).toHaveTextContent('Να κόβεται πάντα με αυτό το είδος');
		expect(dialog).toHaveTextContent('Η σύνδεση υπηρεσίας και είδους μένει στα «Είδη».');
		expect(within(dialog).getByTestId('till-sale-item-dialog-add')).toHaveTextContent(
			'Προσθήκη 80,00 €'
		);
		expect(within(dialog).getByTestId('till-sale-item-dialog-cancel')).toHaveTextContent('Άκυρο');
	});

	it('🔴 D-W62-GA (negative): «Προσθήκη» without a choice says «Διαλέξτε ένα είδος.» and sends nothing', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { writes } = open();
		await user.click(await screen.findByTestId('till-sale-missing-pick'));
		const dialog = await screen.findByTestId('till-sale-item-dialog');
		await within(dialog).findAllByRole('radio');
		await user.click(within(dialog).getByTestId('till-sale-item-dialog-add'));
		expect(within(dialog).getByTestId('till-sale-item-dialog-unpicked')).toHaveTextContent(
			'Διαλέξτε ένα είδος.'
		);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-GA · G1: a choice with «πάντα» is ONE write — the item, the service, the tie, no quantity or price — then «Η «Υπέρηχος καρδιάς» θα κόβεται πάντα ως «Ιατρική επίσκεψη»»', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { writes, messages } = open();
		await user.click(await screen.findByTestId('till-sale-missing-pick'));
		const dialog = await screen.findByTestId('till-sale-item-dialog');
		const [visit] = await within(dialog).findAllByRole('radio');
		await user.click(visit);
		await user.click(within(dialog).getByTestId('till-sale-item-dialog-add'));
		await waitFor(() => expect(screen.queryByTestId('till-sale-missing')).toBeNull());
		expect(writes()).toEqual([
			{
				method: 'POST',
				path: `/erp-cart/carts/${CART}/lines`,
				body: {
					expectedVersion: 1,
					sourceErpItemId: VISIT,
					sourceDoctorServiceId: ECHO,
					linkDoctorService: true
				}
			}
		]);
		expect(messages()).toContain('Η «Υπέρηχος καρδιάς» θα κόβεται πάντα ως «Ιατρική επίσκεψη»');
		expect(screen.getByTestId('till-sale-total')).not.toHaveTextContent('Διαλέξτε είδος');
	});

	it('🔴 D-W62-GA · G1: without «πάντα» the line alone (no tie sent) ⇒ «Προστέθηκε: Ιατρική επίσκεψη»', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { writes, messages } = open();
		await user.click(await screen.findByTestId('till-sale-missing-pick'));
		const dialog = await screen.findByTestId('till-sale-item-dialog');
		const [visit] = await within(dialog).findAllByRole('radio');
		await user.click(visit);
		await user.click(within(dialog).getByRole('checkbox'));
		await user.click(within(dialog).getByTestId('till-sale-item-dialog-add'));
		await waitFor(() => expect(writes()).toHaveLength(1));
		expect(writes()[0]?.body).toEqual({
			expectedVersion: 1,
			sourceErpItemId: VISIT,
			sourceDoctorServiceId: ECHO
		});
		await waitFor(() => expect(messages()).toContain('Προστέθηκε: Ιατρική επίσκεψη'));
	});

	it('🔴 D-W62-GA · G1 (negative): a tie the server refused (the item is another service’s) is said as «Προστέθηκε», never «θα κόβεται πάντα»', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		const { messages } = open({ tie: false });
		await user.click(await screen.findByTestId('till-sale-missing-pick'));
		const dialog = await screen.findByTestId('till-sale-item-dialog');
		const [visit] = await within(dialog).findAllByRole('radio');
		await user.click(visit);
		await user.click(within(dialog).getByTestId('till-sale-item-dialog-add'));
		await waitFor(() => expect(messages()).toContain('Προστέθηκε: Ιατρική επίσκεψη'));
		expect(messages().join(' ')).not.toMatch(/θα κόβεται πάντα/u);
	});
});
