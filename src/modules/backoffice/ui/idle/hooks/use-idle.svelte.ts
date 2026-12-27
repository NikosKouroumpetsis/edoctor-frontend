import { untrack } from 'svelte';
import {
	readStaffActivity,
	readStaffActivityEvent,
	writeStaffActivity
} from '$shared/storage/staff-session-storage';
import { keepStaffSession, renewStaffSessionWhileMoving } from '$modules/backoffice/api/client';
import { idleStageAt, MOVE_EVERY_MS } from '../lib/timing';

const MOVEMENTS = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'scroll'];

/**
 * Wave 7.1 · screen 141 (`140-web-contract.md` §4): the idle time of the backoffice, one for every tab of this browser. A
 * movement (a pointer, a key, a touch, a scroll, the return to the tab) starts the 30 minutes again in all of them and keeps
 * the session renewed; once the question stands only its answer, or a movement in a tab where it was answered, does. The end
 * is looked for BEFORE a movement counts, so the first touch after a long sleep never brings an old session back. `onMove`
 * hears the last movement of ANY tab: when a session ends, that instant alone says whether it was the idle time.
 */
export function useIdle({
	onOver,
	onMove
}: {
	onOver: () => void;
	onMove: (movedAt: number) => void;
}) {
	let asking = $state(false);
	let seconds = $state(0);
	let firstSeconds = $state(0);
	/** The last movement this tab knows of, its own or another's. */
	let movedAt = Date.now();
	let ended = false;
	let timer: ReturnType<typeof setTimeout> | undefined;

	function learn(at: number) {
		movedAt = at;
		onMove(at);
	}

	/** Looks at the clock, draws the stage and says whether somebody still counts as being here. */
	function look(): boolean {
		clearTimeout(timer);
		if (ended) return false;
		const now = Date.now();
		learn(Math.max(Math.min(movedAt, now), readStaffActivity(now) ?? 0));
		const stage = idleStageAt(movedAt, now);
		if (stage.stage === 'over') {
			ended = true;
			asking = false;
			onOver();
			return false;
		}
		if (stage.stage === 'question') {
			if (!asking) firstSeconds = stage.seconds;
			seconds = stage.seconds;
		}
		asking = stage.stage === 'question';
		timer = setTimeout(look, stage.nextIn);
		return stage.stage === 'active';
	}

	function stamp() {
		learn(Date.now());
		writeStaffActivity(movedAt);
	}

	function moved() {
		const since = Date.now() - movedAt;
		if (since >= 0 && since < MOVE_EVERY_MS) return;
		if (!look()) return;
		stamp();
		// Movement without a call keeps the session as well.
		renewStaffSessionWhileMoving();
	}

	/** Somebody answered the question: the 30 minutes start again in every tab, unless they were already over. */
	function answer(): boolean {
		look();
		if (ended) return false;
		stamp();
		look();
		return true;
	}

	$effect(() => {
		// Whoever opened this page is here: the first movement.
		untrack(() => {
			stamp();
			look();
			renewStaffSessionWhileMoving();
		});
		const seen = () => {
			if (document.visibilityState === 'visible') moved();
		};
		const elsewhere = (event: StorageEvent) => {
			const at = readStaffActivityEvent(event, Date.now());
			if (at === null) return;
			learn(Math.max(movedAt, at));
			look();
		};
		const quiet = { capture: true, passive: true };
		for (const name of MOVEMENTS) window.addEventListener(name, moved, quiet);
		window.addEventListener('focus', moved);
		window.addEventListener('pageshow', moved);
		window.addEventListener('storage', elsewhere);
		document.addEventListener('visibilitychange', seen);
		return () => {
			ended = true;
			clearTimeout(timer);
			for (const name of MOVEMENTS) window.removeEventListener(name, moved, quiet);
			window.removeEventListener('focus', moved);
			window.removeEventListener('pageshow', moved);
			window.removeEventListener('storage', elsewhere);
			document.removeEventListener('visibilitychange', seen);
		};
	});

	return {
		/** The question stands: it is the last minute. */
		get asking() {
			return asking;
		},
		/** The seconds left; once it is answered they stay as they were, while the window goes away. */
		get seconds() {
			return seconds;
		},
		/** The seconds it opened with: said once to a screen reader, which would not follow a countdown. */
		get firstSeconds() {
			return firstSeconds;
		},
		/** «Συνέχεια»: somebody is here, and the session is renewed at once. */
		stay() {
			if (answer()) keepStaffSession().catch(() => undefined);
		},
		/** Before a sign-out of the question: it was a hand, not the idle time. `false` when the 30 minutes were already over. */
		answer
	};
}
