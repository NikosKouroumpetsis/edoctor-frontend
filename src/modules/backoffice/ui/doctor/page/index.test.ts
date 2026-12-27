import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page as appPage } from '$app/state';
import type { StaffRole } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	sampleAccountId,
	sampleBlocker,
	sampleDoctorCard,
	sampleDoctorId,
	sampleLicense,
	sampleReadiness
} from '$modules/backoffice/api/doctors/doctors.sample';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import Harness from './doctor.harness.svelte';

/*
 * Wave 7.2 · screens 146 and 149, one doctor's card: the page, «Έγκριση» and «Λογαριασμός» with the server stubbed at
 * `fetch`. Made-up people and ids only.
 */

const ID = sampleDoctorId(1);
const ACCOUNT = sampleAccountId(1);
const VERIFICATION = `/doctor/activation/${ID}/verification`;
const BAN = `/auth/bans/user/${ACCOUNT}`;
const WAITING = sampleDoctorCard(1, {
	approval: 'waiting',
	marketplace: null,
	approvalInfo: { at: null, byName: null, note: null },
	readiness: sampleReadiness(
		[
			sampleBlocker('DOCTOR_NOT_ADMIN_VERIFIED', 'adminVerified'),
			sampleBlocker('MARKETPLACE_LICENSE_INACTIVE', 'marketplaceLicensed')
		],
		{ capabilities: { publicVisible: false, marketplaceLicensed: false } }
	)
});

type Write = { method: string; path: string; body: unknown };
let writes: Write[] = [];
let reads = 0;
let card: unknown;
let cardStatus = 200;
let write: (press: Write) => number | Promise<number> = () => 200;

/** The server: the card as it stands, and `write` answering the status of each write. */
function serve(next: unknown, status = 200) {
	card = next;
	cardStatus = status;
	write = () => 200;
	writes = [];
	reads = 0;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string, init: RequestInit = {}) => {
			const path = new URL(String(input)).pathname.replace(/^.*\/api\/v1/u, '');
			if (path === '/auth/staff/me') return new Response('{"data":{}}');
			const method = init.method ?? 'GET';
			let answer = cardStatus;
			if (method === 'GET') reads += 1;
			else {
				const press = { method, path, body: init.body ? JSON.parse(String(init.body)) : undefined };
				writes.push(press);
				answer = await write(press);
			}
			return new Response(JSON.stringify({ status: 'x', message: 'x', data: card }), {
				status: answer
			});
		})
	);
}

let toasts = new ToastState();
let client = new QueryClient();
function open(role: StaffRole = 'ADMIN', locale: 'el' | 'en' = 'el') {
	return render(Harness, { props: { client, doctorId: ID, role, toasts, locale } });
}
const settled = (state: string) =>
	waitFor(() =>
		expect(screen.getByTestId('backoffice-doctor')).toHaveAttribute('data-state', state)
	);
const user = userEvent.setup();

