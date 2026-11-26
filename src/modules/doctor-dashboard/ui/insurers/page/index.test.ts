import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { sampleInsurersServer } from '$modules/doctor-dashboard/api/insurers/insurers.sample';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import Harness from './insurers.harness.svelte';

/*
 * Wave 5.3 · screen 88 «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» (U-234, D-W53-57 / 58): the page and «Σε ποια ιατρεία;» with the
 * server stubbed at `fetch` (the module's precedent). The server's own catalogue; made-up offices.
 */

type Pick = { id: string; officeIds?: string[] };

/** The prototype's choice (`sw.js` `foSaved`): EOPYY only at the first office, two private insurers everywhere. */
const PROTOTYPE: Pick[] = [
	{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] },
	{ id: 'INTERAMERICAN' },
	{ id: 'NN_ORANGE_HEALTH' }
];

function serve(picks: Pick[] = PROTOTYPE, offices: () => unknown[] = sampleOffices) {
	const server = sampleInsurersServer({ picks, offices });
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	return server;
}

function open(
	options: {
		session?: Session;
		toasts?: ToastState;
		locale?: 'el' | 'en';
	} = {}
) {
	const client = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } }
	});
	const onClose = vi.fn();
	const view = render(Harness, { props: { client, onClose, ...options } });
	return { client, onClose, ...view };
}

const ready = () => screen.findByTestId('doctor-insurers');
type List = 'yours' | 'public' | 'private' | 'found';
const boxes = (list: List) => {
	const group = screen.queryByTestId(`doctor-insurers-${list}`);
	return group ? within(group).getAllByRole('checkbox') : [];
};
const names = (list: List) =>
	boxes(list).map((box) => box.querySelector('span > span')?.textContent?.trim());
const everyBox = () => (['yours', 'public', 'private', 'found'] as const).flatMap(boxes);
const row = (id: string) => {
	const found = everyBox().find((box) => box.getAttribute('data-value') === id);
	if (!found) throw new Error(`no row ${id}`);
	return found;
};
const chosen = () =>
	everyBox()
		.filter((box) => box.getAttribute('aria-checked') === 'true')
		.map((box) => box.getAttribute('data-value'));
const where = (id: string) => screen.queryByTestId(`doctor-insurers-where-${id}`);
const search = () => screen.getByTestId('doctor-insurers-search') as HTMLInputElement;
const count = () => screen.getByTestId('doctor-insurers-count');
const save = () => screen.getByTestId('doctor-insurers-save');
const cancel = () => screen.getByTestId('doctor-insurers-cancel');
const puts = (server: ReturnType<typeof serve>) =>
	server.callsOf('PUT', '/doctor/profile/insurers');
