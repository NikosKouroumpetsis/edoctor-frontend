import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './attention.harness.svelte';

/*
 * 🔴 Wave 6.4 · screen 135 «Θέλουν προσοχή» (card w64-w6; D-W64-61 … 6D, U-324): the server stubbed at `fetch` (the
 * contract's envelopes, `w64-b6` §8), made-up values only — names of nobody, ids tied to no doctor. «Αποστολή τώρα» is
 * NEVER sent to a provider: its answers are this file's (D-W64-65, 🔴 the mock's provider is a real sandbox). The clock is
 * the prototype's day, Saturday 14 November 2026, 12:40 in Athens.
 */

const NOW = Date.parse('2026-11-14T10:40:00.000Z');
const A = '0199a0d0-0000-7000-8000-0000000000b1';
const B = '0199a0d0-0000-7000-8000-0000000000b2';
const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const ATTEMPT = id(0xa1);
const REFUND = id(0xa2);
const CART = id(0x800);
const place = (officeId: string, title: string) => ({
	id: officeId,
	title,
	town: '115 26 Αθήνα',
	address: `${title}, 115 26 Αθήνα`
});
const ONE = [place(A, 'Κηφισίας 120')];
const TWO = [...ONE, place(B, 'Πατησίων 45')];

const item = (n: number, category: string, extra: Record<string, unknown> = {}) => ({
	id: id(n),
	officeId: A,
	office: { id: A, name: 'Κηφισίας 120' },
	issueDate: '2026-11-14T08:40:00.000Z',
	createdAt: '2026-11-14T08:39:00.000Z',
	status: 'COMPLETED',
	transmissionStatus: 'CONFIRMED',
	transmissionStep: 'NONE',
	needsAttention: false,
	needsAttentionReason: null,
	netAmountInCents: 4000,
	vatAmountInCents: 0,
	totalAmountInCents: 4000,
	delayedProcessCode: null,
	documentSeries: {
		sourceErpDocumentSeriesId: id(900),
		abbreviation: 'ΑΠΥ-Α',
		series: 'ΑΠΥ-Α',
		number: n,
		myDataType: '11.2'
	},
	counterpart: null,
	mark: null,
	paymentMethod: 'pos',
	appointmentId: null,
	category,
	nextAction: 'REVIEW',
	lastError: null,
	rejection: null,
	customer: null,
	attempt: null,
	deferredSince: null,
	overdue: false,
	device: null,
	...extra
});

/** «Όλα τα «Θέλουν προσοχή»» of `demo-doctor-active` as the seed shows it (`w64-b6` §6): every group once or more. */
const FULL = [
	item(125, 'rejected', {
		nextAction: 'CORRECT',
		customer: 'Ελένη Σταύρου',
		rejection: { reason: 'CARD_PAYMENT_NOT_FOUND', suggestedAction: 'RESTORE_TRANSMISSION' },
		lastError: { code: '00010077', message: null, at: null }
	}),
	item(109, 'rejected', {
		issueDate: '2026-11-03T09:20:00.000Z',
		rejection: { reason: 'NUMBER_TAKEN', suggestedAction: 'SERIES_NUMBER' }
	}),
	item(60, 'uncertain', {
		status: 'PAYMENT_UNCERTAIN',
		issueDate: '2026-11-13T16:02:00.000Z',
		attempt: { id: ATTEMPT, status: 'UNCERTAIN', kind: 'SALE' },
		device: { name: 'Τερματικό ρεσεψιόν' }
	}),
	item(129, 'awaitingDevice', {
		status: 'PAYMENT_PENDING',
		issueDate: null,
		createdAt: '2026-11-14T10:31:00.000Z',
		attempt: { id: ATTEMPT, status: 'AWAITING_DEVICE_RESULT', kind: 'SALE' },
		device: { name: 'iPhone 15' }
	}),
	item(124, 'deferred', {
		nextAction: 'RETRY',
		transmissionStatus: 'RETRY_SCHEDULED',
		transmissionStep: 'TRANSMIT',
		deferredSince: '2026-11-14T07:50:00.000Z'
	}),
	item(123, 'unconfirmedPrint', { device: { name: 'Samsung Galaxy A54' } }),
	item(118, 'canceledWithNumber', { status: 'CANCELED', issueDate: '2026-11-13T07:30:00.000Z' })
];

