import { describe, expect, it } from 'vitest';
import { IDLE_END_MS, idleStageAt } from './timing';

const NOW = Date.parse('2026-12-26T08:00:00Z');
const after = (idle: number) => idleStageAt(NOW - idle, NOW);

describe('backoffice/ui/idle timing (screen 141)', () => {
	it('somebody is here until 29:00, the question counts the last minute, 30:00 is the end', () => {
		expect(after(0)).toEqual({ stage: 'active', nextIn: 29 * 60_000 });
		expect(after(29 * 60_000 - 1)).toEqual({ stage: 'active', nextIn: 1 });
		expect(after(29 * 60_000)).toEqual({ stage: 'question', seconds: 60, nextIn: 1_000 });
		expect(after(29 * 60_000 + 500)).toEqual({ stage: 'question', seconds: 60, nextIn: 500 });
		expect(after(IDLE_END_MS - 1)).toEqual({ stage: 'question', seconds: 1, nextIn: 1 });
		expect(after(IDLE_END_MS)).toEqual({ stage: 'over' });
	});

	it('🔴 a computer that slept for two hours is at the end, never at a question', () => {
		expect(after(2 * 60 * 60_000)).toEqual({ stage: 'over' });
	});

	it('a movement of the future (a clock set back) is a movement of now', () => {
		expect(after(-60_000)).toMatchObject({ stage: 'active', nextIn: 29 * 60_000 });
	});
});
