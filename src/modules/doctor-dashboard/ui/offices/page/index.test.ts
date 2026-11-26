import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { Session } from '$shared/state/session';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOfficeItem,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import Harness from './offices.harness.svelte';

/*
 * Wave 5.3 · screen 86 «Ιατρεία» (U-231, D-W53-22): the list with the server stubbed at `fetch` — the cards, «Κύριο», the
 * week or «Χωρίς ώρες», «Νέο ιατρείο» and its limit, the one just added, and the read's own states. Made-up offices only.
 */

type Answer = { status: number; data?: unknown };
function serve(answer: () => Answer) {
	const spy = vi.fn(async (input: string | URL | Request) => {
		const url = new URL(input instanceof Request ? input.url : String(input));
		if (!url.pathname.endsWith('/doctor/profile/offices')) {
			return new Response(JSON.stringify({ errorMessage: 'none' }), { status: 404 });
		}
		const { status, data } = answer();
		return status === 200
			? new Response(JSON.stringify({ status: 'success', message: '', data }), { status })
			: new Response(JSON.stringify({ errorCode: 'EC000', errorMessage: 'refused' }), { status });
	});
	vi.stubGlobal('fetch', spy);
	return spy;
}

function open(props: { session?: Session; added?: string | null; locale?: 'el' | 'en' } = {}) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	return render(Harness, { props: { client, ...props } });
}

const settled = (view: string) =>
	waitFor(() => expect(screen.getByTestId('doctor-offices')).toHaveAttribute('data-view', view));
const plain = (node: Element) => (node.textContent ?? '').replace(/\s+/gu, ' ').trim();

afterEach(() => {
	vi.unstubAllGlobals();
});

const TEN = Array.from({ length: 10 }, (_, index) =>
	sampleOfficeItem({
		id: `0193d000-0000-7000-8000-0000000001${String(index).padStart(2, '0')}`,
		street: `Οδός ${index + 1}`,
		streetNumber: `${index + 1}`,
		city: 'Αθήνα',
		postalCode: '10563',
		isPrimary: index === 0,
		floor: 0
	})
);

