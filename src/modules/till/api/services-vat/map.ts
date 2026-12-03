import type {
	TillServicesVatBody,
	TillServicesVatChange,
	TillServicesVatChangeFacts,
	TillServicesVatChangeView,
	TillServicesVatFacts,
	TillServicesVatView
} from './types';

// A count the page says is a whole number of services; a larger one is a broken answer (none then).
const MAX_COUNT = 100_000;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A whole count from 0, else 0. */
const count = (value: unknown) =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_COUNT
		? value
		: 0;

/**
 * 🔴 U-65.6 · D-W61-25: the pair field by field — «Χωρίς ΦΠΑ» is 0 % WITH a reason of exemption (`vatExemption`, a whole
 * number), anything else with a rate is VAT; without a rate it is no answer (`null`).
 */
export function mapTillServicesVat(
	view: TillServicesVatView | TillServicesVatChangeView | null | undefined
): TillServicesVatFacts | null {
	const pair = record(view);
	if (!pair || typeof pair.vatRate !== 'number' || !Number.isFinite(pair.vatRate)) return null;
	const reason = pair.vatExemption;
	return {
		exempt: pair.vatRate === 0 && typeof reason === 'number' && Number.isInteger(reason),
		chosenByDoctor: pair.chosenByDoctor === true,
		servicesOnDefault: count(pair.servicesOnDefault)
	};
}

/** The answer of a write: the facts, and how many services moved (`changedItems`, 0 for a broken count). */
export function mapTillServicesVatChange(
	view: TillServicesVatChangeView | null | undefined
): TillServicesVatChangeFacts | null {
	const facts = mapTillServicesVat(view);
	return facts ? { ...facts, changedItems: count(record(view)?.changedItems) } : null;
}

/** 🔴 D-W61-22 (`w61-b2` §8): `applyToExistingServices: true` only when the box was ticked, never `false` by itself. */
export function toTillServicesVatBody(change: TillServicesVatChange): TillServicesVatBody {
	return change.applyToExistingServices
		? { exempt: change.exempt, applyToExistingServices: true }
		: { exempt: change.exempt };
}