const member = (expire = vi.fn()) =>
	new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
	});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('«Ασφαλιστικοί φορείς και ΕΟΠΥΥ» (wave 5.3 · screen 88)', () => {
	it('🔴 U-234.1 · D-W53-58 · U-102 · U-112 (`88-insurers/shots/m-full.png`): a PAGE — the title, the line with «Αν δεν ισχύει…», the search, «Οι φορείς σας» over «ΕΟΠΥΥ και ταμεία» and «Ιδιωτικές ασφαλιστικές» as rows with ticks one under the other, EOPYY with its long name, «Διαλέξατε 3 φορείς.», «Γράψτε μας» and «Άκυρο · Αποθήκευση»', async () => {
		const server = serve();
		open();
		const page = await ready();
		expect(page).toHaveAttribute('data-slot', 'step-screen');
		expect(page).toHaveAttribute('data-placement', 'menu');
		expect(screen.queryByRole('dialog')).toBeNull();
		expect(
			screen.getByRole('heading', { level: 2, name: 'Ασφαλιστικοί φορείς και ΕΟΠΥΥ' })
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'Διαλέξτε με ποιους είστε συμβεβλημένοι. Αν δεν ισχύει σε όλα σας τα ιατρεία, διαλέξτε σε ποια.'
			)
		).toBeInTheDocument();
		expect(search()).toHaveAttribute('placeholder', 'Αναζήτηση φορέα');
		expect(search()).toHaveAccessibleName('Αναζήτηση φορέα');
		expect(search()).toHaveAttribute('maxlength', '60');
		const yours = screen.getByRole('group', { name: 'Οι φορείς σας' });
		const funds = screen.getByRole('group', { name: 'ΕΟΠΥΥ και ταμεία' });
		const privates = screen.getByRole('group', { name: 'Ιδιωτικές ασφαλιστικές' });
		for (const group of [yours, funds, privates]) {
			expect(group).toHaveAttribute('data-slot', 'check-rows');
			expect(group.className).toContain('flex-col');
			expect(group.className).not.toMatch(/\bgrid-cols-|\bflex-row\b|flex-wrap/u);
		}
		expect(yours.compareDocumentPosition(funds) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(funds.compareDocumentPosition(privates) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(names('yours')).toEqual(['ΕΟΠΥΥ', 'Interamerican', 'NN Orange Health']);
		expect(row('EOPYY')).toHaveTextContent('Εθνικός Οργανισμός Παροχής Υπηρεσιών Υγείας');
		expect(names('public')).toEqual([
			'ΕΔΟΕΑΠ',
			'ΕΥΔΑΠ-ΕΤΕΑΜ',
			'Στρατιωτικών-Λιμενικών',
			'Τράπεζα της Ελλάδος',
			'ΥΕΘΑ'
		]);
		// 🔴 D-W53-50: the 17 of the server — «Allianz Ευρωπαϊκή Πίστη» one insurer, «Groupama Ασφαλιστική» today’s name.
		expect(names('private')).toEqual([
			'Allianz Ευρωπαϊκή Πίστη',
			'Eurolife',
			'Generali',
			'Groupama Ασφαλιστική',
			'International Life',
			'MetLife',
			'NN Orange Cross',
			'NN Πειραιώς',
			'Εθνική Ασφαλιστική'
		]);
		expect(chosen()).toEqual(['EOPYY', 'INTERAMERICAN', 'NN_ORANGE_HEALTH']);
		expect(count()).toHaveTextContent('Διαλέξατε 3 φορείς.');
		expect(save()).toHaveTextContent('Αποθήκευση');
		expect(save()).toBeDisabled();
		expect(cancel()).toHaveTextContent('Άκυρο');
		// «Δεν βρίσκετε τον φορέα σας; Γράψτε μας και τον προσθέτουμε.» — the link to the Help Centre (U-234.3).
		expect(screen.getByTestId('doctor-insurers-missing')).toHaveTextContent(
			'Δεν βρίσκετε τον φορέα σας; Γράψτε μας και τον προσθέτουμε.'
		);
		expect(screen.getByTestId('doctor-insurers-help')).toHaveAttribute('href', '/help');
		// «‹» to «Ρυθμίσεις ιατρείου» below 950 only (U-217: none on the wide web).
		const back = screen.getByTestId('doctor-insurers-back');
		expect(back).toHaveAttribute('href', '/doctor/practice-settings');
		expect(back.closest('div')).toHaveClass('split:hidden');
		// Three reads, naming no doctor; nothing written by opening the page.
		expect(server.calls.map((call) => [call.method, call.path, call.search]).sort()).toEqual([
			['GET', '/doctor/profile/insurers', ''],
			['GET', '/doctor/profile/insurers/options', '?lang=el'],
			['GET', '/doctor/profile/offices', '']
		]);
	});

	// Rewrites «ONE link to its «Σε ποια ιατρεία;»» by D-W53-59 (round 2 of card w53-w3): the line is ONE press that opens
	// the window over the page, no address.
	it('🔴 U-234.2 · D-W53-58 · D-W53-59: with two offices, under each chosen insurer «Σε όλα τα ιατρεία» or «Μόνο: …» with «Αλλαγή» — ONE press that opens «Σε ποια ιατρεία;» (no address), inside the frame, never inside the row', async () => {
		serve();
		open();
		await ready();
		const eopyy = where('EOPYY');
		expect(eopyy).toHaveTextContent('Μόνο: Λεωφ. Κηφισίας 120');
		expect(eopyy).toHaveTextContent(/Αλλαγή$/u);
		expect(eopyy?.tagName).toBe('BUTTON');
		expect(eopyy).not.toHaveAttribute('href');
		expect(eopyy).toHaveAttribute('aria-haspopup', 'dialog');
		expect(eopyy?.querySelector('[data-slot="house-cross"]')).not.toBeNull();
		expect(eopyy?.className).not.toMatch(/hover:(?:bg|text)-/u);
		expect(row('EOPYY')).not.toContainElement(eopyy);
		expect(row('EOPYY').nextElementSibling).toBe(eopyy);
		expect(where('INTERAMERICAN')).toHaveTextContent('Σε όλα τα ιατρεία');
		expect(where('NN_ORANGE_HEALTH')).toHaveTextContent('Σε όλα τα ιατρεία');
		expect(where('EDOEAP')).toBeNull();
		// A row put in now holds at every office.
		await userEvent.click(row('GENERALI'));
		expect(where('GENERALI')).toHaveTextContent('Σε όλα τα ιατρεία');
		await userEvent.click(row('GENERALI'));
		expect(where('GENERALI')).toBeNull();
	});

	it('🔴 U-234.2 (`88-insurers/shots/m-one.png`): with ONE office — the line without «Αν δεν ισχύει…», no «Σε ποια ιατρεία» under any insurer', async () => {
		serve(PROTOTYPE, () => sampleOffices().slice(0, 1));
		open();
		await ready();
		expect(screen.getByText('Διαλέξτε με ποιους είστε συμβεβλημένοι.')).toBeInTheDocument();
		expect(screen.queryByText(/Αν δεν ισχύει/u)).toBeNull();
		expect(screen.queryAllByTestId(/^doctor-insurers-where-/u)).toEqual([]);
		expect(chosen()).toEqual(['EOPYY', 'INTERAMERICAN', 'NN_ORANGE_HEALTH']);
	});

	it('🔴 U-140 (`88-insurers/shots/m-empty.png`): no insurer — no «Οι φορείς σας», the two groups, «Κανένας φορέας: οι ασθενείς σας κλείνουν μόνο ιδιωτικό ραντεβού.»', async () => {
		serve([]);
		open();
		await ready();
		expect(screen.queryByTestId('doctor-insurers-yours')).toBeNull();
		expect(names('public')[0]).toBe('ΕΟΠΥΥ');
		expect(boxes('public')).toHaveLength(6);
		expect(boxes('private')).toHaveLength(11);
		expect(count()).toHaveTextContent(
			'Κανένας φορέας: οι ασθενείς σας κλείνουν μόνο ιδιωτικό ραντεβού.'
		);
		await userEvent.click(row('EOPYY'));
		expect(count()).toHaveTextContent('Διαλέξατε 1 φορέα.');
	});

	it('🔴 D-W53-58 (`88-insurers/shots/m-find.png`): words — ONE list without a heading, whatever the accents, the chosen ones ticked with their line; nothing found says «Κανένας φορέας με «…».»; clearing brings the groups back', async () => {
		serve();
		open();
		await ready();
		await userEvent.type(search(), 'nn');
		expect(screen.queryByTestId('doctor-insurers-yours')).toBeNull();
		expect(names('found')).toEqual(['NN Orange Cross', 'NN Orange Health', 'NN Πειραιώς']);
		expect(chosen()).toEqual(['NN_ORANGE_HEALTH']);
		expect(where('NN_ORANGE_HEALTH')).toHaveTextContent('Σε όλα τα ιατρεία');
		await userEvent.clear(search());
		await userEvent.type(search(), 'ΠΙΣΤΗ');
		expect(names('found')).toEqual(['Allianz Ευρωπαϊκή Πίστη']);
		await userEvent.clear(search());
		await userEvent.type(search(), '<i>axa</i>');
		expect(boxes('found')).toEqual([]);
		const none = screen.getByTestId('doctor-insurers-none');
		expect(none).toHaveTextContent('Κανένας φορέας με «<i>axa</i>».');
		// U-65.6: the words typed are text, never markup.
		expect(none.querySelector('i')).toBeNull();
		await userEvent.click(screen.getByTestId('doctor-insurers-search-clear'));
		expect(names('yours')).toEqual(['ΕΟΠΥΥ', 'Interamerican', 'NN Orange Health']);
		expect(screen.getByTestId('doctor-insurers-none')).toBeEmptyDOMElement();
	});

	it('🔴 D-W53-58 (the 82’s lesson): «Οι φορείς σας» stay as the page opened — a row taken out keeps its place unticked, one put in stays in its group; «Αποθήκευση» only with a change', async () => {
		serve();
		open();
		await ready();
		await userEvent.click(row('INTERAMERICAN'));
		expect(names('yours')).toEqual(['ΕΟΠΥΥ', 'Interamerican', 'NN Orange Health']);
		expect(row('INTERAMERICAN')).toHaveAttribute('aria-checked', 'false');
		expect(save()).toBeEnabled();
		await userEvent.click(row('METLIFE'));
		expect(names('private')).toContain('MetLife');
		expect(count()).toHaveTextContent('Διαλέξατε 3 φορείς.');
		// Back to the saved choice: nothing to save.
		await userEvent.click(row('METLIFE'));
		await userEvent.click(row('INTERAMERICAN'));
		expect(save()).toBeDisabled();
	});

	it('🔴 D-W53-54 · D-W53-58 (`sw.js` `fo-save`): «Αποθήκευση» sends the WHOLE choice in ONE `PUT` — every office without `officeIds` — then «Αποθηκεύτηκε.», the holder’s way (`onClose`), and «Οι φορείς σας» are the new ones', async () => {
		const server = serve();
		const toasts = new ToastState();
		const { onClose } = open({ toasts });
		await ready();
		await userEvent.click(row('INTERAMERICAN'));
		await userEvent.click(row('GENERALI'));
		await userEvent.click(save());
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
		expect(puts(server).map((call) => call.body)).toEqual([
			{
				insurers: [
					{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] },
					{ id: 'GENERALI' },
					{ id: 'NN_ORANGE_HEALTH' }
				]
			}
		]);
		expect(toasts.current?.message).toBe('Αποθηκεύτηκε.');
		// From 950 the page stays: the choice is the server's answer, nothing left to save.
		await waitFor(() => expect(names('yours')).toEqual(['ΕΟΠΥΥ', 'Generali', 'NN Orange Health']));
		expect(save()).toBeDisabled();
		expect(search().value).toBe('');
	});

	it('🔴 D-W53-58 (`sw.js` `fo-x`): «Άκυρο» puts the saved choice back and goes the holder’s way; nothing is written', async () => {
		const server = serve();
		const { onClose } = open();
		await ready();
		await userEvent.type(search(), 'nn');
		await userEvent.click(row('NN_ORANGE_CROSS'));
		await userEvent.click(cancel());
		expect(onClose).toHaveBeenCalledTimes(1);
		expect(search().value).toBe('');
		expect(chosen()).toEqual(['EOPYY', 'INTERAMERICAN', 'NN_ORANGE_HEALTH']);
		expect(save()).toBeDisabled();
		expect(puts(server)).toEqual([]);
	});

	it('🔴 U-65.6 (negative): one press, one write — a second press while the first is on its way sends nothing', async () => {
		const server = serve();
		open();
		await ready();
		await userEvent.click(row('EDOEAP'));
		server.hold();
		await userEvent.click(save());
		await userEvent.click(save());
		await userEvent.click(row('YETHA'));
		expect(puts(server)).toHaveLength(1);
		server.release();
		await waitFor(() => expect(save()).toBeDisabled());
		expect(puts(server)).toHaveLength(1);
		expect(server.picks().map((pick) => pick.id)).toEqual([
			'EOPYY',
			'EDOEAP',
			'INTERAMERICAN',
			'NN_ORANGE_HEALTH'
		]);
	});

	it('🔴 D-W53-54 (negative): a refusal says why and the choice STAYS — the catalogue changed (read again), too many writes, an office no longer the doctor’s (the offices read again)', async () => {
		const server = serve();
		const { onClose } = open();
		await ready();
		await userEvent.click(row('EDOEAP'));
		server.refuse(
			'PUT',
			'/doctor/profile/insurers',
			422,
			'Validation Error: DOCTOR_INSURER_NOT_IN_CATALOGUE'
		);
		await userEvent.click(save());
		expect(await screen.findByTestId('doctor-insurers-failure')).toHaveTextContent(
			'Ο κατάλογος άλλαξε. Διαλέξτε ξανά και αποθηκεύστε.'
		);
		expect(row('EDOEAP')).toHaveAttribute('aria-checked', 'true');
		await waitFor(() =>
			expect(server.callsOf('GET', '/doctor/profile/insurers/options')).toHaveLength(2)
		);
		server.refuse('PUT', '/doctor/profile/insurers', 429, 'Too many requests');
		await userEvent.click(save());
		await waitFor(() =>
			expect(screen.getByTestId('doctor-insurers-failure')).toHaveTextContent(
				'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
			)
		);
		server.refuse(
			'PUT',
			'/doctor/profile/insurers',
			403,
			'Forbidden: office is not accessible to this account.'
		);
		await userEvent.click(save());
		await waitFor(() =>
			expect(screen.getByTestId('doctor-insurers-failure')).toHaveTextContent(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			)
		);
		await waitFor(() => expect(server.callsOf('GET', '/doctor/profile/offices')).toHaveLength(2));
		expect(row('EDOEAP')).toHaveAttribute('aria-checked', 'true');
		expect(onClose).not.toHaveBeenCalled();
		// A press clears the sentence.
		await userEvent.click(row('YETHA'));
		expect(screen.queryByTestId('doctor-insurers-failure')).toBeNull();
	});

	it('🔴 401: a read or a save without a session ends it — once', async () => {
		const server = serve();
		const expire = vi.fn();
		open({ session: member(expire) });
		await ready();
		await userEvent.click(row('EDOEAP'));
		server.refuse('PUT', '/doctor/profile/insurers', 401, 'Unauthorized');
		await userEvent.click(save());
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
		expect(screen.queryByTestId('doctor-insurers-failure')).toBeNull();
	});

	it('a read without an answer says so with «Δοκιμάστε ξανά», which reads only what is missing; no bar to press meanwhile', async () => {
		const server = serve();
		// The offices' read asks once more by itself: both answers fail.
		server.refuse('GET', '/doctor/profile/offices', 500, 'Down');
		server.refuse('GET', '/doctor/profile/offices', 500, 'Down');
		open();
		const closed = await screen.findByTestId('doctor-insurers-closed');
		expect(within(closed).getByTestId('doctor-insurers-error')).toHaveTextContent(
			'Δεν μπορέσαμε να φορτώσουμε τη σελίδα.'
		);
		expect(closed.querySelector('[data-slot="step-screen-bar"]')).toBeNull();
		await userEvent.click(screen.getByTestId('doctor-insurers-retry'));
		await ready();
		expect(server.callsOf('GET', '/doctor/profile/insurers/options')).toHaveLength(1);
		expect(server.callsOf('GET', '/doctor/profile/offices').length).toBeGreaterThanOrEqual(2);
	});

	it('🔴 D-W53-00: English — the catalogue in the page’s language, the page’s own words', async () => {
		const server = serve();
		open({ locale: 'en' });
		await ready();
		expect(
			screen.getByRole('heading', { level: 2, name: 'Insurers and EOPYY' })
		).toBeInTheDocument();
		expect(screen.getByRole('group', { name: 'Your insurers' })).toBeInTheDocument();
		expect(screen.getByRole('group', { name: 'EOPYY and funds' })).toBeInTheDocument();
		expect(names('public')).toContain('Armed Forces and Coast Guard');
		expect(where('EOPYY')).toHaveTextContent('Only: Λεωφ. Κηφισίας 120');
		expect(where('EOPYY')).toHaveTextContent(/Change$/u);
		expect(count()).toHaveTextContent('You chose 3 insurers.');
		expect(server.callsOf('GET', '/doctor/profile/insurers/options')[0].search).toBe('?lang=en');
	});
});

