import {
	ADDRESS_CITY_MAX_LENGTH,
	ADDRESS_POSTAL_CODE_MAX_LENGTH,
	ADDRESS_QUERY_MAX_LENGTH,
	ADDRESS_QUERY_MIN_LENGTH,
	ADDRESS_STREET_LINE_MAX_LENGTH
} from './config';

/**
 * 🔴 U-65.6: an address's rules on the page (moved from the sign-up's `lib/validation`, 🔴 D-W53-03: one rule for the
 * sign-up and a new office), each the copy of the server's limit — a field never accepts what the write would refuse.
 * The server stays the judge of every one.
 */

const NUL = '\u0000';

/** Text the server would keep: something besides blanks, within `max`, and no NUL (PostgreSQL refuses it). */
function isBoundedText(value: string, max: number): boolean {
	const trimmed = value.trim();
	return trimmed.length > 0 && trimmed.length <= max && !trimmed.includes(NUL);
}

/** «Οδός και αριθμός» in one line (D-W3-04, the server splits it): 1…200. */
export function isValidStreetLine(value: string): boolean {
	return isBoundedText(value, ADDRESS_STREET_LINE_MAX_LENGTH);
}

/** «Πόλη ή περιοχή»: 1…200. */
export function isValidCity(value: string): boolean {
	return isBoundedText(value, ADDRESS_CITY_MAX_LENGTH);
}

/** A Greek postal code: five digits, a space after the third allowed («185 32» or «18532», §5.2). */
export function isValidPostalCode(value: string): boolean {
	return /^\d{3} ?\d{2}$/u.test(value.trim());
}

/** What the postal code field keeps of a keystroke: digits and spaces only, six characters at most. */
export function keepPostalCodeInput(value: string): string {
	return value.replace(/[^\d ]/gu, '').slice(0, ADDRESS_POSTAL_CODE_MAX_LENGTH);
}

/** A Greek postal code as people write it, «185 32»; anything that is not five digits stays as it is. */
export function formatPostalCode(value: string): string {
	const digits = value.replace(/\s/gu, '');
	return /^\d{5}$/u.test(digits) ? `${digits.slice(0, 3)} ${digits.slice(3)}` : value;
}

/** What the address search sends: the typed words, cut at 120 (the server refuses more). */
export function readAddressQuery(value: string): string {
	return value.slice(0, ADDRESS_QUERY_MAX_LENGTH);
}

/** Whether the typed words are enough to ask: two letters after the blanks are trimmed. */
export function isSearchableAddressQuery(value: string): boolean {
	return value.trim().length >= ADDRESS_QUERY_MIN_LENGTH;
}

/** The three parts of an address as its fields hold them. */
export type AddressLineParts = { streetLine: string; postalCode: string; city: string };

/** Whether the three fields hold an address the server would take (the street, a 5-digit code, the town). */
export function isCompleteAddress(parts: AddressLineParts): boolean {
	return (
		isValidStreetLine(parts.streetLine) &&
		isValidPostalCode(parts.postalCode) &&
		isValidCity(parts.city)
	);
}

/** The address as one line, as a pin's capsule shows it: «Καραΐσκου 74, 185 32 Πειραιάς». */
export function formatAddressLine(parts: AddressLineParts): string {
	const town = [parts.postalCode.trim(), parts.city.trim()].filter(Boolean).join(' ');
	return [parts.streetLine.trim(), town].filter(Boolean).join(', ');
}