/** 🔴 D-W62-ED: the page of the payment the list names (113 / 114 draws by its phase), as the server answers it. */
const RUN = {
	id: ATTEMPT,
	phase: 'UNCERTAIN',
	place: { kind: 'WEBECR', id: id(0xf1), name: 'Τερματικό ρεσεψιόν', provider: 'webecr' },
	method: 'pos',
	amountInCents: 4000,
	series: { name: null, abbreviation: 'ΑΠΥ-Α', number: 60 },
	itemCount: 1,
	customerName: null,
	delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false },
	expiresAt: null,
	serverNow: '2026-11-14T10:40:00.000Z',
	pollIntervalMs: 2000,
	cancellable: false,
	documentId: null,
	cartId: CART,
	outcome: 'UNCERTAIN'
};

type Server = {
	pending?: unknown[];
	counters?: Record<string, number>;
	provider?: unknown;
	pendingStatus?: number;
	offices?: { officeId: string; branchExists: boolean; activeSeriesCount: number }[];
	/** The answers of «Αποστολή τώρα» in turn: an HTTP status, or the envelope's word of a 200. */
	sends?: (number | 'success' | 'error')[];
	/** What the pending list answers after a send (the provider took it). */
	after?: unknown[];
	/** 🔴 w64-w7c: other payments by their id (`…/payment-attempts/{id}`), as the server answers them. */
	attempts?: Record<string, unknown>;
};
type Call = { method: string; path: string; search: Record<string, string>; body?: unknown };

const ok = (data: unknown) => ({ status: 'success', message: '', data });

function serve(server: Server) {
	const calls: Call[] = [];
	let sent = false;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const method = init?.method ?? 'GET';
			calls.push({
				method,
				path,
				search: Object.fromEntries(url.searchParams),
				...(init?.body ? { body: JSON.parse(String(init.body)) } : {})
			});
			const reply = (status: number, body: unknown) =>
				new Response(JSON.stringify(body), { status });
			if (path === '/erp-financial-document/documents/pending') {
				if (server.pendingStatus) return reply(server.pendingStatus, { status: 'error' });
				return reply(
					200,
					ok({
						counters: server.counters ?? {},
						items: sent && server.after ? server.after : (server.pending ?? FULL),
						provider: server.provider ?? null
					})
				);
			}
			if (path === '/doctor/activation/readiness') {
				return reply(
					200,
					ok({
						blockers: [],
						facts: {
							payments: {
								setupExists: true,
								offices: server.offices ?? [
									{ officeId: A, branchExists: true, activeSeriesCount: 2 }
								]
							}
						}
					})
				);
			}
			const asked = /^\/erp-financial-document\/payment-attempts\/([^/]+)$/u.exec(path)?.[1];
			if (asked && server.attempts?.[asked]) return reply(200, ok(server.attempts[asked]));
			if (path === `/erp-financial-document/payment-attempts/${ATTEMPT}`)
				return reply(200, ok(RUN));
			if (
				/^\/erp-transmission-financial-documents\/documents\/[^/]+\/actions\/transmit$/u.test(path)
			) {
				const next = server.sends?.shift() ?? 'success';
				if (typeof next === 'number') return reply(next, { errorCode: 'EC', errorMessage: 'x' });
				sent = true;
				return reply(200, { status: next, message: 'TRANSMISSION_IN_FLIGHT', data: {} });
			}
			return reply(404, { status: 'error' });
		})
	);
	return calls;
}

function open(
	server: Server = {},
	{
		kind = 'doctor',
		till = 'ACTIVE',
		places = ONE
	}: {
		kind?: 'doctor' | 'payments';
		till?: 'ACTIVE' | 'EXPIRED';
		places?: typeof TWO | null;
	} = {}
) {
	const calls = serve(server);
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const expire = vi.fn();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, { props: { client, session, standing, toasts, places } });
	return {
		calls,
		expire,
		messages: () => show.mock.calls.map(([entry]) => entry.message),
		reads: () => calls.filter((call) => call.path === '/erp-financial-document/documents/pending'),
		sends: () => calls.filter((call) => call.method === 'POST')
	};
}

const listed = () =>
	waitFor(() => expect(screen.getByTestId('till-attention')).toHaveAttribute('data-view', 'list'));
const card = (kind: string, n?: number) =>
	n === undefined
		? screen.getByTestId(`till-attention-${kind}`)
		: (screen
				.getAllByTestId(`till-attention-${kind}`)
				.find((entry) => entry.dataset.id === id(n)) as HTMLElement);

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	vi.mocked(goto).mockClear();
	(page as { state: App.PageState }).state = {};
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	(page as { state: App.PageState }).state = {};
});

