import { afterEach, describe, expect, it, vi } from 'vitest';
import { goto } from '$app/navigation';
import { gotoTop } from './goto-top';

describe('shared/lib/navigation · gotoTop (SvelteKit 3: one `reset` for scroll and focus)', () => {
	afterEach(() => {
		vi.mocked(goto).mockReset();
		vi.unstubAllGlobals();
		history.replaceState(null, '', '/');
	});

	it('the focus stays, the new page is seen from its top', async () => {
		const scrollTo = vi.fn();
		vi.stubGlobal('scrollTo', scrollTo);
		vi.mocked(goto).mockImplementation(async (href) =>
			history.replaceState(null, '', String(href))
		);
		await gotoTop('/doctors?q=a', { replace: true });
		expect(goto).toHaveBeenCalledWith('/doctors?q=a', { replace: true, reset: false });
		expect(scrollTo).toHaveBeenCalledWith(0, 0);
	});

	it('(negative) a move another one overtook scrolls nothing', async () => {
		const scrollTo = vi.fn();
		vi.stubGlobal('scrollTo', scrollTo);
		vi.mocked(goto).mockImplementation(async () => history.replaceState(null, '', '/elsewhere'));
		await gotoTop('/doctors?q=a');
		expect(scrollTo).not.toHaveBeenCalled();
	});
});
