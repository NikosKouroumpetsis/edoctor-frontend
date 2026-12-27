/** The session of the team ends after 30 minutes without movement; the question stands for the last minute of them. */
export const IDLE_END_MS = 30 * 60_000;
export const IDLE_QUESTION_MS = IDLE_END_MS - 60_000;

/** A hand that keeps moving is one movement a second: more would only write the same instant again. */
export const MOVE_EVERY_MS = 1_000;

/** Where a tab stands: somebody is here, the question with its seconds, or the end. */
export type IdleStage =
	| { stage: 'active'; nextIn: number }
	| { stage: 'question'; seconds: number; nextIn: number }
	| { stage: 'over' };

/**
 * Wave 7.1 (`140-web-contract.md` §4): the stage by the CLOCK, never by counting ticks, so a computer that slept for two hours
 * is at the end the moment it wakes. `nextIn` is when to look again. A movement of the future (a clock set back) is now.
 */
export function idleStageAt(movedAt: number, now: number): IdleStage {
	const idle = Math.max(0, now - movedAt);
	if (idle >= IDLE_END_MS) return { stage: 'over' };
	if (idle < IDLE_QUESTION_MS) return { stage: 'active', nextIn: IDLE_QUESTION_MS - idle };
	const left = IDLE_END_MS - idle;
	return { stage: 'question', seconds: Math.ceil(left / 1_000), nextIn: left % 1_000 || 1_000 };
}
