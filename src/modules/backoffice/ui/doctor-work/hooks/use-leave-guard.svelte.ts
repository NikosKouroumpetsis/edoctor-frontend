import { beforeNavigate, goto } from '$app/navigation';

/**
 * Screens 150, 151: leaving the doctor's pages with something not saved asks first, whichever way it is — the bar's link, a tab
 * of the frame, the browser's «back». Moving between the pages keeps the words, so nothing is asked there.
 */
export function useLeaveGuard(options: {
	unsaved: () => boolean;
	isInside: (url: URL) => boolean;
}) {
	let asked = $state.raw<(() => void) | null>(null);
	let leaving = false;

	beforeNavigate((navigation) => {
		const { to, willUnload } = navigation;
		if (leaving || willUnload || !to || options.isInside(to.url) || !options.unsaved()) return;
		navigation.cancel();
		const steps = navigation.type === 'popstate' ? navigation.delta : undefined;
		asked = () => {
			if (steps) history.go(steps);
			// The address the person was already going to.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			else void goto(to.url);
		};
	});

	return {
		get open() {
			return asked !== null;
		},
		stay() {
			asked = null;
		},
		leave() {
			const go = asked;
			asked = null;
			leaving = true;
			go?.();
		}
	};
}
