import { describe, expect, it, vi } from 'vitest';
import {
	DoctorStanding,
	NO_TILL_LICENCE,
	hasDoctorMode,
	holdsTillLicence,
	isTillOnly,
	isTillReadOnly,
	type DoctorStandingFacts,
	type DoctorStandingHint
} from './doctor-standing.svelte';

const facts = (patch: Partial<DoctorStandingFacts> = {}): DoctorStandingFacts => ({
	kind: 'doctor',
	notice: null,
	lastMode: 'DOCTOR',
	card: null,
	...patch
});

function standingOf(
	read: DoctorStandingFacts | null | undefined,
	hint: DoctorStandingHint | null = null
) {
	const switchTo = vi.fn(async () => true);
	return {
		standing: new DoctorStanding({ facts: () => read, hint: () => hint, switchTo }),
		switchTo
	};
}

describe('DoctorStanding (D-W51-10, D-W51-19)', () => {
	// Rewrites «U-185.1: only a marketplace licence (an expired one too) has «Λειτουργία γιατρού»» by U-247.1 · D-W61-18
	// (wave 6.1, screen 95, card w61-w1 §1: «`canEnterDoctorMode`: και για το είδος `payments`»): the till's licence alone
	// has it too; nobody without a licence.
	it('U-185.1 · 🔴 U-247.1 / D-W61-18: «Λειτουργία γιατρού» with a licence of the marketplace or of the till (an expired one too), never without one', () => {
		for (const kind of ['doctor', 'payments'] as const) {
			expect(standingOf(facts({ kind })).standing.canEnterDoctorMode, kind).toBe(true);
		}
		for (const kind of ['none', 'pending'] as const) {
			expect(standingOf(facts({ kind })).standing.canEnterDoctorMode, kind).toBe(false);
		}
	});

	// Rewrites «D-W51-16: a payments-only licence has no doctor mode on the web» by U-247.1 · D-W61-1A (card w61-w1 §1 / §3).
	it('🔴 U-247.1 · D-W61-1A: the till’s licence alone has the doctor mode, as `tillOnly`; a licence of the marketplace is never `tillOnly`', () => {
		const { standing } = standingOf(facts({ kind: 'payments', lastMode: 'DOCTOR' }));
		expect(standing.kind).toBe('payments');
		expect(standing.canEnterDoctorMode).toBe(true);
		expect(standing.tillOnly).toBe(true);
		expect(standing.lastMode).toBe('DOCTOR');
		for (const kind of ['none', 'pending', 'doctor'] as const) {
			expect(standingOf(facts({ kind })).standing.tillOnly, kind).toBe(false);
		}
		// The device's memory says it before the answer (the frame's ☰ and the mark are right at once).
		expect(standingOf(undefined, { kind: 'payments', lastMode: 'DOCTOR' }).standing.tillOnly).toBe(
			true
		);
	});

	it('🔴 D-W61-18 (U-245.7): the till’s licence — none before the answer, for a guest and for facts without it; `hasTill` for an active or ended one, `tillReadOnly` for an ended one alone', () => {
		const ACTIVE = { status: 'ACTIVE', endsAt: '2027-01-01T00:00:00.000Z' } as const;
		const EXPIRED = { status: 'EXPIRED', endsAt: '2026-11-17T22:00:00.000Z' } as const;
		const read = (till: DoctorStandingFacts['till']) => {
			const { standing } = standingOf(facts({ kind: 'payments', till }));
			return [standing.till, standing.hasTill, standing.tillReadOnly];
		};
		expect(read(ACTIVE)).toEqual([ACTIVE, true, false]);
		expect(read(EXPIRED)).toEqual([EXPIRED, true, true]);
		expect(read(undefined)).toEqual([NO_TILL_LICENCE, false, false]);
		for (const standing of [
			standingOf(undefined, { kind: 'payments', lastMode: 'DOCTOR' }).standing,
			standingOf(null).standing
		]) {
			expect([standing.till, standing.hasTill, standing.tillReadOnly]).toEqual([
				NO_TILL_LICENCE,
				false,
				false
			]);
		}
		// Both licences: the till's facts are the same, the kind the marketplace's.
		const both = standingOf(facts({ kind: 'doctor', till: EXPIRED })).standing;
		expect([both.tillOnly, both.hasTill, both.tillReadOnly]).toEqual([false, true, true]);
	});

	it('🔴 U-247.1 · D-W61-18 · D-W61-1A: the pure rules, one place each — the doctor mode, the till alone, the licence held, the reading alone', () => {
		expect(
			(['none', 'pending', 'doctor', 'payments'] as const).map((kind) => [
				kind,
				hasDoctorMode(kind),
				isTillOnly(kind)
			])
		).toEqual([
			['none', false, false],
			['pending', false, false],
			['doctor', true, false],
			['payments', true, true]
		]);
		expect(
			(['NONE', 'ACTIVE', 'EXPIRED'] as const).map((status) => [
				status,
				holdsTillLicence({ status, endsAt: null }),
				isTillReadOnly({ status, endsAt: null })
			])
		).toEqual([
			['NONE', false, false],
			['ACTIVE', true, false],
			['EXPIRED', true, true]
		]);
		expect(Object.isFrozen(NO_TILL_LICENCE)).toBe(true);
	});

	it('D-W51-19: before the answer the device’s memory speaks; the answer always wins over it', () => {
		const hinted = standingOf(undefined, { kind: 'doctor', lastMode: 'DOCTOR' }).standing;
		expect(hinted.known).toBe(false);
		expect(hinted.kind).toBe('doctor');
		expect(hinted.lastMode).toBe('DOCTOR');
		const answered = standingOf(facts({ kind: 'pending', lastMode: 'PATIENT' }), {
			kind: 'doctor',
			lastMode: 'DOCTOR'
		}).standing;
		expect(answered.known).toBe(true);
		expect(answered.kind).toBe('pending');
		expect(answered.lastMode).toBe('PATIENT');
	});

	it('(negative) a guest is nobody to read: no doctor, the patient’s mode, whatever the device remembered', () => {
		const { standing } = standingOf(null, { kind: 'doctor', lastMode: 'DOCTOR' });
		expect(standing.known).toBe(true);
		expect(standing.kind).toBe('none');
		expect(standing.lastMode).toBe('PATIENT');
		expect(standing.notice).toBeNull();
		expect(standing.card).toBeNull();
	});

	it('🔴 U-207.1 (D-W52-50): the name is locked only once the answer says so — whatever the kind; never before the answer (whatever the device remembered), never for a guest, never for facts that say nothing of it', () => {
		for (const kind of ['none', 'pending', 'doctor', 'payments'] as const) {
			expect(standingOf(facts({ kind, nameLocked: true })).standing.nameLocked, kind).toBe(true);
		}
		expect(standingOf(facts()).standing.nameLocked).toBe(false);
		expect(standingOf(facts({ nameLocked: false })).standing.nameLocked).toBe(false);
		expect(standingOf(facts({ nameLocked: 'true' as never })).standing.nameLocked).toBe(false);
		expect(standingOf(undefined, { kind: 'doctor', lastMode: 'DOCTOR' }).standing.nameLocked).toBe(
			false
		);
		expect(standingOf(null).standing.nameLocked).toBe(false);
	});

	it('the switch is the source’s one write', async () => {
		const { standing, switchTo } = standingOf(facts());
		expect(await standing.switchTo('PATIENT')).toBe(true);
		expect(switchTo).toHaveBeenCalledWith('PATIENT');
	});
});