describe('🔴 D-W64-61 · D-W64-6B · the page (wave 6.4, card w64-w6, screen 135)', () => {
	it('🔴 D-W64-61 · D-W64-6B (`135-attention/shots/w-1440-full.png`): «Θέλουν προσοχή», «{ν} πράγματα σας περιμένουν, το πιο επείγον πρώτο.» (one office), the groups in their order with their counts, «Για ενημέρωση» last without one; each document once', async () => {
		const { reads } = open({ counters: { total: 6 } });
		await listed();
		expect(screen.getByTestId('till-attention-title')).toHaveTextContent('Θέλουν προσοχή');
		expect(screen.getByTestId('till-attention-lead')).toHaveTextContent(
			'6 πράγματα σας περιμένουν, το πιο επείγον πρώτο.'
		);
		const groups = screen.getAllByTestId(/^till-attention-group-[a-z]+$/u);
		expect(
			groups.map((group) => [
				within(group).getByRole('heading', { level: 2 }).textContent?.trim(),
				group.querySelector('[data-testid$="-count"]')?.textContent?.trim() ?? null,
				within(group).getAllByRole('listitem').length
			])
		).toEqual([
			['Δεν τα δέχτηκε η ΑΑΔΕ', '2', 2],
			['Πληρωμές με κάρτα', '2', 2],
			['Περιμένουν διαβίβαση', '1', 1],
			['Εκτυπωτές', '1', 1],
			['Για ενημέρωση', null, 1]
		]);
		// Every office in ONE read, the backend's largest page.
		expect(reads().map((call) => call.search)).toEqual([{ limit: '200' }]);
		for (const [entry, pieces] of [
			[
				card('rejected', 125),
				['ΑΠΥ-Α 125 · 40,00 €', 'Δεν βρήκε την πληρωμή με κάρτα · Ελένη Σταύρου · σήμερα 10:40']
			],
			[
				card('card', 60),
				[
					'Δεν ξέρουμε αν πέρασε η κάρτα · 40,00 €',
					'Τερματικό ρεσεψιόν · χθες 18:02. Δηλώστε τι έδειξε το τερματικό'
				]
			],
			[
				card('card', 129),
				['Πληρωμή με κάρτα σε εξέλιξη · 40,00 €', 'ΑΠΥ-Α 129 · iPhone 15 · ξεκίνησε 12:31']
			],
			[
				card('deferred'),
				[
					'ΑΠΥ-Α 124 · 40,00 €',
					'Σε ετεροχρονισμό από σήμερα 09:50· ο πάροχος δεν απαντά. Φεύγει μόνη της μόλις απαντήσει'
				]
			],
			[
				card('printer'),
				[
					'Ο εκτυπωτής του Samsung Galaxy A54 δεν απάντησε',
					'Στην ΑΠΥ-Α 123, σήμερα 10:40. Η απόδειξη ισχύει· τυπώστε την ξανά όταν ανοίξει ο εκτυπωτής'
				]
			],
			[
				card('info'),
				[
					'ΑΠΥ-Α 118 · ακυρώθηκε με αριθμό',
					'Χθες 09:30. Ο αριθμός μένει κενός στη σειρά. Ο λογιστής το βλέπει στην εξαγωγή.'
				]
			]
		] as const) {
			for (const piece of pieces) expect(entry).toHaveTextContent(piece);
		}
		// «Για ενημέρωση» has no dot; every other card has its warm one.
		expect(card('info').querySelector('[data-slot="till-attention-dot"]')).toBeNull();
		expect(card('printer').querySelector('[data-slot="till-attention-dot"]')).not.toBeNull();
		// Never a code nor the provider's words (U-65.6).
		expect(screen.getByTestId('till-attention').textContent).not.toMatch(/00010077|CARD_PAYMENT/u);
	});

	it('🔴 D-W64-63 (`w-1440-provider.png`): the provider’s block first — «Ο πάροχος» 1, its reason since when, the dark «Σύνδεση παρόχου» ⇒ 101', async () => {
		open({
			provider: { blocked: true, reason: 'CREDENTIALS', since: '2026-11-14T10:10:00.000Z' },
			counters: { total: 7 }
		});
		await listed();
		const first = screen.getAllByTestId(/^till-attention-group-[a-z]+$/u)[0];
		expect(first).toHaveAttribute('data-testid', 'till-attention-group-provider');
		expect(screen.getByTestId('till-attention-group-provider-count')).toHaveTextContent('1');
		expect(card('provider')).toHaveTextContent(
			'Τα στοιχεία σύνδεσης δεν ισχύουν πια, από σήμερα 12:10. Μέχρι να διορθωθούν, δεν εκδίδεται καμία απόδειξη.'
		);
		expect(card('provider').className).toContain('border-foreground');
		const connect = screen.getByTestId('till-attention-provider-connect');
		expect(connect).toHaveTextContent('Σύνδεση παρόχου');
		expect(connect).toHaveAttribute('href', '/doctor/till-settings/provider');
		expect(screen.getByTestId('till-attention-lead')).toHaveTextContent('7 πράγματα');
	});

	it('🔴 D-W64-62 (`m-multi.png`): more than one office with a till — «από όλα τα ιατρεία» and each card’s office; one office — neither', async () => {
		open(
			{
				counters: { total: 2 },
				offices: [
					{ officeId: A, branchExists: true, activeSeriesCount: 2 },
					{ officeId: B, branchExists: true, activeSeriesCount: 2 }
				],
				pending: [FULL[0], { ...FULL[5], officeId: B, office: { id: B, name: 'Πατησίων 45' } }]
			},
			{ places: TWO }
		);
		await waitFor(() =>
			expect(screen.getByTestId('till-attention-lead')).toHaveTextContent(
				'2 πράγματα σας περιμένουν, από όλα τα ιατρεία, το πιο επείγον πρώτο.'
			)
		);
		expect(card('rejected')).toHaveTextContent('σήμερα 10:40 · Κηφισίας 120');
		expect(card('printer')).toHaveTextContent('Πατησίων 45');
		cleanup();
		open({ counters: { total: 2 }, pending: [FULL[0], FULL[5]] });
		await listed();
		expect(screen.getByTestId('till-attention-lead')).not.toHaveTextContent('ιατρεία');
		expect(card('rejected')).not.toHaveTextContent('Κηφισίας');
	});

	it('🔴 D-W64-61 · D-W64-64: past 36 hours — «… · πάνω από 36 ώρες» and «Ο πάροχος δεν απαντά από {πότε}…»', async () => {
		open({
			pending: [
				item(124, 'deferred', {
					nextAction: 'RETRY',
					deferredSince: '2026-11-12T07:50:00.000Z',
					overdue: true
				})
			]
		});
		await listed();
		expect(card('deferred')).toHaveTextContent('ΑΠΥ-Α 124 · 40,00 € · πάνω από 36 ώρες');
		expect(card('deferred')).toHaveTextContent(
			'Ο πάροχος δεν απαντά από 12 Νοεμβρίου, 09:50. Η ΑΑΔΕ θέλει τις αποδείξεις μέσα σε λίγες ημέρες· αν συνεχίσει, μιλήστε με τον πάροχο'
		);
	});

	it('🔴 D-W64-6B (`m-empty.png`): nothing waits (only «Για ενημέρωση», or nothing) — «Όλα εντάξει» and its line, no line on top', async () => {
		for (const pending of [[], [FULL[6]]]) {
			cleanup();
			open({ pending, counters: { total: 0 } });
			const empty = await screen.findByTestId('till-attention-empty');
			expect(empty).toHaveTextContent('Όλα εντάξει');
			expect(empty).toHaveTextContent(
				'Καμία απόδειξη δεν σας περιμένει. Ό,τι χρειαστεί διόρθωση θα εμφανιστεί εδώ και στο Ταμείο.'
			);
			expect(screen.queryByTestId('till-attention-lead')).toBeNull();
			expect(screen.queryByTestId(/^till-attention-group-/u)).toBeNull();
		}
	});

	it('a read that got no answer says so, with «Δοκιμάστε ξανά» — asked again', async () => {
		const { reads } = open({ pendingStatus: 500 });
		const error = await screen.findByTestId('till-attention-error');
		const before = reads().length;
		await userEvent.setup().click(within(error).getByRole('button'));
		await waitFor(() => expect(reads().length).toBeGreaterThan(before));
	});

	it('🔴 D-W64-6A: «‹» goes back the step it came from (96, later 136); opened directly, to 96 in place', async () => {
		const go = vi.spyOn(history, 'go').mockImplementation(() => {});
		(page as { state: App.PageState }).state = { tillAttention: { depth: 1 } };
		open();
		const back = await screen.findByTestId('till-attention-back');
		expect(back).toHaveAttribute('href', '/doctor/till');
		expect(back).toHaveAccessibleName('Πίσω στο ταμείο');
		await fireEvent.click(back);
		expect(go).toHaveBeenCalledWith(-1);
		cleanup();
		(page as { state: App.PageState }).state = {};
		open();
		await fireEvent.click(await screen.findByTestId('till-attention-back'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replace: true });
		go.mockRestore();
	});

	it('U-65.6 (negative): a customer, an office or a device with markup stays words — nothing drawn as HTML', async () => {
		open(
			{
				offices: [
					{ officeId: A, branchExists: true, activeSeriesCount: 2 },
					{ officeId: B, branchExists: true, activeSeriesCount: 2 }
				],
				pending: [
					item(1, 'rejected', {
						customer: '<script>alert(1)</script>',
						office: { id: A, name: '<img src=x onerror=alert(1)>' }
					}),
					item(2, 'unconfirmedPrint', { device: { name: '<b>iPhone</b>' } })
				]
			},
			{ places: TWO }
		);
		await listed();
		const main = screen.getByTestId('till-attention');
		expect(main.querySelector('script, img, b')).toBeNull();
		expect(main.textContent).toContain('<script>alert(1)</script>');
		expect(main.textContent).toContain('Ο εκτυπωτής του <b>iPhone</b> δεν απάντησε');
	});
});

