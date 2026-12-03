import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import {
	SAMPLE_ACCOUNT_CODE,
	sampleAccount,
	sampleAccountServer,
	sampleDashboard,
	sampleLicences
} from '$modules/doctor-dashboard/api/account/account.sample';
import type { DoctorAccountPage } from '$modules/doctor-dashboard/lib/paths';
import Harness from './account.harness.svelte';

/*
 * Wave 5.3 · screen 94 «Λογαριασμός γιατρού» (U-240, D-W53-108): the hub and its three pages over the server stubbed at
 * `fetch` (the module's precedent) — the seed's `demo-doctor-review` by default (`w53-b9` §Β.6). A fixed clock (D-W53-08:
 * Saturday 14/11/2026 12:40, Athens). Made-up addresses only (`example.gr`).
 */
const NOW = Date.parse('2026-11-14T10:40:00.000Z');
type ServerInput = Parameters<typeof sampleAccountServer>[0];

function open(
	options: {
		page?: DoctorAccountPage | null;
		server?: ServerInput;
		expire?: () => void;
		before?: (server: ReturnType<typeof sampleAccountServer>) => void;
	} = {}
) {
	const server = sampleAccountServer(options.server);
	options.before?.(server);
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const onHub = vi.fn();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire: options.expire ?? vi.fn()
	});
	const view = render(Harness, {
		props: { client, toasts, onHub, session, page: options.page ?? null }
	});
	return { server, show, onHub, client, ...view };
}

const user = () => userEvent.setup({ delay: null });
const toastOf = (show: ReturnType<typeof vi.spyOn>) =>
	(show.mock.calls.at(-1)?.[0] as { message?: string } | undefined)?.message;
/** A row's words, each of its lines on its own: its name, what it holds, what it lacks, its note. */
const rowText = (testId: string) =>
	[...screen.getByTestId(testId).querySelectorAll('[data-slot^="doctor-account-row-"]')]
		.map((line) => line.textContent?.trim())
		.filter(Boolean)
		.join(' | ');
const rowHref = (testId: string) =>
	screen.getByTestId(testId).querySelector('a')?.getAttribute('href');

