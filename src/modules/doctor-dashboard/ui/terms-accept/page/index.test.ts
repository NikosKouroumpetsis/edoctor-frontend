import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import {
	sampleAccount,
	sampleAccountServer
} from '$modules/doctor-dashboard/api/account/account.sample';
import Harness from './terms-accept.harness.svelte';

/*
 * Wave 5.3 · screen 94 (D-W53-108.7, D-W53-107.4 / 107.5, Ε-Β19-4): «Αποδέχομαι» at the end of the doctors' terms — only for
 * a doctor of the dashboard whose version in force is not accepted yet, on that very text. The server stubbed at `fetch`.
 */
const NEW_TERMS = sampleAccount({
	terms: {
		documentCode: 'DOCTOR_MARKETPLACE_TERMS',
		version: '1.1',
		accepted: false,
		acceptedVersion: '1.0',
		acceptedAt: '2026-11-03T10:00:00.000Z',
		upcoming: null
	}
});

const standingOf = (kind: DoctorStandingKind) =>
	new DoctorStanding({
		facts: () => ({ kind, notice: null, lastMode: 'DOCTOR', card: null }),
		switchTo: vi.fn(async () => true)
	});

function open(
	options: {
		kind?: DoctorStandingKind;
		shownVersion?: string | null;
		account?: ReturnType<typeof sampleAccount>;
		expire?: () => void;
	} = {}
) {
	const server = sampleAccountServer({ account: options.account ?? NEW_TERMS });
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	vi.mocked(goto).mockClear();
	render(Harness, {
		props: {
			client,
			toasts,
			standing: standingOf(options.kind ?? 'doctor'),
			session: new Session({
				status: () => 'member',
				member: () => ({ firstName: 'Ελένη' }),
				signOut: async () => undefined,
				expire: options.expire ?? vi.fn()
			}),
			shownVersion: options.shownVersion === undefined ? '1.1' : options.shownVersion
		}
	});
	return { server, show };
}

const user = () => userEvent.setup({ delay: null });

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('«Αποδέχομαι» of the doctors’ terms (D-W53-108.7)', () => {
	it('🔴 D-W53-107.5: the version in force not accepted, on its own text — ONE `POST /doctor/profile/terms/accept` of that version ⇒ «Αποθηκεύτηκε.» and back to «Λογαριασμός γιατρού»', async () => {
		const { server, show } = open();
		await user().click(await screen.findByTestId('doctor-terms-accept-button'));
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/doctor/practice-settings/account'));
		expect(server.callsOf('POST', '/terms/accept').map((call) => call.body)).toEqual([
			{ documentCode: 'DOCTOR_MARKETPLACE_TERMS', version: '1.1' }
		]);
		expect((show.mock.calls.at(-1)?.[0] as { message?: string }).message).toBe('Αποθηκεύτηκε.');
		await waitFor(() => expect(screen.queryByTestId('doctor-terms-accept')).toBeNull());
	});

	it('🔴 U-247.1 · D-W61-19: the till’s licence alone reads the account and accepts the same way — back to his «Λογαριασμός γιατρού»', async () => {
		const { server } = open({ kind: 'payments' });
		await user().click(await screen.findByTestId('doctor-terms-accept-button'));
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/doctor/practice-settings/account'));
		expect(server.callsOf('POST', '/terms/accept').map((call) => call.body)).toEqual([
			{ documentCode: 'DOCTOR_MARKETPLACE_TERMS', version: '1.1' }
		]);
	});

	it('🔴 Ε-Β19-4 (negative): another version’s text (the announced one, an older one), a version already accepted — no «Αποδέχομαι», nothing written', async () => {
		const { server } = open({ shownVersion: '1.2' });
		await waitFor(() => expect(server.callsOf('GET', '/doctor/profile/account')).toHaveLength(1));
		expect(screen.queryByTestId('doctor-terms-accept')).toBeNull();
		const accepted = open({ account: sampleAccount(), shownVersion: '1.0' });
		await waitFor(() =>
			expect(accepted.server.callsOf('GET', '/doctor/profile/account')).toHaveLength(1)
		);
		expect(screen.queryByTestId('doctor-terms-accept')).toBeNull();
		expect(
			[...server.calls, ...accepted.server.calls].filter((call) => call.method !== 'GET')
		).toEqual([]);
	});

	// Narrowed by U-247.1 · D-W61-19 (wave 6.1, screen 95, card w61-w1 §2 «Αποδοχή όρων»): the till's licence alone is a
	// doctor of the dashboard now (below); the rest stays as it was.
	it('🔴 U-183.5 (negative): not a doctor of the dashboard (a visitor, a patient, a registration under review) — the account is never read, nothing drawn', async () => {
		for (const kind of ['none', 'pending'] as const) {
			const { server } = open({ kind });
			await new Promise((resolve) => setTimeout(resolve, 0));
			expect(server.calls, kind).toEqual([]);
			expect(screen.queryByTestId('doctor-terms-accept')).toBeNull();
		}
	});

	it('(negative) a version that moved on (400) reads the account again and says so; the page stays', async () => {
		const { server } = open();
		await screen.findByTestId('doctor-terms-accept-button');
		server.refuse('POST', '/terms/accept', 400, 'EC400');
		await user().click(screen.getByTestId('doctor-terms-accept-button'));
		expect(await screen.findByTestId('doctor-terms-accept-failure')).toHaveTextContent(
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		);
		expect(goto).not.toHaveBeenCalled();
		await waitFor(() => expect(server.callsOf('GET', '/doctor/profile/account')).toHaveLength(2));
	});
});
