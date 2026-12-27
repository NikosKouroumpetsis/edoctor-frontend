import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page as appPage } from '$app/state';
import { resetServerClock } from '$shared/lib/server-clock';
import type { StaffRole } from '$shared/state/session';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	SAMPLE_HISTORY_DOCTOR_ID,
	SAMPLE_HISTORY_NOW,
	SAMPLE_HISTORY_STAFF_ID,
	sampleHistoryEntry,
	sampleHistoryId
} from '$modules/backoffice/api/history/history.sample';
import type { RecentActionsProps } from '../types';
import Harness from './recent-actions.harness.svelte';

/* «Τελευταίες ενέργειες» of a doctor's card (screen 146) and of a member's (142), the server stubbed at `fetch`. */

type Answer = { status?: number; data?: unknown };
let answer: (url: URL) => Answer;
let asked: URL[] = [];
const history = () => asked.filter((url) => url.pathname.endsWith('/staff-history'));
const listAnswer = (items: unknown[], nextCursor: string | null = null): Answer => ({
	data: { items, nextCursor }
});

function open(props: RecentActionsProps, role: StaffRole = 'ADMIN') {
	const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
	return render(Harness, { props: { client, role, ...props } });
}
const settled = (view: string) =>
	waitFor(() => expect(screen.getByTestId('recent-actions')).toHaveAttribute('data-view', view));
const list = () => within(screen.getByTestId('recent-actions-list'));

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: SAMPLE_HISTORY_NOW });
	resetServerClock();
	forgetStaffSession();
	appPage.url = new URL('http://localhost/backoffice/doctors/x');
	appPage.state = {};
	asked = [];
	answer = () => listAnswer([sampleHistoryEntry(1)]);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string) => {
			const url = new URL(String(input));
			asked.push(url);
			const { status = 200, data = {} } = url.pathname.endsWith('/staff-history')
				? answer(url)
				: {};
			return new Response(JSON.stringify({ status: 'success', data }), { status });
		})
	);
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('backoffice/ui/recent-actions', () => {
	it('of a doctor: five at first, who and when, each line its page of «Ιστορικό» one step on', async () => {
		open({ doctorId: SAMPLE_HISTORY_DOCTOR_ID });
		await settled('ready');
		expect(Object.fromEntries(history()[0].searchParams)).toEqual({
			doctorId: SAMPLE_HISTORY_DOCTOR_ID,
			limit: '5'
		});
		expect(list().getByRole('listitem')).toHaveTextContent('Μαρία Κωστή · Σήμερα, 14:32');
		const link = list().getByRole('link', { name: 'Ανανέωση και των δύο αδειών' });
		expect(link).toHaveAttribute('href', `/backoffice/history/${sampleHistoryId(1)}`);
		await fireEvent.click(link);
		expect(goto).toHaveBeenLastCalledWith(`/backoffice/history/${sampleHistoryId(1)}`, {
			state: { backofficeHistory: { depth: 1 } },
			persistState: true
		});
	});

	it('of a member: about whom and when, as many as asked', async () => {
		open({ actorId: SAMPLE_HISTORY_STAFF_ID, limit: 3 });
		await settled('ready');
		expect(Object.fromEntries(history()[0].searchParams)).toEqual({
			actorId: SAMPLE_HISTORY_STAFF_ID,
			limit: '3'
		});
		expect(list().getByRole('listitem')).toHaveTextContent('Δρ Νίκος Αλεξίου · Σήμερα, 14:32');
	});

	it('the support opens a doctor’s line in its place, with before and after and why', async () => {
		open({ doctorId: SAMPLE_HISTORY_DOCTOR_ID }, 'SUPPORT');
		await settled('ready');
		expect(list().queryByRole('link')).not.toBeInTheDocument();
		const row = list().getByRole('button', { name: 'Ανανέωση και των δύο αδειών' });
		expect(row).toHaveAttribute('aria-expanded', 'false');
		await fireEvent.click(row);
		expect(row).toHaveAttribute('aria-expanded', 'true');
		expect(list().getByRole('row', { name: /Πληρωμών, λήξη/u })).toHaveTextContent('25/1/2028');
		expect(screen.getByText('Πλήρωσε με κατάθεση στην τράπεζα.')).toBeInTheDocument();
		expect(goto).not.toHaveBeenCalled();
	});

	it('(negative) the support without a doctor draws nothing and asks nothing', async () => {
		open({ actorId: SAMPLE_HISTORY_STAFF_ID }, 'SUPPORT');
		await vi.advanceTimersByTimeAsync(50);
		expect(screen.queryByTestId('recent-actions')).not.toBeInTheDocument();
		expect(history()).toHaveLength(0);
	});

	it('none yet, a refusal, and a failure asked again', async () => {
		answer = () => listAnswer([]);
		const first = open({ doctorId: SAMPLE_HISTORY_DOCTOR_ID });
		await settled('empty');
		first.unmount();

		answer = () => ({ status: 403 });
		const second = open({ doctorId: SAMPLE_HISTORY_DOCTOR_ID });
		await settled('denied');
		expect(screen.getByTestId('recent-actions')).toHaveTextContent('Δεν έχετε πρόσβαση εδώ');
		second.unmount();

		answer = () => ({ status: 500 });
		open({ doctorId: SAMPLE_HISTORY_DOCTOR_ID });
		await vi.advanceTimersByTimeAsync(1500);
		await settled('failed');
		answer = () => listAnswer([sampleHistoryEntry(1)]);
		await fireEvent.click(screen.getByTestId('recent-actions-retry'));
		await settled('ready');
	});

	it('the older ones a page at a time, in their place', async () => {
		answer = (url) =>
			url.searchParams.get('cursor')
				? listAnswer([sampleHistoryEntry(2)])
				: listAnswer([sampleHistoryEntry(1)], 'next');
		open({ doctorId: SAMPLE_HISTORY_DOCTOR_ID });
		await settled('ready');
		await fireEvent.click(screen.getByTestId('recent-actions-more'));
		await waitFor(() => expect(list().getAllByRole('listitem')).toHaveLength(2));
		expect(screen.queryByTestId('recent-actions-more')).not.toBeInTheDocument();
	});
});