/** A file the doctor picks, set on the hidden input as the browser would (its type and weight are the browser's). */
function pick(content: string, name: string, type: string, size?: number) {
	const file = new File([content], name, { type });
	if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
	const input = screen.getByTestId('doctor-account-contract-input') as HTMLInputElement;
	Object.defineProperty(input, 'files', { configurable: true, value: [file] });
	fireEvent.change(input);
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('screen 94 · the hub (D-W53-108.2 … 108.7)', () => {
	it('🔴 D-W53-108.2 / 108.4 / 108.5 / 108.6 / 108.7 (`94-account/shots/m-hub.png`, `w-hub-1440.png`): the title; «Ενεργή άδεια έως …» with the next under review; «Οι άδειές σας»; «Υπηρεσίες eDoctor»; «Στοιχεία» — the email as the server hides it, the insurance, the terms', async () => {
		open();
		const hub = await screen.findByTestId('doctor-account');
		expect(within(hub).getByRole('heading', { level: 2 })).toHaveTextContent('Λογαριασμός γιατρού');
		expect(screen.getByTestId('doctor-account-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
		expect(screen.getByTestId('doctor-account-back')).toHaveClass('split:hidden');
		const box = screen.getByTestId('doctor-account-licence');
		expect(box).toHaveAttribute('data-tone', 'done');
		expect(box).toHaveTextContent('Ενεργή άδεια έως 31 Δεκεμβρίου 2026');
		expect(box).toHaveTextContent('Η επόμενη, για το 2027, είναι σε έλεγχο.');
		expect(rowText('doctor-account-row-licences')).toBe('Οι άδειές σας | Ιστορικό και ανανέωση');
		expect(rowHref('doctor-account-row-licences')).toBe(
			'/doctor/practice-settings/account/licences'
		);
		expect(screen.getByTestId('doctor-account-services-lead')).toHaveTextContent(
			'Ό,τι διαλέξατε στην εγγραφή. Για κάτι νέο, η ομάδα επικοινωνεί μαζί σας.'
		);
		expect(
			['search', 'appointments', 'payments'].map((id) => [
				screen
					.getByTestId(`doctor-account-service-${id}`)
					.textContent?.replace(/\s+/gu, ' ')
					.trim(),
				screen.getByTestId(`doctor-account-service-${id}`).getAttribute('data-state')
			])
		).toEqual([
			['Προφίλ στην αναζήτηση Σας βρίσκουν οι ασθενείς. Ενεργό', 'on'],
			['Online ραντεβού Κλείνουν από το προφίλ σας. Ενεργό', 'on'],
			['Ταμείο και αποδείξεις Αποδείξεις μέσα από το eDoctor. Θέλω να ενεργοποιηθεί', 'want']
		]);
		expect(rowText('doctor-account-row-email')).toBe(
			'Email επικοινωνίας | e***@example.gr · επαληθευμένο'
		);
		expect(rowHref('doctor-account-row-email')).toBe('/doctor/practice-settings/account/email');
		expect(rowText('doctor-account-row-insurance')).toBe(
			'Ασφάλιση αστικής ευθύνης | Ναι · Interamerican · λήξη 30 Ιουνίου 2027 · συμβόλαιο PDF'
		);
		expect(rowText('doctor-account-row-terms')).toBe(
			'Όροι για γιατρούς | Αποδεχτήκατε την έκδοση 1.0 στις 3 Νοεμβρίου 2026'
		);
		expect(rowHref('doctor-account-row-terms')).toBe('/legal/doctor-marketplace-terms');
		for (const id of ['email', 'insurance', 'terms']) {
			expect(screen.getByTestId(`doctor-account-row-${id}`)).not.toHaveAttribute('data-missing');
		}
	});

	it('🔴 D-W53-108.11 (`sw.js` `ac-want`): «Θέλω να ενεργοποιηθεί» — ONE `POST onboarding/activation-intent` (`wantsPayments: true`, the other two as read), the account read again; the team’s words as a toast and, from the server’s `wantsPayments`, in the button’s place; (negative) never `payments-interest`', async () => {
		const { server, show } = open({
			server: {
				account: sampleAccount({
					activationIntent: {
						wantsMarketplace: true,
						wantsAppointments: false,
						wantsPayments: false
					}
				})
			}
		});
		await screen.findByTestId('doctor-account');
		await user().click(screen.getByTestId('doctor-account-service-payments-want'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account-service-payments-asked')).toHaveTextContent(
				'Η ομάδα του eDoctor θα επικοινωνήσει μαζί σας για το ταμείο.'
			)
		);
		expect(server.callsOf('POST', '/activation-intent').map((call) => call.body)).toEqual([
			{ wantsMarketplace: true, wantsAppointments: false, wantsPayments: true }
		]);
		expect(server.callsOf('GET', '/doctor/profile/account')).toHaveLength(2);
		expect(toastOf(show)).toBe('Η ομάδα του eDoctor θα επικοινωνήσει μαζί σας για το ταμείο.');
		expect(screen.queryByTestId('doctor-account-service-payments-want')).toBeNull();
		expect(server.callsOf('POST', '/payments-interest')).toEqual([]);
	});

	it('🔴 D-W61-4X (`sw.js:923`): a till-only doctor — the profile and online booking «Θέλω να ενεργοποιηθεί», never «Σε παύση»; the profile’s press writes that one on (the till kept), its row takes the team’s words, booking keeps its button', async () => {
		const { server, show } = open({
			server: {
				dashboard: sampleDashboard({
					marketplace: { status: 'NONE', endsAt: null },
					payments: { status: 'ACTIVE', endsAt: '2026-12-31T21:59:59.999Z' }
				}),
				account: sampleAccount({
					activationIntent: {
						wantsMarketplace: false,
						wantsAppointments: false,
						wantsPayments: true
					}
				})
			}
		});
		await screen.findByTestId('doctor-account');
		expect(screen.getByTestId('doctor-account-service-search')).not.toHaveTextContent('Σε παύση');
		expect(screen.getByTestId('doctor-account-service-appointments-want')).toBeInTheDocument();
		await user().click(screen.getByTestId('doctor-account-service-search-want'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account-service-search-asked')).toHaveTextContent(
				'Η ομάδα του eDoctor θα επικοινωνήσει μαζί σας.'
			)
		);
		expect(server.callsOf('POST', '/activation-intent').map((call) => call.body)).toEqual([
			{ wantsMarketplace: true, wantsAppointments: false, wantsPayments: true }
		]);
		expect(toastOf(show)).toBe('Η ομάδα του eDoctor θα επικοινωνήσει μαζί σας.');
		expect(screen.getByTestId('doctor-account-service-appointments-want')).toBeInTheDocument();
		expect(screen.getByTestId('doctor-account-service-payments')).toHaveAttribute(
			'data-state',
			'on'
		);
	});

	it('🔴 D-W53-108.11: with no intent written (`activationIntent: null`) the press sends all three `true`', async () => {
		const { server } = open({ server: { account: sampleAccount({ activationIntent: null }) } });
		await screen.findByTestId('doctor-account');
		await user().click(screen.getByTestId('doctor-account-service-payments-want'));
		await screen.findByTestId('doctor-account-service-payments-asked');
		expect(server.callsOf('POST', '/activation-intent').map((call) => call.body)).toEqual([
			{ wantsMarketplace: true, wantsAppointments: true, wantsPayments: true }
		]);
		expect(server.callsOf('POST', '/payments-interest')).toEqual([]);
	});

	it('🔴 D-W53-108.11: the wish already written (`activationIntent.wantsPayments`) — the line, no button, after any read (a reload too); a press writes nothing', async () => {
		const { server, client } = open({
			server: {
				account: sampleAccount({
					activationIntent: { wantsMarketplace: true, wantsAppointments: true, wantsPayments: true }
				})
			}
		});
		await screen.findByTestId('doctor-account');
		expect(screen.getByTestId('doctor-account-service-payments')).toHaveAttribute(
			'data-state',
			'asked'
		);
		await client.resetQueries();
		await waitFor(() => expect(server.callsOf('GET', '/doctor/profile/account')).toHaveLength(2));
		await screen.findByTestId('doctor-account');
		expect(screen.getByTestId('doctor-account-service-payments-asked')).toHaveTextContent(
			'Η ομάδα του eDoctor θα επικοινωνήσει μαζί σας για το ταμείο.'
		);
		expect(screen.queryByTestId('doctor-account-service-payments-want')).toBeNull();
		expect(server.calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 D-W53-108.2 (`m-soon.png`): ending — the warm box «Η άδειά σας λήγει στις …», «Η ανανέωση είναι ήδη σε έλεγχο.»', async () => {
		open({
			server: {
				dashboard: sampleDashboard({
					notice: { kind: 'EXPIRING', category: 'MARKETPLACE', endsAt: '2026-12-04T21:59:59.999Z' }
				})
			}
		});
		const box = await screen.findByTestId('doctor-account-licence');
		expect(box).toHaveAttribute('data-tone', 'warm');
		expect(box).toHaveTextContent('Η άδειά σας λήγει στις 4 Δεκεμβρίου 2026');
		expect(box).toHaveTextContent('Η ανανέωση είναι ήδη σε έλεγχο.');
	});

	it('🔴 U-185.2 · D-W53-108.2 / 108.4 (`m-expired.png`): ended — the box of `sw.js:917`; «Προφίλ στην αναζήτηση» and «Online ραντεβού» «Σε παύση»', async () => {
		open({
			server: {
				dashboard: sampleDashboard({
					marketplace: { status: 'EXPIRED', endsAt: '2026-10-31T21:59:59.999Z' },
					notice: { kind: 'EXPIRED', category: 'MARKETPLACE', endsAt: '2026-10-31T21:59:59.999Z' }
				})
			}
		});
		const box = await screen.findByTestId('doctor-account-licence');
		expect(box).toHaveTextContent('Η άδειά σας έληξε στις 31 Οκτωβρίου 2026');
		expect(box).toHaveTextContent(
			'Δεν εμφανίζεστε στην αναζήτηση και δεν δέχεστε νέα ραντεβού. Τα ραντεβού που έχουν ήδη κλειστεί μένουν. Για ανανέωση, γράψτε μας.'
		);
		expect(screen.getByTestId('doctor-account-service-search')).toHaveTextContent('Σε παύση');
		expect(screen.getByTestId('doctor-account-service-appointments')).toHaveAttribute(
			'data-state',
			'off'
		);
	});

	it('🔴 D-W53-108.7 (`m-terms.png`): the version in force not accepted — the «λείπει» form, the text in force; one announced — its line and the announced text', async () => {
		open({
			server: {
				account: sampleAccount({
					terms: {
						documentCode: 'DOCTOR_MARKETPLACE_TERMS',
						version: '1.1',
						accepted: false,
						acceptedVersion: '1.0',
						acceptedAt: '2026-11-03T10:00:00.000Z',
						upcoming: null
					}
				})
			}
		});
		await screen.findByTestId('doctor-account');
		expect(rowText('doctor-account-row-terms')).toBe(
			'Όροι για γιατρούς | Νέα έκδοση 1.1: διαβάστε και αποδεχτείτε'
		);
		expect(screen.getByTestId('doctor-account-row-terms')).toHaveAttribute('data-missing', '');
		expect(rowHref('doctor-account-row-terms')).toBe('/legal/doctor-marketplace-terms');
	});

	it('🔴 D-W53-107.4: a newer version announced — «Νέα έκδοση 1.1, ισχύει από …», no dot, the announced text (no «Αποδέχομαι»)', async () => {
		open({
			server: {
				account: sampleAccount({
					terms: {
						documentCode: 'DOCTOR_MARKETPLACE_TERMS',
						version: '1.0',
						accepted: true,
						acceptedVersion: '1.0',
						acceptedAt: '2026-11-03T10:00:00.000Z',
						upcoming: { version: '1.1', effectiveAt: '2026-12-15T10:00:00.000Z' }
					}
				})
			}
		});
		await screen.findByTestId('doctor-account');
		expect(rowText('doctor-account-row-terms')).toBe(
			'Όροι για γιατρούς | Αποδεχτήκατε την έκδοση 1.0 στις 3 Νοεμβρίου 2026 | Νέα έκδοση 1.1, ισχύει από 15 Δεκεμβρίου 2026'
		);
		expect(screen.getByTestId('doctor-account-row-terms')).not.toHaveAttribute('data-missing');
		expect(rowHref('doctor-account-row-terms')).toBe(
			'/legal/doctor-marketplace-terms?edition=upcoming'
		);
	});

	it('🔴 D-W53-108.5: no contact email — the «λείπει» form', async () => {
		open({
			server: {
				account: sampleAccount({
					contactEmail: { notificationEmailMasked: null, verified: false, pending: null }
				})
			}
		});
		await screen.findByTestId('doctor-account');
		expect(rowText('doctor-account-row-email')).toBe(
			'Email επικοινωνίας | Προσθέστε email επικοινωνίας'
		);
		expect(screen.getByTestId('doctor-account-row-email')).toHaveAttribute('data-missing', '');
	});

	it('a read that got no answer says so with «Δοκιμάστε ξανά» (never an empty page), which reads it again', async () => {
		// The read tries once more by itself (its own `retry`): both answers refused.
		const { server } = open({
			before: (planted) => {
				planted.refuse('GET', '/doctor/profile/account', 500);
				planted.refuse('GET', '/doctor/profile/account', 500);
			}
		});
		expect(await screen.findByTestId('doctor-account-error')).toHaveTextContent(
			'Δεν μπορέσαμε να φορτώσουμε τη σελίδα'
		);
		expect(screen.queryByTestId('doctor-account')).toBeNull();
		await user().click(screen.getByTestId('doctor-account-retry'));
		await screen.findByTestId('doctor-account');
		expect(server.callsOf('GET', '/doctor/profile/account')).toHaveLength(3);
	});

	it('a `401` of a read ends the session ONCE', async () => {
		const expire = vi.fn();
		open({ expire, before: (planted) => planted.refuse('GET', '/doctor/me/licences', 401) });
		await screen.findByTestId('doctor-account-error');
		expect(expire).toHaveBeenCalledTimes(1);
	});
});

describe('screen 94 · «Οι άδειές σας» (D-W53-108.3, U-240.2)', () => {
	it('🔴 U-240.2 (`m-lic.png`, `w-lic-1440.png`): each licence — its kind, «{έναρξη} – {λήξη}», its pill; «‹» to the hub; «γράψτε μας» the Help Centre’s contact; only the list is read', async () => {
		const { server } = open({ page: 'licences' });
		const page = await screen.findByTestId('doctor-account-licences');
		expect(within(page).getByTestId('doctor-account-licences-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/account'
		);
		expect(screen.getByTestId('doctor-account-licences-lead')).toHaveTextContent(
			'Κάθε άδεια, με τη διάρκειά της. Για ανανέωση ή απορία, γράψτε μας.'
		);
		expect(
			screen
				.getAllByTestId('doctor-account-licence-row')
				.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual([
			'Προφίλ στην αναζήτηση και online ραντεβού 1 Ιανουαρίου 2027 – 31 Δεκεμβρίου 2027 Σε έλεγχο',
			'Προφίλ στην αναζήτηση και online ραντεβού 1 Ιανουαρίου 2026 – 31 Δεκεμβρίου 2026 Ενεργή',
			'Προφίλ στην αναζήτηση και online ραντεβού 1 Ιουλίου 2025 – 31 Δεκεμβρίου 2025 Έληξε',
			'Ταμείο και αποδείξεις 2 Μαρτίου 2024 – 28 Φεβρουαρίου 2025 Ανακλήθηκε'
		]);
		expect(screen.getByTestId('doctor-account-licences-foot')).toHaveTextContent(
			'Για ανανέωση, γράψτε μας. Η ομάδα του eDoctor ενεργοποιεί κάθε άδεια μετά από έλεγχο.'
		);
		expect(screen.getByTestId('doctor-account-licences-help')).toHaveAttribute(
			'href',
			'/help#help-contact'
		);
		expect(server.calls.map((call) => call.path)).toEqual(['/doctor/me/licences']);
	});

	it('🔴 U-65.6 (negative): a `REJECTED` licence, an unknown kind, markup — no row, never a page error, never HTML', async () => {
		const [pending] = sampleLicences();
		open({
			page: 'licences',
			server: {
				licences: [
					{ ...pending, status: 'REJECTED' },
					{ ...pending, category: '<img src=x onerror=alert(1)>' },
					pending
				]
			}
		});
		await screen.findByTestId('doctor-account-licences');
		expect(screen.getAllByTestId('doctor-account-licence-row')).toHaveLength(1);
		expect(document.querySelector('img')).toBeNull();
	});
});

describe('screen 94 · «Email επικοινωνίας» (D-W53-108.5, `w53-b9` §Β.5 / §Β.11)', () => {
	it('🔴 U-169 (`m-email.png`): «Τωρινό» as the server hides it, only to read; «Νέο email»; «Αποστολή κωδικού» locked until an address; «Άκυρο» writes nothing', async () => {
		const { server, onHub } = open({ page: 'email' });
		await screen.findByTestId('doctor-account-email');
		const current = screen.getByTestId('doctor-account-email-current');
		expect(current).toHaveValue('e***@example.gr');
		expect(current).toHaveAttribute('readonly');
		expect(screen.getByTestId('doctor-account-email')).toHaveTextContent(
			'Θα σας στείλουμε κωδικό στο νέο email. Αλλάζει μόλις τον γράψετε.'
		);
		expect(screen.getByTestId('doctor-account-email-send')).toBeDisabled();
		await user().click(screen.getByTestId('doctor-account-email-cancel'));
		expect(onHub).toHaveBeenCalledWith(false);
		expect(server.calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 D-W53-106.2 / 108.5 (`m-code.png`): «Αποστολή κωδικού» sends the NEW address; the code’s step names only the server’s masks; the code ALONE confirms it ⇒ «Το email άλλαξε.» and the hub', async () => {
		const { server, show, onHub } = open({ page: 'email' });
		await screen.findByTestId('doctor-account-email');
		const field = screen.getByTestId('doctor-account-email-new');
		expect(field).toHaveAttribute('maxlength', '254');
		await user().type(field, 'new@example.gr');
		await user().click(screen.getByTestId('doctor-account-email-send'));
		const code = await screen.findByTestId('doctor-account-code');
		expect(code).toHaveTextContent('Επιβεβαίωση email');
		expect(code).toHaveTextContent(
			'Στείλαμε κωδικό στο n***@example.gr. Γράψτε τον εδώ. Μέχρι τότε, τα email πάνε στο e***@example.gr.'
		);
		expect(code.textContent).not.toContain('new@example.gr');
		expect(server.callsOf('POST', '/verification-code').map((call) => call.body)).toEqual([
			{ notificationEmail: 'new@example.gr' }
		]);
		expect(screen.getByTestId('doctor-account-code-save')).toBeDisabled();
		await user().type(
			screen.getByRole('textbox', { name: /Κωδικός επιβεβαίωσης/u }),
			SAMPLE_ACCOUNT_CODE
		);
		await user().click(screen.getByTestId('doctor-account-code-save'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(true));
		expect(server.callsOf('POST', '/verify').map((call) => call.body)).toEqual([
			{ code: SAMPLE_ACCOUNT_CODE }
		]);
		expect(toastOf(show)).toBe('Το email άλλαξε.');
	});

	it('🔴 D-W53-107.12 (a return): with an address that waits, the page opens the code’s step at once; «Αποστολή ξανά» `{}` with «Στείλαμε νέο κωδικό.»; the code ALONE', async () => {
		const { server, show, onHub } = open({
			page: 'email',
			server: {
				account: sampleAccount({
					contactEmail: {
						notificationEmailMasked: 'e***@example.gr',
						verified: true,
						pending: {
							notificationEmailMasked: 'n***@example.gr',
							expiresAt: '2026-11-14T10:50:00.000Z'
						}
					}
				})
			}
		});
		const code = await screen.findByTestId('doctor-account-code');
		expect(code).toHaveTextContent('Στείλαμε κωδικό στο n***@example.gr.');
		await user().click(screen.getByTestId('doctor-account-code-resend'));
		await waitFor(() => expect(toastOf(show)).toBe('Στείλαμε νέο κωδικό.'));
		expect(server.callsOf('POST', '/verification-code').map((call) => call.body)).toEqual([{}]);
		// The server's own 30″: a second «Αποστολή ξανά» at once sends nothing and says how long to wait.
		await waitFor(() => expect(screen.getByTestId('doctor-account-code-resend')).toBeEnabled());
		await user().click(screen.getByTestId('doctor-account-code-resend'));
		expect(await screen.findByTestId('doctor-account-code-error')).toHaveTextContent(
			'Περιμένετε 30δ'
		);
		expect(server.callsOf('POST', '/verification-code')).toHaveLength(1);
		await user().type(
			screen.getByRole('textbox', { name: /Κωδικός επιβεβαίωσης/u }),
			SAMPLE_ACCOUNT_CODE
		);
		await user().click(screen.getByTestId('doctor-account-code-save'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(true));
		expect(server.callsOf('POST', '/verify').map((call) => call.body)).toEqual([
			{ code: SAMPLE_ACCOUNT_CODE }
		]);
	});

	it('🔴 D-W53-107.8 Π3: «Άκυρο» of the code’s step takes the address that waits back (`DELETE …/pending`) and leads to the hub', async () => {
		const { server, onHub } = open({
			page: 'email',
			server: {
				account: sampleAccount({
					contactEmail: {
						notificationEmailMasked: 'e***@example.gr',
						verified: true,
						pending: {
							notificationEmailMasked: 'n***@example.gr',
							expiresAt: '2026-11-14T10:50:00.000Z'
						}
					}
				})
			}
		});
		await screen.findByTestId('doctor-account-code');
		await user().click(screen.getByTestId('doctor-account-code-cancel'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(true));
		expect(server.callsOf('DELETE', '/notification-email/pending')).toHaveLength(1);
		expect(server.account().contactEmail.pending).toBeNull();
	});

	it('(negative) a wrong code, a spent one, the bound and a code that did not leave — each in the sign-up’s words; the page stays', async () => {
		const { server, onHub } = open({
			page: 'email',
			server: {
				account: sampleAccount({
					contactEmail: {
						notificationEmailMasked: 'e***@example.gr',
						verified: true,
						pending: {
							notificationEmailMasked: 'n***@example.gr',
							expiresAt: '2026-11-14T10:50:00.000Z'
						}
					}
				})
			}
		});
		await screen.findByTestId('doctor-account-code');
		const input = screen.getByRole('textbox', { name: /Κωδικός επιβεβαίωσης/u });
		await user().type(input, '111111');
		await user().click(screen.getByTestId('doctor-account-code-save'));
		expect(await screen.findByTestId('doctor-account-code-error')).toHaveTextContent(
			'Ο κωδικός δεν είναι σωστός. Δοκιμάστε ξανά.'
		);
		server.refuse('POST', '/verify', 401, 'EC009');
		await user().click(screen.getByTestId('doctor-account-code-save'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account-code-error')).toHaveTextContent(
				'Ο κωδικός έληξε. Ζητήστε νέο κωδικό.'
			)
		);
		expect(onHub).not.toHaveBeenCalled();
	});

	it('(negative) the code’s send refused: the bound (429) and a code that could not leave (`EC015`) — the address’s step stays, its words', async () => {
		const { server } = open({ page: 'email' });
		await screen.findByTestId('doctor-account-email');
		const field = screen.getByLabelText('Νέο email');
		await user().type(field, 'new@example.gr');
		server.refuse('POST', '/verification-code', 429, 'EC429');
		await user().click(screen.getByTestId('doctor-account-email-send'));
		expect(await screen.findByTestId('doctor-account-email-error')).toHaveTextContent(
			'Περιμένετε λίγο πριν ζητήσετε νέο κωδικό.'
		);
		server.refuse(
			'POST',
			'/verification-code',
			403,
			'EC015',
			'DOCTOR_NOTIFICATION_EMAIL_SEND_FAILED'
		);
		await user().click(screen.getByTestId('doctor-account-email-send'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account-email-error')).toHaveTextContent(
				'Δεν μπορέσαμε να στείλουμε τον κωδικό. Δοκιμάστε ξανά.'
			)
		);
		expect(screen.queryByTestId('doctor-account-code')).toBeNull();
	});

	it('a `401` that is no code’s ends the session', async () => {
		const expire = vi.fn();
		const { server } = open({ page: 'email', expire });
		await screen.findByTestId('doctor-account-email');
		await user().type(screen.getByLabelText('Νέο email'), 'new@example.gr');
		server.refuse('POST', '/verification-code', 401, 'EC401');
		await user().click(screen.getByTestId('doctor-account-email-send'));
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
	});
});

describe('screen 94 · «Ασφάλιση αστικής ευθύνης» (D-W53-108.6, U-240.3)', () => {
	const PDF = '%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\n%%EOF';
	const expiry = () => screen.getByLabelText('Λήξη συμβολαίου (προαιρετικό)') as HTMLInputElement;
	const save = () => screen.getByTestId('doctor-account-insurance-save');

	it('🔴 D-W53-108.6 (`m-ins.png`, `w-ins-1440.png`): the registration’s cards, the company (≤ 120), the end (not before today), the reminder’s line, the contract’s card and its help; «Αποθήκευση» locked until a change', async () => {
		open({ page: 'insurance' });
		const page = await screen.findByTestId('doctor-account-insurance');
		expect(page).toHaveTextContent('Έχετε ενεργό ασφαλιστικό συμβόλαιο αστικής ευθύνης;');
		expect(screen.getByTestId('doctor-account-insurance-answer-yes')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(screen.getByTestId('doctor-account-insurance-company')).toBeInTheDocument();
		expect(screen.getByLabelText('Ασφαλιστική εταιρεία (προαιρετικό)')).toHaveAttribute(
			'maxlength',
			'120'
		);
		expect(expiry()).toHaveValue('2027-06-30');
		expect(expiry()).toHaveAttribute('min', '2026-11-14');
		expect(page).toHaveTextContent('Σας θυμίζουμε τη λήξη 30 ημέρες πριν και την ημέρα που λήγει.');
		const card = screen.getByTestId('doctor-account-contract');
		expect(card).toHaveTextContent('Συμβόλαιο_αστικής_ευθύνης_2026.pdf');
		expect(card).toHaveTextContent('240 KB · ανέβηκε στις 3 Νοεμβρίου 2026');
		expect(card).not.toHaveTextContent('από την ομάδα του eDoctor');
		expect(screen.getByTestId('doctor-account-contract-help')).toHaveTextContent(
			'Μόνο PDF, έως 10 MB. Το βλέπετε εσείς και η ομάδα του eDoctor, ποτέ οι ασθενείς. Μπορεί να το ανεβάσει και η ομάδα για εσάς.'
		);
		expect(screen.getByTestId('doctor-account-contract-input')).toHaveAttribute(
			'accept',
			'application/pdf'
		);
		expect(save()).toBeDisabled();
		expect(screen.queryByTestId('doctor-account-insurance-team')).toBeNull();
	});

	it('🔴 D-W53-106.3 / 108.6 (negative): an end in the past, or more than ten years on, says so under the field and locks «Αποθήκευση»', async () => {
		const { server } = open({ page: 'insurance' });
		await screen.findByTestId('doctor-account-insurance');
		await user().clear(expiry());
		await user().type(expiry(), '2026-11-13');
		expect(await screen.findByText('Η λήξη δεν μπορεί να είναι στο παρελθόν.')).toBeInTheDocument();
		expect(save()).toBeDisabled();
		await user().clear(expiry());
		await user().type(expiry(), '2036-11-15');
		expect(
			await screen.findByText('Η λήξη δεν μπορεί να απέχει πάνω από 10 χρόνια.')
		).toBeInTheDocument();
		expect(save()).toBeDisabled();
		await user().clear(expiry());
		await user().type(expiry(), '2036-11-14');
		await waitFor(() => expect(save()).toBeEnabled());
		expect(server.calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 D-W53-108.6: the server’s 422 of the end in the same words under the field (a clock that differs); nothing else is written', async () => {
		const { server } = open({ page: 'insurance' });
		await screen.findByTestId('doctor-account-insurance');
		await user().clear(expiry());
		await user().type(expiry(), '2027-01-31');
		server.refuse('POST', '/liability', 422, 'EC422', 'DOCTOR_LIABILITY_EXPIRES_IN_PAST');
		await user().click(save());
		expect(await screen.findByText('Η λήξη δεν μπορεί να είναι στο παρελθόν.')).toBeInTheDocument();
		expect(server.callsOf('PUT')).toEqual([]);
	});

	it('🔴 D-W53-106.3 (`m-insno.png`): «Όχι» — «Η εταιρεία, η λήξη και το συμβόλαιο σβήνονται.»; «Αποθήκευση» writes ONLY the answer, never the contract ⇒ «Αποθηκεύτηκε.», the hub', async () => {
		const { server, show, onHub } = open({ page: 'insurance' });
		await screen.findByTestId('doctor-account-insurance');
		await user().click(screen.getByTestId('doctor-account-insurance-answer-no'));
		expect(screen.getByTestId('doctor-account-insurance-cleared')).toHaveTextContent(
			'Η εταιρεία, η λήξη και το συμβόλαιο σβήνονται.'
		);
		expect(screen.queryByTestId('doctor-account-contract')).toBeNull();
		await user().click(save());
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(true));
		expect(
			server.calls
				.filter((call) => call.method !== 'GET')
				.map((call) => [call.method, call.path, call.body])
		).toEqual([
			[
				'POST',
				'/doctor/onboarding/liability',
				{ liabilityInsurance: false, liabilityCompany: null, liabilityInsuranceExpiresAt: null }
			]
		]);
		expect(toastOf(show)).toBe('Αποθηκεύτηκε.');
	});

	it('🔴 D-W53-108.6 · U-65.6: a picked contract only a PDF of at most 10 MB whose bytes begin as one — else the help in the tone of a refusal and nothing kept', async () => {
		const { server } = open({ page: 'insurance' });
		await screen.findByTestId('doctor-account-insurance');
		pick('<html>', 'policy.pdf', 'text/html');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account-contract-help')).toHaveTextContent(
				'Μόνο PDF, έως 10 MB.'
			)
		);
		expect(screen.getByTestId('doctor-account-contract-help')).toHaveAttribute('role', 'alert');
		expect(save()).toBeDisabled();
		pick(PDF, 'big.pdf', 'application/pdf', 10 * 1024 * 1024 + 1);
		expect(screen.getByTestId('doctor-account-contract-help')).toHaveAttribute('role', 'alert');
		expect(save()).toBeDisabled();
		pick('<script>alert(1)</script>', 'fake.pdf', 'application/pdf');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account-contract-help')).toHaveAttribute('role', 'alert')
		);
		expect(save()).toBeDisabled();
		expect(screen.getByTestId('doctor-account-contract')).toHaveTextContent(
			'Συμβόλαιο_αστικής_ευθύνης_2026.pdf'
		);
		expect(document.querySelector('script')).toBeNull();
		expect(server.calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 D-W53-108.6 (`sw.js` `ac-save`): a new PDF and a new end — FIRST `POST onboarding/liability`, THEN `PUT` of the contract (`data:application/pdf;base64,…`, its name) ⇒ «Αποθηκεύτηκε.»', async () => {
		const { server, show, onHub } = open({ page: 'insurance' });
		await screen.findByTestId('doctor-account-insurance');
		await user().clear(expiry());
		await user().type(expiry(), '2027-12-31');
		pick(PDF, 'Νέο συμβόλαιο.pdf', 'application/pdf');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account-contract')).toHaveTextContent('Νέο συμβόλαιο.pdf')
		);
		expect(screen.getByTestId('doctor-account-contract-help')).not.toHaveAttribute('role');
		await user().click(save());
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(true));
		const writes = server.calls.filter((call) => call.method !== 'GET');
		expect(writes.map((call) => [call.method, call.path])).toEqual([
			['POST', '/doctor/onboarding/liability'],
			['PUT', '/doctor/profile/liability/contract']
		]);
		expect(writes[0].body).toEqual({
			liabilityInsurance: true,
			liabilityCompany: 'Interamerican',
			liabilityInsuranceExpiresAt: '2027-12-31T00:00:00.000Z'
		});
		const sent = writes[1].body as { file: string; fileName: string };
		expect(sent.file.startsWith('data:application/pdf;base64,JVBERi0')).toBe(true);
		expect(sent.fileName).toBe('Νέο συμβόλαιο.pdf');
		expect(Object.keys(sent)).toEqual(['file', 'fileName']);
		expect(toastOf(show)).toBe('Αποθηκεύτηκε.');
	});

	it('🔴 D-W53-108.6: only the contract changed — «Αφαίρεση» then «Αποθήκευση» sends ONLY `DELETE` of the contract', async () => {
		const { server, onHub } = open({ page: 'insurance' });
		await screen.findByTestId('doctor-account-insurance');
		await user().click(screen.getByTestId('doctor-account-contract-remove'));
		expect(screen.queryByTestId('doctor-account-contract')).toBeNull();
		expect(screen.getByTestId('doctor-account-contract-upload')).toHaveTextContent('Ανέβασμα PDF');
		await user().click(save());
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(true));
		expect(
			server.calls.filter((call) => call.method !== 'GET').map((call) => [call.method, call.path])
		).toEqual([['DELETE', '/doctor/profile/liability/contract']]);
	});

	it('(negative) the server refuses the PDF (422) after the insurance was kept — the help says so in the tone of a refusal; the page stays', async () => {
		const { server, onHub } = open({ page: 'insurance' });
		await screen.findByTestId('doctor-account-insurance');
		await user().type(screen.getByLabelText('Ασφαλιστική εταιρεία (προαιρετικό)'), ' Α.Ε.');
		pick(PDF, 'policy.pdf', 'application/pdf');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account-contract')).toHaveTextContent('policy.pdf')
		);
		server.refuse('PUT', '/liability/contract', 422, 'EC422');
		await user().click(save());
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account-contract-help')).toHaveAttribute('role', 'alert')
		);
		expect(onHub).not.toHaveBeenCalled();
		expect(server.callsOf('POST', '/liability')).toHaveLength(1);
	});

	it('🔴 U-240.3 (`m-insteam.png`): written and uploaded by the team — « από την ομάδα του eDoctor» on the card, and «Τα στοιχεία … τα ενημέρωσε η ομάδα του eDoctor στις …»', async () => {
		const liability = sampleAccount().liability;
		open({
			page: 'insurance',
			server: {
				account: sampleAccount({
					liability: {
						...liability,
						updatedBy: 'TEAM',
						updatedAt: '2026-11-10T09:00:00.000Z',
						contract: {
							...(liability.contract as NonNullable<typeof liability.contract>),
							uploadedBy: 'TEAM',
							uploadedAt: '2026-11-10T09:00:00.000Z'
						}
					}
				})
			}
		});
		await screen.findByTestId('doctor-account-insurance');
		expect(screen.getByTestId('doctor-account-contract')).toHaveTextContent(
			'240 KB · ανέβηκε στις 10 Νοεμβρίου 2026 από την ομάδα του eDoctor'
		);
		expect(screen.getByTestId('doctor-account-insurance-team')).toHaveTextContent(
			'Τα στοιχεία της ασφάλισης τα ενημέρωσε η ομάδα του eDoctor στις 10 Νοεμβρίου 2026.'
		);
	});

	it('`m-insnofile.png`: «Ναι» without a contract — «Ανέβασμα PDF»', async () => {
		const liability = sampleAccount().liability;
		open({
			page: 'insurance',
			server: { account: sampleAccount({ liability: { ...liability, contract: null } }) }
		});
		await screen.findByTestId('doctor-account-insurance');
		expect(screen.getByTestId('doctor-account-contract-upload')).toHaveTextContent('Ανέβασμα PDF');
		expect(screen.queryByTestId('doctor-account-contract')).toBeNull();
	});
});
