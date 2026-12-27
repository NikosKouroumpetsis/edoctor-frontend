import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { staffActivityStorageKey } from '$shared/config/env';
import { forgetStaffActivity, writeStaffActivity } from '$shared/storage/staff-session-storage';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import { IDLE_END_MS, IDLE_QUESTION_MS } from '../lib/timing';
import Harness from './idle.harness.svelte';

const MINUTE = 60_000;

function draw(tabs = 1) {
	const onOver = vi.fn();
	const onMove = vi.fn();
	const onSignOut = vi.fn();
	render(Harness, { props: { locale: 'el', onOver, onMove, onSignOut, tabs } });
	return { onOver, onMove, onSignOut };
}

const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
/** The countdown of the (first) question that stands, or none; a window on its way out is none. */
const question = () =>
	screen
		.queryAllByTestId('backoffice-idle-body')
		.filter((body) => !body.closest('[data-state="closed"]'))[0]
		?.textContent?.trim() ?? null;
/** Another tab of this browser wrote an instant: this one hears of it as `storage`. */
const elsewhere = () => {
	writeStaffActivity(Date.now());
	heard();
};
/** What the browser tells the other tabs once the memory changed. */
const heard = () =>
	fireEvent(
		window,
		new StorageEvent('storage', {
			key: staffActivityStorageKey,
			newValue: window.localStorage.getItem(staffActivityStorageKey)
		})
	);