describe('«Ιατρεία» of the doctor (wave 5.3 · screen 86)', () => {
	it('🔴 U-231 · D-W53-22: the title, the lead, «Νέο ιατρείο», the cards in the server’s order — «Κύριο» on the first, the week in one line or the pink «Χωρίς ώρες» — and what «Κύριο» means', async () => {
		serve(() => ({ status: 200, data: sampleOffices() }));
		open();
		await settled('ready');
		expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Ιατρεία');
		expect(screen.getByTestId('doctor-offices-lead')).toHaveTextContent(
			'Τα ιατρεία όπου δέχεστε ασθενείς. Στο καθένα σας κλείνουν ραντεβού στις ώρες του.'
		);
		const add = screen.getByTestId('doctor-offices-new');
		expect(add.tagName.toLowerCase()).toBe('a');
		expect(add).toHaveAttribute('href', '/doctor/practice-settings/offices/new');
		expect(add).toHaveTextContent('Νέο ιατρείο');
		expect(add.className).not.toMatch(/hover:/u);
		expect(screen.queryByTestId('doctor-offices-limit')).toBeNull();
		const cards = within(screen.getByTestId('doctor-offices-list')).getAllByRole('listitem');
		expect(cards.map(plain)).toEqual([
			'Κύριο Λεωφ. Κηφισίας 120 115 26 Αθήνα · 2ος όροφος Δευτέρα–Παρασκευή · 09:00–17:00',
			'Πατησίων 45 106 81 Αθήνα · 1ος όροφος Χωρίς ώρες: δεν σας κλείνουν ραντεβού εδώ'
		]);
		const first = screen.getByTestId(`doctor-office-${SAMPLE_OFFICE_A}`);
		expect(first).toHaveAttribute('data-primary');
		expect(first.querySelector('img')).toHaveAttribute(
			'src',
			'https://media.example.test/offices/a1-sm.jpg'
		);
		const second = screen.getByTestId(`doctor-office-${SAMPLE_OFFICE_B}`);
		expect(second.querySelector('img')).toBeNull();
		expect(second.querySelector('[data-slot="house-cross"]')).not.toBeNull();
		expect(second.querySelector('[data-slot="doctor-office-no-hours"]')).toHaveClass('text-accent');
		expect(screen.getByTestId('doctor-offices-foot')).toHaveTextContent(
			'Κύριο είναι το πρώτο ιατρείο που προσθέσατε: ανοίγει πρώτο στη σελίδα σας και όταν κλείνουν ραντεβού.'
		);
	});

	// Card w53-w2 (D-W53-40, §2 of the card: «Η κάρτα της 86 πατιέται (με «›»)»): rewrites D-W53-22's «a card is NOT
	// pressed in 86» — screen 87 brings the office's page now.
	it('🔴 D-W53-40: each card is ONE link to its office (screen 87), with «›» at its end — no other target in the list', async () => {
		serve(() => ({ status: 200, data: sampleOffices() }));
		open();
		await settled('ready');
		const list = screen.getByTestId('doctor-offices-list');
		const links = list.querySelectorAll('a');
		expect(links).toHaveLength(2);
		expect(links[0]).toHaveAttribute(
			'href',
			`/doctor/practice-settings/offices/${SAMPLE_OFFICE_A}`
		);
		expect(links[1]).toHaveAttribute(
			'href',
			`/doctor/practice-settings/offices/${SAMPLE_OFFICE_B}`
		);
		expect(list.querySelectorAll('button, [role="button"]')).toHaveLength(0);
		for (const link of links) {
			expect(link.querySelector('[data-icon="chevron-forward"]')).not.toBeNull();
			expect(link).toHaveClass('min-h-touch', 'w-full');
		}
	});

	it('🔴 U-231.1 · D-W53-12: at ten offices «Νέο ιατρείο» is out — no address to follow — and the page says why', async () => {
		serve(() => ({ status: 200, data: TEN }));
		open();
		await settled('ready');
		const add = screen.getByTestId('doctor-offices-new');
		expect(add).not.toHaveAttribute('href');
		expect(add).toHaveAttribute('aria-disabled', 'true');
		expect(screen.getByTestId('doctor-offices-limit')).toHaveTextContent(
			'Έχετε 10 ιατρεία, όσα επιτρέπονται.'
		);
		expect(within(screen.getByTestId('doctor-offices-list')).getAllByRole('listitem')).toHaveLength(
			10
		);
	});

	it('🔴 D-W53-22 (`sw.js` `ofNew`): the office just added stands marked — the dark edge — and no other', async () => {
		serve(() => ({ status: 200, data: sampleOffices() }));
		open({ added: SAMPLE_OFFICE_B });
		await settled('ready');
		const added = screen.getByTestId(`doctor-office-${SAMPLE_OFFICE_B}`);
		expect(added).toHaveAttribute('data-added');
		// D-W53-40: the edge is the card's link's own now (the whole card is the link) — path only, the same look.
		expect(added.querySelector('[data-slot="doctor-office-card"]')).toHaveClass(
			'border-foreground',
			'ring-1',
			'ring-foreground',
			'ring-inset'
		);
		expect(screen.getByTestId(`doctor-office-${SAMPLE_OFFICE_A}`)).not.toHaveAttribute(
			'data-added'
		);
	});

	it('the read’s states: the wait, then a failure with «Δοκιμάστε ξανά» that asks again', async () => {
		let status = 503;
		const spy = serve(() => ({ status, data: sampleOffices() }));
		open();
		expect(screen.getByTestId('doctor-offices-loading')).toHaveAttribute('aria-busy', 'true');
		await settled('failed');
		expect(screen.getByTestId('doctor-offices-error')).toHaveTextContent(
			'Δεν μπορέσαμε να φορτώσουμε τη σελίδα.'
		);
		status = 200;
		screen.getByTestId('doctor-offices-retry').click();
		await settled('ready');
		expect(spy.mock.calls.length).toBeGreaterThanOrEqual(2);
	});

	it('U-65.6 · U-84: a street of the server is a text node, never markup; a `401` ends the session once', async () => {
		serve(() => ({
			status: 200,
			data: [
				sampleOfficeItem({
					id: SAMPLE_OFFICE_A,
					street: '<img src=x onerror=alert(1)>',
					streetNumber: '1',
					city: 'Αθήνα',
					postalCode: '10563'
				})
			]
		}));
		open();
		await settled('ready');
		const card = screen.getByTestId(`doctor-office-${SAMPLE_OFFICE_A}`);
		expect(card.querySelector('img')).toBeNull();
		expect(within(card).getByText('<img src=x onerror=alert(1)> 1')).toBeInTheDocument();
		vi.unstubAllGlobals();

		const expire = vi.fn();
		serve(() => ({ status: 401 }));
		const session = new Session({
			status: () => 'member',
			member: () => ({ firstName: 'Ελένη' }),
			signOut: async () => undefined,
			expire
		});
		const view = open({ session });
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
		view.unmount();
	});
});