beforeEach(() => {
	forgetStaffSession();
	appPage.state = {};
	toasts = new ToastState();
	client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } } });
});
afterEach(() => {
	toasts.dismiss();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('the card', () => {
	it('the head, then every section in the contract’s order', async () => {
		serve(sampleDoctorCard(1));
		open();
		expect(screen.getByTestId('backoffice-doctor-loading')).toHaveAttribute('aria-busy', 'true');
		await settled('ready');
		expect(screen.getByRole('heading', { level: 1, name: 'Νίκος Αλεξίου' })).toBeInTheDocument();
		expect(screen.getByTestId('doctor-place')).toHaveTextContent('Καρδιολόγος · Αθήνα');
		expect(screen.getByTestId('doctor-tag-approval')).toHaveTextContent('Με έγκριση');
		expect(screen.getByTestId('doctor-public')).toHaveAttribute('href', '/doctors/nikos-alexiou');
		expect(screen.getByTestId('doctor-public')).toHaveAttribute('rel', 'noopener');
		const order = [
			screen.getByTestId('doctor-approval'),
			...screen.getAllByTestId('part').slice(0, 2),
			screen.getByTestId('doctor-contact'),
			screen.getAllByTestId('part')[2],
			screen.getByTestId('doctor-account')
		];
		order.reduce((before, after) => {
			expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			return after;
		});
		expect(reads).toBe(1);
	});

	it('a profile no visitor can open has no link', async () => {
		serve(
			sampleDoctorCard(1, {
				readiness: sampleReadiness([], { capabilities: { publicVisible: false } })
			})
		);
		open();
		await settled('ready');
		expect(screen.queryByTestId('doctor-public')).not.toBeInTheDocument();
	});

	it('what a doctor typed is text, whatever it holds (U-65.6)', async () => {
		const evil = '<img src=x onerror=alert(1)>';
		serve(
			sampleDoctorCard(1, {
				name: evil,
				approvalInfo: { at: null, byName: evil, note: evil }
			})
		);
		const { container } = open();
		await settled('ready');
		expect(screen.getByTestId('doctor-name')).toHaveTextContent(evil);
		expect(container.querySelector('img')).toBeNull();
	});

	it.each([
		[404, 'missing', 'Αυτός ο γιατρός δεν υπάρχει'],
		[403, 'denied', 'Δεν έχετε πρόσβαση εδώ'],
		[500, 'failed', 'Δεν μπορέσαμε να φορτώσουμε τον γιατρό']
	] as const)('%i ⇒ %s', async (status, state, title) => {
		serve(null, status);
		open();
		await settled(state);
		expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
	});

	it('an answer that names no doctor is a failure, and a press tries again', async () => {
		serve({ doctorId: 'x' });
		open();
		await settled('failed');
		card = sampleDoctorCard(1);
		await user.click(screen.getByRole('button', { name: 'Δοκιμάστε ξανά' }));
		await settled('ready');
	});

	it('401: it waits, the frame goes to the sign-in', async () => {
		serve(null, 401);
		open();
		await waitFor(() => expect(reads).toBe(1));
		await settled('loading');
	});

	it('«‹» goes back one step when the list opened it, else to the list in place', async () => {
		serve(sampleDoctorCard(1));
		const go = vi.spyOn(history, 'go').mockImplementation(() => undefined);
		appPage.state = { backofficeDoctor: { depth: 1 } };
		const first = open();
		await user.click(screen.getByTestId('backoffice-doctor-back'));
		expect(go).toHaveBeenCalledWith(-1);
		first.unmount();
		appPage.state = {};
		open();
		await user.click(screen.getByTestId('backoffice-doctor-back'));
		expect(goto).toHaveBeenCalledWith('/backoffice/doctors?view=waiting', { replace: true });
	});

	it('«Αντιγραφή» takes the mobile as it is dialled, and says when it could not', async () => {
		serve(sampleDoctorCard(1, { taxNumber: null }));
		open();
		await settled('ready');
		const copied = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
		await user.click(screen.getByRole('button', { name: 'Αντιγραφή: Κινητό' }));
		expect(copied).toHaveBeenCalledWith('+306977654321');
		await waitFor(() => expect(toasts.current?.message).toBe('Αντιγράφηκε: Κινητό'));
		copied.mockRejectedValue(new Error('denied'));
		await user.click(screen.getByRole('button', { name: 'Αντιγραφή: Email' }));
		await waitFor(() => expect(toasts.current?.tone).toBe('danger'));
		expect(screen.getByTestId('doctor-contact-tax-number')).toHaveTextContent('Δεν έχει δοθεί');
		expect(screen.queryByTestId('doctor-contact-tax-number-copy')).not.toBeInTheDocument();
	});

	it('in English every word is English', async () => {
		serve(WAITING);
		open('ADMIN', 'en');
		await settled('ready');
		expect(screen.getByTestId('doctor-approval')).not.toHaveTextContent(/[α-ωά-ώ]/iu);
		expect(screen.getByTestId('doctor-account')).not.toHaveTextContent(/[α-ωά-ώ]/iu);
	});
});

describe('«Έγκριση» (screen 146)', () => {
	it.each(['ADMIN', 'SEMI_ADMIN', 'SUPPORT'] as const)(
		'%s approves, with a clear warning of what is missing',
		async (role) => {
			serve(WAITING);
			open(role);
			await settled('ready');
			const missing = screen.getByTestId('doctor-missing');
			expect(missing).toHaveTextContent('Για να φαίνεται στην αναζήτηση');
			expect(missing).toHaveTextContent('Δεν έχει άδεια Marketplace που ισχύει σήμερα.');
			await user.click(screen.getByTestId('doctor-approval-approve'));
			expect(await screen.findByTestId('doctor-approve-warning')).toHaveTextContent(
				'δεν θα φαίνεται στην αναζήτηση'
			);
			await user.type(screen.getByTestId('doctor-approve-note'), 'Τηλεφωνικά');
			write = () => {
				card = sampleDoctorCard(1);
				return 200;
			};
			const listRead = vi.spyOn(client, 'invalidateQueries');
			await user.click(screen.getByTestId('doctor-approve-confirm'));
			await waitFor(() => expect(screen.queryByTestId('doctor-approve')).not.toBeInTheDocument());
			expect(writes).toEqual([
				{ method: 'POST', path: VERIFICATION, body: { verificationNote: 'Τηλεφωνικά' } }
			]);
			expect(toasts.current?.message).toBe('Η έγκριση δόθηκε');
			expect(screen.getByTestId('doctor-approval')).toHaveTextContent('Εγκρίθηκε 24/12/2026');
			expect(screen.queryByTestId('doctor-approval-approve')).not.toBeInTheDocument();
			expect(listRead.mock.calls.map(([filters]) => filters?.queryKey)).toEqual(
				expect.arrayContaining([
					backofficeQueryKeys.doctors(),
					backofficeQueryKeys.summary(),
					backofficeQueryKeys.history(),
					backofficeQueryKeys.doctor(ID)
				])
			);
		}
	);

	it('nothing missing: it says so, and the window warns of nothing', async () => {
		serve(sampleDoctorCard(1, { approval: 'waiting' }));
		open();
		await settled('ready');
		expect(screen.getByTestId('doctor-missing-nothing')).toBeInTheDocument();
		await user.click(screen.getByTestId('doctor-approval-approve'));
		expect(await screen.findByTestId('doctor-approve-happens')).toHaveTextContent(
			'Το προφίλ φαίνεται αμέσως στην αναζήτηση.'
		);
		expect(screen.queryByTestId('doctor-approve-warning')).not.toBeInTheDocument();
	});

	it('a note of two letters says nothing: it is asked for again, or left empty', async () => {
		serve(WAITING);
		open();
		await settled('ready');
		await user.click(screen.getByTestId('doctor-approval-approve'));
		const note = await screen.findByTestId('doctor-approve-note');
		await user.type(note, 'οκ');
		await user.click(screen.getByTestId('doctor-approve-confirm'));
		expect(screen.getByRole('alert')).toHaveTextContent('τουλάχιστον 3 χαρακτήρες');
		expect(writes).toEqual([]);
		await user.clear(note);
		await user.click(screen.getByTestId('doctor-approve-confirm'));
		await waitFor(() => expect(writes).toHaveLength(1));
		expect(writes[0].body).toEqual({});
	});

	it('a sign-up left in the middle that was approved offers only the withdrawal', async () => {
		serve(sampleDoctorCard(1, { approval: 'incomplete' }));
		open();
		await settled('ready');
		expect(screen.queryByTestId('doctor-approval-approve')).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Ανάκληση έγκρισης' })).toBeInTheDocument();
	});

	it('🔴 (negative) a sign-up left in the middle without an approval offers neither: the server takes none before its end', async () => {
		serve(
			sampleDoctorCard(1, {
				approval: 'incomplete',
				approvalInfo: null,
				readiness: sampleReadiness([], { capabilities: { adminVerified: false } })
			})
		);
		open();
		await settled('ready');
		expect(screen.queryByTestId('doctor-approval-approve')).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Ανάκληση έγκρισης' })).not.toBeInTheDocument();
	});

	it('two quick presses are one write, and a failure keeps the window and the note', async () => {
		serve(WAITING);
		open();
		await settled('ready');
		await user.click(screen.getByTestId('doctor-approval-approve'));
		await user.type(await screen.findByTestId('doctor-approve-note'), 'Σημείωση');
		let release: (status: number) => void = () => undefined;
		write = () => new Promise<number>((resolve) => (release = resolve));
		const confirm = screen.getByTestId('doctor-approve-confirm');
		confirm.click();
		confirm.click();
		await waitFor(() => expect(writes).toHaveLength(1));
		release(500);
		expect(await screen.findByTestId('doctor-approve-failure')).toHaveTextContent(
			'Δεν αποθηκεύτηκε'
		);
		expect(screen.getByTestId('doctor-approve-note')).toHaveValue('Σημείωση');
		expect(writes).toHaveLength(1);
	});

	it('409: somebody else was first — the card is read again, the words stay', async () => {
		serve(WAITING);
		open();
		await settled('ready');
		await user.click(screen.getByTestId('doctor-approval-approve'));
		write = () => 409;
		await user.click(await screen.findByTestId('doctor-approve-confirm'));
		expect(await screen.findByTestId('doctor-approve-failure')).toHaveTextContent('Κάποιος άλλος');
		await waitFor(() => expect(reads).toBe(2));
	});

	it('a readiness that was not read says so, never «nothing is missing»', async () => {
		serve(sampleDoctorCard(1, { approval: 'waiting', readiness: null }));
		open();
		await settled('ready');
		expect(screen.getByTestId('doctor-missing-unread')).toBeInTheDocument();
		expect(screen.queryByTestId('doctor-missing-nothing')).not.toBeInTheDocument();
	});

	it('an approval this build cannot read offers no decision', async () => {
		serve(sampleDoctorCard(1, { approval: 'on-hold' }));
		open();
		await settled('ready');
		expect(screen.queryByTestId('doctor-approval-approve')).not.toBeInTheDocument();
		expect(screen.queryByTestId('doctor-approval-action')).not.toBeInTheDocument();
	});

	it.each(['ADMIN', 'SEMI_ADMIN'] as const)(
		'%s takes it back, only with a reason',
		async (role) => {
			serve(sampleDoctorCard(1));
			open(role);
			await settled('ready');
			await user.click(screen.getByRole('button', { name: 'Ανάκληση έγκρισης' }));
			await user.click(await screen.findByTestId('doctor-withdraw-confirm'));
			expect(writes).toEqual([]);
			await user.type(screen.getByTestId('doctor-withdraw-reason'), 'Έληξε η ασφάλεια');
			write = () => {
				card = sampleDoctorCard(1, {
					approval: 'withdrawn',
					approvalInfo: { at: '2026-12-26T10:00:00.000Z', byName: null, note: 'Έληξε η ασφάλεια' }
				});
				return 200;
			};
			await user.click(screen.getByTestId('doctor-withdraw-confirm'));
			await waitFor(() =>
				expect(screen.getByTestId('doctor-approval')).toHaveTextContent('Λόγος: Έληξε η ασφάλεια')
			);
			expect(writes).toEqual([
				{ method: 'DELETE', path: VERIFICATION, body: { reason: 'Έληξε η ασφάλεια' } }
			]);
		}
	);
});

describe('«Λογαριασμός» (screen 149)', () => {
	it('the support sees how the account stands and no button of a withdrawal or a ban', async () => {
		serve(sampleDoctorCard(1));
		open('SUPPORT');
		await settled('ready');
		expect(screen.getByTestId('doctor-account')).toHaveTextContent(
			'Ενεργός λογαριασμός, από 3/12/2026'
		);
		for (const name of ['Αποκλεισμός λογαριασμού', 'Ανάκληση έγκρισης']) {
			expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
		}
	});

	it('a ban with its reason: the account, not the doctor, is what is closed', async () => {
		serve(sampleDoctorCard(1));
		open('SEMI_ADMIN');
		await settled('ready');
		await user.click(screen.getByTestId('doctor-account-ban'));
		const dialog = await screen.findByTestId('doctor-ban');
		expect(dialog).toHaveTextContent('Αποσυνδέεται αμέσως από όλες τις συσκευές');
		await user.type(within(dialog).getByTestId('doctor-ban-reason'), 'Ψεύτικα στοιχεία');
		write = () => {
			card = sampleDoctorCard(1, {
				banned: true,
				ban: { at: '2026-12-26T10:00:00.000Z', reason: 'Ψεύτικα στοιχεία', byName: 'Μάνος Ρήγας' }
			});
			return 200;
		};
		await user.click(within(dialog).getByTestId('doctor-ban-confirm'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account')).toHaveTextContent('Λόγος: Ψεύτικα στοιχεία')
		);
		expect(writes).toEqual([
			{
				method: 'PUT',
				path: BAN,
				body: { type: 'PERMANENTLY', reason: 'Ψεύτικα στοιχεία' }
			}
		]);
		expect(toasts.current?.message).toBe('Ο λογαριασμός αποκλείστηκε');
		expect(screen.getByTestId('doctor-tag-ban')).toBeInTheDocument();
		expect(screen.getByTestId('doctor-account-lift')).toBeInTheDocument();
	});

	it('the lifting, with its reason too; 403 keeps the window and the words', async () => {
		serve(sampleDoctorCard(1, { banned: true, ban: { at: null, reason: 'Λάθος', byName: null } }));
		open();
		await settled('ready');
		await user.click(screen.getByTestId('doctor-account-lift'));
		await user.type(await screen.findByTestId('doctor-ban-reason'), 'Διορθώθηκαν');
		write = () => 403;
		await user.click(screen.getByTestId('doctor-ban-confirm'));
		expect(await screen.findByTestId('doctor-ban-failure')).toHaveTextContent(
			'Η ενέργεια δεν έγινε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.'
		);
		expect(screen.getByTestId('doctor-ban-reason')).toHaveValue('Διορθώθηκαν');
		expect(writes).toEqual([{ method: 'DELETE', path: BAN, body: { reason: 'Διορθώθηκαν' } }]);
	});

	it('a ban a colleague has lifted already: the server’s 404 reads as that, and the card is fresh', async () => {
		serve(sampleDoctorCard(1, { banned: true, ban: { at: null, reason: 'Λάθος', byName: null } }));
		open();
		await settled('ready');
		await user.click(screen.getByTestId('doctor-account-lift'));
		await user.type(await screen.findByTestId('doctor-ban-reason'), 'Διορθώθηκαν');
		write = () => {
			card = sampleDoctorCard(1);
			return 404;
		};
		await user.click(screen.getByTestId('doctor-ban-confirm'));
		expect(await screen.findByTestId('doctor-ban-failure')).toHaveTextContent('Κάποιος άλλος');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-account')).toHaveTextContent('Ενεργός λογαριασμός')
		);
		expect(screen.getByTestId('doctor-ban')).toHaveTextContent('Άρση αποκλεισμού;');
	});
});

describe('every kind of doctor (U-324)', () => {
	it.each([
		['the till alone', { marketplace: null, payments: sampleLicense('active') }, 'Μόνο Πληρωμές'],
		['both', { payments: sampleLicense('active') }, 'Marketplace και Πληρωμές'],
		['an ended licence', { marketplace: sampleLicense('expired') }, 'Ληγμένη άδεια'],
		[
			'a sign-up left in the middle',
			{ approval: 'incomplete', marketplace: null, name: null, publicSlug: null },
			'Χωρίς άδεια'
		]
	])('%s', async (_, patch, tag) => {
		serve(sampleDoctorCard(1, patch));
		open();
		await settled('ready');
		expect(screen.getByTestId('doctor-tag-licenses')).toHaveTextContent(tag);
		expect(screen.getByTestId('doctor-account')).toBeInTheDocument();
	});
});