beforeEach(() => {
	vi.useFakeTimers({ now: new Date('2026-12-26T08:00:00Z') });
	window.localStorage.clear();
	forgetStaffSession();
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => new Response(JSON.stringify({ status: 'success', data: {} })))
	);
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('«Είστε ακόμη εδώ;» (wave 7.1, screen 141, `140-web-contract.md` §4)', () => {
	it('asks at 29 minutes and counts the minute down in words; at 30 it is over, once', async () => {
		const { onOver } = draw();
		await pass(IDLE_QUESTION_MS - 1);
		expect(question()).toBeNull();
		await pass(1);
		expect(screen.getByRole('dialog', { name: 'Είστε ακόμη εδώ;' })).toBeInTheDocument();
		expect(question()).toBe('Θα αποσυνδεθείτε σε 60 δευτερόλεπτα, γιατί δεν υπάρχει κίνηση.');
		expect(screen.getByRole('alert')).toHaveTextContent('σε 60 δευτερόλεπτα');
		await pass(59_000);
		expect(question()).toBe('Θα αποσυνδεθείτε σε 1 δευτερόλεπτο, γιατί δεν υπάρχει κίνηση.');
		expect(screen.getByRole('alert')).toHaveTextContent('σε 60 δευτερόλεπτα');
		expect(onOver).not.toHaveBeenCalled();
		await pass(1_000);
		expect(onOver).toHaveBeenCalledOnce();
		await pass(IDLE_END_MS);
		expect(onOver).toHaveBeenCalledOnce();
	});

	it.each([
		['a pointer', () => fireEvent.pointerMove(window)],
		['a key', () => fireEvent.keyDown(window, { key: 'a' })],
		['a touch', () => fireEvent.touchStart(window)],
		['a scroll inside the page', () => fireEvent.scroll(document.body)],
		['the return to the tab', () => fireEvent(document, new Event('visibilitychange'))]
	])('%s starts the 30 minutes again', async (_name, move) => {
		const { onOver } = draw();
		await pass(20 * MINUTE);
		await move();
		await pass(28 * MINUTE);
		expect(question()).toBeNull();
		await pass(MINUTE);
		expect(question()).not.toBeNull();
		expect(onOver).not.toHaveBeenCalled();
	});

	it('once it asks, only its answer keeps the session: «Συνέχεια» starts again and renews it', async () => {
		const { onOver } = draw();
		await pass(IDLE_QUESTION_MS);
		await fireEvent.pointerMove(window);
		await pass(0);
		expect(question()).not.toBeNull();
		const asked = vi.mocked(fetch).mock.calls.length;
		await fireEvent.click(screen.getByRole('button', { name: 'Συνέχεια' }));
		await pass(0);
		expect(question()).toBeNull();
		expect(vi.mocked(fetch).mock.calls.length).toBe(asked + 1);
		expect(String(vi.mocked(fetch).mock.calls.at(-1)?.[0])).toContain('/auth/staff/me');
		await pass(IDLE_QUESTION_MS - 1);
		expect(onOver).not.toHaveBeenCalled();
	});

	it('«Αποσύνδεση» of the question is the caller’s, and a movement: never the idle time', async () => {
		const { onMove, onSignOut } = draw();
		await pass(IDLE_QUESTION_MS);
		await fireEvent.click(screen.getByRole('button', { name: 'Αποσύνδεση' }));
		expect(onSignOut).toHaveBeenCalledOnce();
		expect(onMove).toHaveBeenLastCalledWith(Date.now());
	});

	it('🔴 two tabs: the one where somebody works keeps the other alive, and an answer in one is an answer in both', async () => {
		const { onOver } = draw(2);
		await pass(25 * MINUTE);
		elsewhere();
		await pass(25 * MINUTE);
		expect(question()).toBeNull();
		await pass(4 * MINUTE);
		expect(screen.getAllByTestId('backoffice-idle-body')).toHaveLength(2);
		elsewhere();
		await pass(0);
		expect(question()).toBeNull();
		expect(onOver).not.toHaveBeenCalled();
	});

	it('🔴 m2: another tab whose session ended empties the memory: that is no movement, and no idle time either', async () => {
		const { onOver, onMove } = draw();
		await pass(20 * MINUTE);
		elsewhere();
		const last = Date.now();
		// The other tab writes and empties before this one hears of either.
		writeStaffActivity(Date.now() + 1);
		forgetStaffActivity();
		await pass(15 * MINUTE);
		heard();
		expect(onOver).not.toHaveBeenCalled();
		expect(question()).toBeNull();
		expect(onMove).toHaveBeenLastCalledWith(last);
		await pass(15 * MINUTE);
		expect(onOver).toHaveBeenCalledOnce();
	});

	it('🔴 a computer that slept two hours: the first touch after it ends the session, never brings it back', async () => {
		const { onOver } = draw();
		await pass(MINUTE);
		vi.setSystemTime(Date.now() + 2 * 60 * MINUTE);
		await fireEvent.pointerMove(window);
		expect(onOver).toHaveBeenCalledOnce();
		expect(question()).toBeNull();
	});

	it('movement without any call renews the session once per 5 minutes', async () => {
		draw();
		await pass(0);
		expect(fetch).toHaveBeenCalledTimes(1);
		for (let minute = 0; minute < 11; minute += 1) {
			await pass(MINUTE);
			await fireEvent.pointerMove(window);
		}
		await pass(0);
		expect(fetch).toHaveBeenCalledTimes(3);
	});

	it('🔴 m7: a server that is down is asked by movement after 2, 4, 8 … seconds and at most once a minute, then as before', async () => {
		let down = true;
		vi.mocked(fetch).mockImplementation(async () => {
			if (down) throw new TypeError('offline');
			return new Response(JSON.stringify({ status: 'success', data: {} }));
		});
		const asked: number[] = [];
		const start = Date.now();
		draw();
		let calls = 0;
		const moveFor = async (seconds: number) => {
			for (let second = 0; second < seconds; second += 1) {
				await pass(1_000);
				await fireEvent.pointerMove(window);
				await pass(0);
				const now = vi.mocked(fetch).mock.calls.length;
				if (now > calls) asked.push(Math.round((Date.now() - start) / 1_000));
				calls = now;
			}
		};
		await pass(0);
		calls = vi.mocked(fetch).mock.calls.length;
		expect(calls).toBe(1);
		await moveFor(250);
		expect(asked).toEqual([2, 6, 14, 30, 62, 122, 182, 242]);
		down = false;
		await moveFor(60);
		expect(asked.at(-1)).toBe(302);
		const recovered = asked.length;
		await moveFor(291);
		expect(asked).toHaveLength(recovered);
		await moveFor(2);
		expect(asked).toHaveLength(recovered + 1);
	});

	it('(negative) nobody moved: nothing is asked of the server, so the server’s own 30 minutes run too', async () => {
		draw();
		await pass(IDLE_QUESTION_MS);
		expect(fetch).toHaveBeenCalledTimes(1);
	});
});