describe('🔴 D-W64-67 · the ONE button of each card (wave 6.4, card w64-w6, screen 135)', () => {
	it('🔴 D-W64-67 · D-W64-69: «Διόρθωση» ONLY with CORRECT ⇒ 134 one step on; «Το παραστατικό» ⇒ 131 one step on; «Συσκευές και εκτυπωτές» ⇒ 124 of the row’s office; «Το παραστατικό» of «Για ενημέρωση»', async () => {
		open();
		await listed();
		const fix = within(card('rejected', 125)).getByTestId('till-attention-rejected-fix');
		expect(fix).toHaveTextContent('Διόρθωση');
		expect(fix).toHaveAttribute('href', `/doctor/till-documents/${id(125)}/fix`);
		await fireEvent.click(fix);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/till-documents/${id(125)}/fix`, {
			state: { tillFix: { depth: 1 } },
			persistState: true
		});
		// The other refused one has no CORRECT: «Το παραστατικό».
		const document = within(card('rejected', 109)).getByTestId('till-attention-rejected-document');
		expect(document).toHaveTextContent('Το παραστατικό');
		expect(within(card('rejected', 109)).queryByText('Διόρθωση')).toBeNull();
		await fireEvent.click(document);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/till-documents/${id(109)}`, {
			state: { tillDocument: { depth: 1 } },
			persistState: true
		});
		expect(screen.getByTestId('till-attention-printer-devices')).toHaveAttribute(
			'href',
			`/doctor/till-settings/devices?office=${A}`
		);
		expect(screen.getByTestId('till-attention-printer-devices')).toHaveTextContent(
			'Συσκευές και εκτυπωτές'
		);
		expect(screen.getByTestId('till-attention-info-document')).toHaveAttribute(
			'href',
			`/doctor/till-documents/${id(118)}`
		);
	});

	it('🔴 D-W62-ED · D-W64-67: «Δήλωση» of one nobody knows and «Δείτε την πληρωμή» of one that runs — the attempt the list names read, then its 113 / 114; nothing written', async () => {
		const { calls } = open();
		await listed();
		const declare = within(card('card', 60)).getByTestId('till-attention-card-declare');
		expect(declare).toHaveTextContent('Δήλωση');
		await userEvent.setup().click(declare);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/payments/${ATTEMPT}`)
		);
		const see = within(card('card', 129)).getByTestId('till-attention-card-open');
		expect(see).toHaveTextContent('Δείτε την πληρωμή');
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
		// The list named the attempt: the document's newest is never asked.
		expect(calls.some((call) => call.path === '/erp-financial-document/payment-attempts')).toBe(
			false
		);
	});

	it('🔴 D-W64-64 · D-W64-42: a card refund of 133 — «Δείτε την πληρωμή» / «Δήλωση» open its 133 at once, nothing read', async () => {
		const { calls } = open({
			pending: [
				item(31, 'uncertain', {
					status: 'PAYMENT_UNCERTAIN',
					attempt: { id: REFUND, status: 'UNCERTAIN', kind: 'REFUND' }
				})
			]
		});
		await listed();
		await userEvent.setup().click(screen.getByTestId('till-attention-card-declare'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith(
			`/doctor/till-documents/${id(31)}/refund/${REFUND}`
		);
		expect(calls.some((call) => call.path.includes('payment-attempts'))).toBe(false);
	});

	it('🔴 D-W64-65: «Αποστολή τώρα» — ONE POST of the document (a double press is one), the button waits, then the list read again (the row gone)', async () => {
		let release: () => void = () => {};
		const { sends, reads } = open({ after: FULL.filter((entry) => entry.id !== id(124)) });
		await listed();
		const fetcher = vi.mocked(fetch);
		const base = fetcher.getMockImplementation();
		fetcher.mockImplementation(async (input, init) => {
			if (init?.method === 'POST') await new Promise<void>((done) => (release = done));
			return base!(input, init);
		});
		const posts = () => fetcher.mock.calls.filter(([, init]) => init?.method === 'POST');
		const send = screen.getByTestId('till-attention-deferred-send');
		expect(send).toHaveTextContent('Αποστολή τώρα');
		await fireEvent.click(send);
		await fireEvent.click(send);
		await waitFor(() => expect(posts()).toHaveLength(1));
		await waitFor(() => expect(send).toHaveAttribute('aria-busy', 'true'));
		release();
		await waitFor(() => expect(sends()).toHaveLength(1));
		expect(sends()[0]).toEqual({
			method: 'POST',
			path: `/erp-transmission-financial-documents/documents/${id(124)}/actions/transmit`,
			search: {},
			body: {}
		});
		await waitFor(() => expect(screen.queryByTestId('till-attention-deferred')).toBeNull());
		expect(reads().length).toBeGreaterThanOrEqual(2);
		expect(sends()).toHaveLength(1);
	});

	it('🔴 D-W64-65 (negative): the provider refused in the answer, too many sends, a session that ended — the project’s words, nothing more sent', async () => {
		const { messages, expire, sends } = open({ sends: ['error', 429, 401] });
		await listed();
		const user = userEvent.setup();
		await user.click(screen.getByTestId('till-attention-deferred-send'));
		await waitFor(() =>
			expect(messages()).toEqual([
				'Ο πάροχος δεν απαντά αυτή τη στιγμή. Δεν άλλαξε τίποτα· δοκιμάστε σε λίγο.'
			])
		);
		await user.click(screen.getByTestId('till-attention-deferred-send'));
		await waitFor(() => expect(messages()[1]).toBe('Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'));
		await user.click(screen.getByTestId('till-attention-deferred-send'));
		await waitFor(() => expect(expire).toHaveBeenCalled());
		expect(messages()).toHaveLength(2);
		expect(sends()).toHaveLength(3);
		// The provider's words of the answer are never shown.
		expect(screen.getByTestId('till-attention').textContent).not.toContain(
			'TRANSMISSION_IN_FLIGHT'
		);
	});
});

describe('🔴 D-W64-6C · three kinds of doctor (wave 6.4, card w64-w6, U-324)', () => {
	// 🔴 D-W64-6C (table): Β (the till alone) and Γ (both) — every button; Δ (the till ended) — the notice on top and every
	// button that changes something «Το παραστατικό» («Σύνδεση παρόχου», «Δείτε την πληρωμή», «Συσκευές…» change nothing).
	// Α (the marketplace alone) never sees 135: the frame sends him to `/doctor` (`DD/ui/frame` «D-W64-6C»).
	it.each([
		[
			'Β',
			'payments',
			'ACTIVE',
			['fix', 'document', 'declare', 'open', 'send', 'devices', 'document']
		],
		[
			'Γ',
			'doctor',
			'ACTIVE',
			['fix', 'document', 'declare', 'open', 'send', 'devices', 'document']
		],
		[
			'Δ',
			'payments',
			'EXPIRED',
			['document', 'document', 'document', 'open', 'document', 'devices', 'document']
		]
	] as const)('🔴 D-W64-6C (table) · %s %s %s', async (_name, kind, till, actions) => {
		open({}, { kind, till });
		await listed();
		expect(screen.getAllByRole('listitem').map((entry) => entry.dataset.action)).toEqual(actions);
		if (till === 'EXPIRED') {
			const note = screen.getByTestId('till-attention-expired');
			expect(note).toHaveTextContent('Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026');
			expect(note).toHaveTextContent(
				'Βλέπετε τι περιμένει, αλλά διορθώσεις δεν γίνονται μέχρι την ανανέωση. Οι αποδείξεις που δεν δέχτηκε η ΑΑΔΕ μένουν εκκρεμείς.'
			);
			for (const word of ['Διόρθωση', 'Δήλωση', 'Αποστολή τώρα']) {
				expect(screen.queryByText(word), word).toBeNull();
			}
		} else {
			expect(screen.queryByTestId('till-attention-expired')).toBeNull();
		}
	});
});

describe('🔴 w64-w6d · D-W64-6I · 135: the card’s title by its attempt’s kind (Γ’s live finding, `w6-g-135-402.png`)', () => {
	const words = (node: Element | null) => (node?.textContent ?? '').replace(/\s+/gu, ' ').trim();

	it('🔴 w64-w6d · D-W64-6I (U-309): a refund nobody knows the end of — «Δεν ξέρουμε αν έγινε η επιστροφή · 60,00 €», never «πέρασε η κάρτα»; a sale’s stays', async () => {
		open({
			pending: [
				item(70, 'uncertain', {
					status: 'PAYMENT_UNCERTAIN',
					totalAmountInCents: 6000,
					attempt: { id: REFUND, status: 'UNCERTAIN', kind: 'REFUND' },
					device: { name: 'Τερματικό ρεσεψιόν' }
				}),
				item(60, 'uncertain', {
					status: 'PAYMENT_UNCERTAIN',
					attempt: { id: ATTEMPT, status: 'UNCERTAIN', kind: 'SALE' }
				})
			],
			counters: { total: 2 }
		});
		await listed();
		const refund = card('card', 70);
		expect(words(refund.querySelector('p'))).toBe('Δεν ξέρουμε αν έγινε η επιστροφή · 60,00 €');
		expect(refund).not.toHaveTextContent('πέρασε η κάρτα');
		expect(words(card('card', 60).querySelector('p'))).toBe(
			'Δεν ξέρουμε αν πέρασε η κάρτα · 40,00 €'
		);
	});
});

/*
 * 🔴 w64-w7c · D-W64-7C (`97` §4.7, found in 136's live check): a card payment with no page of its own — a payment of the
 * history, `cartId: null` — is «Το παραστατικό» (131) on 135 and 96, never «Δήλωση» ending in «Δεν μπορέσαμε…».
 * Rewritten by w64-w7d (D-W64-7D): the payment nobody knows the end of (`uncertain`, before `manualReview`) — one with support
 * is «Το παραστατικό» with nothing read (below).
 */
describe('🔴 w64-w7c · D-W64-7C: a card payment with no receipt of its own opens its document (135)', () => {
	const NOCART = id(0xa3);
	const manual = (attemptId: string) =>
		item(61, 'uncertain', {
			status: 'PAYMENT_UNCERTAIN',
			attempt: { id: attemptId, status: 'UNCERTAIN', kind: 'SALE' }
		});
	const historyRun = (attemptId: string, extra: Record<string, unknown> = {}) => ({
		...RUN,
		id: attemptId,
		phase: 'UNCERTAIN',
		outcome: 'UNCERTAIN',
		cartId: null,
		kind: 'SALE',
		erpFinancialDocumentId: id(61),
		...extra
	});

	it('🔴 w64-w7c · D-W64-7C (U-309): the place read once — «Το παραστατικό», a link to the document’s 131, opened one step on (`tillDocument`); no «Δήλωση», no message', async () => {
		const { calls, messages } = open({
			pending: [manual(NOCART)],
			attempts: { [NOCART]: historyRun(NOCART) }
		});
		await listed();
		await waitFor(() => expect(card('card')).toHaveAttribute('data-action', 'document'));
		expect(screen.queryByTestId('till-attention-card-declare')).toBeNull();
		const button = screen.getByTestId('till-attention-card-document');
		expect(button).toHaveTextContent('Το παραστατικό');
		expect(button).toHaveAttribute('href', `/doctor/till-documents/${id(61)}`);
		await fireEvent.click(button);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/till-documents/${id(61)}`, {
			state: { tillDocument: { depth: 1 } },
			persistState: true
		});
		expect(
			calls.filter((call) => call.path === `/erp-financial-document/payment-attempts/${NOCART}`)
		).toHaveLength(1);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
		expect(messages()).toEqual([]);
	});

	it('🔴 w64-w7c · D-W64-7C: «Δήλωση» pressed before the place is known (an answer the page cannot place) — the payment read, no receipt of its own ⇒ its document’s 131 one step on, never «Δεν μπορέσαμε…»', async () => {
		const { messages } = open({
			pending: [manual(NOCART)],
			// No `kind`: the place is none, the button stays; the press still finds no receipt of its own.
			attempts: { [NOCART]: { ...historyRun(NOCART), kind: undefined } }
		});
		await listed();
		const declare = await screen.findByTestId('till-attention-card-declare');
		await userEvent.setup().click(declare);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/till-documents/${id(61)}`, {
				state: { tillDocument: { depth: 1 } },
				persistState: true
			})
		);
		expect(messages()).toEqual([]);
	});

	it('w64-w7c · D-W64-7C (negative): a payment WITH its receipt keeps «Δήλωση» ⇒ 113 / 114; a refund keeps 133 with nothing read', async () => {
		open({
			pending: [
				manual(NOCART),
				item(31, 'uncertain', {
					status: 'PAYMENT_UNCERTAIN',
					attempt: { id: REFUND, status: 'UNCERTAIN', kind: 'REFUND' }
				})
			],
			attempts: {
				[NOCART]: historyRun(NOCART, { cartId: CART, phase: 'UNCERTAIN', outcome: 'UNCERTAIN' })
			}
		});
		await listed();
		const sale = card('card', 61);
		await waitFor(() => expect(sale).toHaveAttribute('data-action', 'declare'));
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(sale).toHaveAttribute('data-action', 'declare');
		await userEvent.setup().click(within(sale).getByTestId('till-attention-card-declare'));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/payments/${NOCART}`)
		);
		expect(card('card', 31)).toHaveAttribute('data-action', 'declare');
	});
});