describe('«Σε ποια ιατρεία;» (wave 5.3 · screen 88, U-234.2, D-W53-59)', () => {
	const dialog = () => screen.queryByTestId('doctor-insurer-offices');
	const offices = () =>
		within(screen.getByTestId('doctor-insurer-offices-rows')).getAllByRole('checkbox');
	const ok = () => screen.getByTestId('doctor-insurer-offices-ok');

	it('🔴 D-W53-59 (`88-insurers/shots/m-where.png`, `w-where-1440.png`, `sw.js` `foSheet`): «Αλλαγή» opens the prototype’s window OVER the page — no address, nothing navigates — «Σε ποια ιατρεία;», «Πού δέχεστε ασθενείς με ΕΟΠΥΥ.», the offices as rows with ticks (the title, «115 26 Αθήνα»), the insurer’s ticked, ONE wide dark «Εντάξει»', async () => {
		serve();
		open();
		await ready();
		expect(dialog()).toBeNull();
		await userEvent.click(where('EOPYY') as HTMLElement);
		const window = await screen.findByTestId('doctor-insurer-offices');
		expect(window).toHaveAttribute('data-slot', 'action-dialog');
		expect(screen.getByRole('dialog', { name: 'Σε ποια ιατρεία;' })).toBe(window);
		expect(screen.getByTestId('doctor-insurer-offices-lead')).toHaveTextContent(
			'Πού δέχεστε ασθενείς με ΕΟΠΥΥ.'
		);
		expect(offices().map((box) => box.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Λεωφ. Κηφισίας 120 115 26 Αθήνα',
			'Πατησίων 45 106 81 Αθήνα'
		]);
		expect(offices().map((box) => box.getAttribute('aria-checked'))).toEqual(['true', 'false']);
		expect(ok()).toHaveTextContent('Εντάξει');
		expect(ok().className).toContain('w-full');
		expect(within(window).queryByTestId('doctor-insurers-cancel')).toBeNull();
		// The page stays under it, as it was.
		expect(screen.getByTestId('doctor-insurers')).toBeInTheDocument();
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W53-59 (`m-whereerr.png`, `sw.js` `fo-wok`): «Εντάξει» with no office says «Διαλέξτε τουλάχιστον ένα ιατρείο.» and the window STAYS; a press clears it; «Εντάξει» then closes it, the line under the insurer says the offices and «Αποθήκευση» sends them', async () => {
		const server = serve();
		open();
		await ready();
		await userEvent.click(where('EOPYY') as HTMLElement);
		await screen.findByTestId('doctor-insurer-offices');
		await userEvent.click(offices()[0]);
		await userEvent.click(ok());
		expect(screen.getByRole('alert')).toHaveTextContent('Διαλέξτε τουλάχιστον ένα ιατρείο.');
		expect(dialog()).not.toBeNull();
		await userEvent.click(offices()[1]);
		expect(screen.queryByTestId('doctor-insurer-offices-none')).toBeNull();
		await userEvent.click(ok());
		await waitFor(() => expect(dialog()).toBeNull());
		expect(where('EOPYY')).toHaveTextContent('Μόνο: Πατησίων 45');
		expect(save()).toBeEnabled();
		await userEvent.click(save());
		await waitFor(() => expect(puts(server)).toHaveLength(1));
		expect(puts(server)[0].body).toEqual({
			insurers: [
				{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_B] },
				{ id: 'INTERAMERICAN' },
				{ id: 'NN_ORANGE_HEALTH' }
			]
		});
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W53-54 · D-W53-59: both offices ticked is every office — «Σε όλα τα ιατρεία», sent without `officeIds`', async () => {
		const server = serve();
		open();
		await ready();
		await userEvent.click(where('EOPYY') as HTMLElement);
		await screen.findByTestId('doctor-insurer-offices');
		await userEvent.click(offices()[1]);
		await userEvent.click(ok());
		await waitFor(() => expect(dialog()).toBeNull());
		expect(where('EOPYY')).toHaveTextContent('Σε όλα τα ιατρεία');
		await userEvent.click(save());
		await waitFor(() => expect(puts(server)).toHaveLength(1));
		expect(puts(server)[0].body).toEqual({
			insurers: [{ id: 'EOPYY' }, { id: 'INTERAMERICAN' }, { id: 'NN_ORANGE_HEALTH' }]
		});
	});

	it('🔴 D-W53-59 (`sw.js` `fo-wx`): leaving the window — its «×» or Escape — changes nothing; opened again, it starts from the insurer as the page holds it', async () => {
		serve();
		open();
		await ready();
		await userEvent.click(where('EOPYY') as HTMLElement);
		await screen.findByTestId('doctor-insurer-offices');
		await userEvent.click(offices()[1]);
		await userEvent.click(screen.getByTestId('doctor-insurer-offices-close'));
		await waitFor(() => expect(dialog()).toBeNull());
		expect(where('EOPYY')).toHaveTextContent('Μόνο: Λεωφ. Κηφισίας 120');
		expect(save()).toBeDisabled();
		await userEvent.click(where('EOPYY') as HTMLElement);
		await screen.findByTestId('doctor-insurer-offices');
		expect(offices().map((box) => box.getAttribute('aria-checked'))).toEqual(['true', 'false']);
		await userEvent.click(offices()[1]);
		await userEvent.keyboard('{Escape}');
		await waitFor(() => expect(dialog()).toBeNull());
		expect(where('EOPYY')).toHaveTextContent('Μόνο: Λεωφ. Κηφισίας 120');
		expect(save()).toBeDisabled();
	});

	it('🔴 U-234.2 (negative): with ONE office nothing opens it — no line, no window', async () => {
		serve(PROTOTYPE, () => sampleOffices().slice(0, 1));
		open();
		await ready();
		expect(where('EOPYY')).toBeNull();
		expect(dialog()).toBeNull();
	});
});
