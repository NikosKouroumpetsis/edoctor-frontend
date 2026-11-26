/**
 * The limits of an address typed or searched (record §6.7, wave 3; 🔴 D-W53-03: the sign-up and a new office of the
 * doctor's dashboard share them, moved from `modules/doctor-onboarding/config`), each the copy of a rule the server
 * owns, so a field never accepts what the write would refuse. The server stays the judge of every one (U-65.6).
 */

/** «Οδός και αριθμός» in one line (D-W3-04, the server splits it) and the town: 1…200. */
export const ADDRESS_STREET_LINE_MAX_LENGTH = 200;
export const ADDRESS_CITY_MAX_LENGTH = 200;

/** A Greek postal code as typed: five digits and a space after the third, six characters at most. */
export const ADDRESS_POSTAL_CODE_MAX_LENGTH = 6;

/**
 * The address search (record §6.7.2, Google's advice, the server's limits, B-7): at most 120 characters, from two
 * letters on, asked 300 ms after the last key; at most five suggestions come back.
 */
export const ADDRESS_QUERY_MAX_LENGTH = 120;
export const ADDRESS_QUERY_MIN_LENGTH = 2;
export const ADDRESS_DEBOUNCE_MS = 300;
export const ADDRESS_SUGGESTIONS_MAX = 5;

/** A town's name as the public location suggestions take it (`q`: 1…100), to start a typed address's pin there. */
export const ADDRESS_TOWN_QUERY_MAX_LENGTH = 100;

/**
 * The address's maps (record §6.7, the prototype's `ATHENS` and zooms): Athens at a city's zoom with no address, the
 * address at street level, the pin at a doorway's.
 */
export const ADDRESS_MAP = {
	athens: { latitude: 37.9755, longitude: 23.7348 },
	cityZoom: 10.5,
	addressZoom: 15,
	pinZoom: 17
} as const;