/*
 * 🔴 w64-w7d · D-W64-7D (`97` §4.7, live check of 136): a payment with support (`manualReview`, closed by support alone) —
 * «Η πληρωμή πέρασε στην υποστήριξη · 40,00 €», never «Δεν ξέρουμε…» nor «Δηλώστε…», and «Το παραστατικό» ⇒ 131 one step on,
 * with or without its receipt, nothing read; it stays in the cards' group, in its order.
 */
describe('🔴 w64-w7d · D-W64-7D: a payment with support on 135', () => {
	const words = (node: Element | null) => (node?.textContent ?? '').replace(/\s+/gu, ' ').trim();
	const support = (n: number, attemptId: string, kind: 'SALE' | 'REFUND' = 'SALE') =>
		item(n, 'manualReview', {
			status: 'PAYMENT_MANUAL_REVIEW',
			issueDate: '2026-11-13T16:02:00.000Z',
			attempt: { id: attemptId, status: 'MANUAL_REVIEW', kind },
			device: { name: 'Τερματικό ρεσεψιόν' }
		});

	it('🔴 w64-w7d · D-W64-7D: the card’s words and its ONE button — «Το παραστατικό» ⇒ 131 (`tillDocument`), no payment read, no message', async () => {
		const SUPPORT = id(0xa8);
		const { calls, messages } = open({
			pending: [support(8, SUPPORT), FULL[3]],
			attempts: {
				[SUPPORT]: { ...RUN, id: SUPPORT, phase: 'MANUAL_REVIEW', outcome: 'MANUAL_REVIEW' }
			},
			counters: { total: 2 }
		});
		await listed();
		const review = card('card', 8);
		expect(words(review.querySelector('p'))).toBe('Η πληρωμή πέρασε στην υποστήριξη · 40,00 €');
		expect(review).not.toHaveTextContent(/Δεν ξέρουμε|Δηλώστε|σε εξέλιξη/u);
		expect(review).toHaveTextContent('ΑΠΥ-Α 8');
		expect(review).toHaveAttribute('data-action', 'document');
		expect(within(review).queryByTestId('till-attention-card-declare')).toBeNull();
		const button = within(review).getByTestId('till-attention-card-document');
		expect(button).toHaveTextContent('Το παραστατικό');
		expect(button).toHaveAttribute('href', `/doctor/till-documents/${id(8)}`);
		// In the cards' group, before the one that runs (the server's order).
		expect(screen.getAllByTestId('till-attention-card').map((entry) => entry.dataset.id)).toEqual([
			id(8),
			id(129)
		]);
		await fireEvent.click(button);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/till-documents/${id(8)}`, {
			state: { tillDocument: { depth: 1 } },
			persistState: true
		});
		// The one that runs reads its own place; the one with support reads nothing.
		expect(calls.filter((call) => call.path.endsWith(`/payment-attempts/${SUPPORT}`))).toEqual([]);
		expect(messages()).toEqual([]);
	});

	it('🔴 w64-w7d · D-W64-7D: a refund with support — «Η επιστροφή πέρασε στην υποστήριξη», «Το παραστατικό»', async () => {
		open({ pending: [support(9, REFUND, 'REFUND')], counters: { total: 1 } });
		await listed();
		const review = card('card', 9);
		expect(words(review.querySelector('p'))).toBe('Η επιστροφή πέρασε στην υποστήριξη · 40,00 €');
		expect(review).toHaveAttribute('data-action', 'document');
	});
});
