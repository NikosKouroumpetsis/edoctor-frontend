import { formatPostalCode } from './fields';
import type { AddressDetails } from './types';

/** Where an address that is not saved yet came from: a suggestion, the device's point, or typed by hand. */
export type AddressSource = 'google' | 'device' | 'manual';

/**
 * 🔴 D-W53-03: an address on its way through the three steps (search, confirmation, pin) — the same fields for the
 * sign-up's draft and a new office's memory. `pointProof` lives only in the page's memory (D-W3-33).
 */
export type AddressDraft = {
	streetLine: string;
	postalCode: string;
	city: string;
	latitude: number | null;
	longitude: number | null;
	placeId: string | null;
	pointProof: string | null;
	pinMoved: boolean;
	source: AddressSource;
};

/**
 * The `address` body of the server's office writes (the registration's group, D-W3-33, and a new office's, D-W53-11):
 * one street line the server splits, the point under the pin, and Google's place when there is one.
 */
export type AddressBody = {
	streetLine: string;
	postalCode: string;
	city: string;
	latitude: number;
	longitude: number;
	externalPlace: {
		provider: 'GOOGLE_MAPS';
		placeId: string;
		pinMoved?: boolean;
		pointProof?: string;
	} | null;
};

/** A chosen suggestion: Google's address to correct, its point, its place, its proof. */
export function addressDraftOfDetails(details: AddressDetails): AddressDraft {
	return {
		streetLine: details.streetLine,
		postalCode: formatPostalCode(details.postalCode ?? ''),
		city: details.city ?? '',
		latitude: details.latitude,
		longitude: details.longitude,
		placeId: details.placeId,
		pointProof: details.pointProof,
		pinMoved: false,
		source: 'google'
	};
}

/**
 * D-W3-12 · «Χρήση τρέχουσας τοποθεσίας» on the web: the browser's point for the pin alone (no Google, no geocoder);
 * the street, the postal code and the town are typed by hand.
 */
export function addressDraftOfDevice(point: { latitude: number; longitude: number }): AddressDraft {
	return {
		streetLine: '',
		postalCode: '',
		city: '',
		latitude: point.latitude,
		longitude: point.longitude,
		placeId: null,
		pointProof: null,
		pinMoved: false,
		source: 'device'
	};
}

/** «Μη αυτόματη εισαγωγή»: every field to type, no point yet (the pin starts in the town, B-8). */
export function addressDraftOfManual(): AddressDraft {
	return {
		streetLine: '',
		postalCode: '',
		city: '',
		latitude: null,
		longitude: null,
		placeId: null,
		pointProof: null,
		pinMoved: false,
		source: 'manual'
	};
}

/**
 * 🔴 D-W3-33: the `address` body — the words trimmed, the point under the pin, and Google's place when the address has
 * one (its id, whether the pin moved, and the server's proof as it came while the page holds it). The server alone
 * judges whether the point stays Google's. A typed address, or the device's point, has no place. `null` while there
 * is no point yet.
 */
export function toAddressBody(values: Omit<AddressDraft, 'source'>): AddressBody | null {
	if (values.latitude === null || values.longitude === null) return null;
	return {
		streetLine: values.streetLine.trim(),
		postalCode: values.postalCode.trim(),
		city: values.city.trim(),
		latitude: values.latitude,
		longitude: values.longitude,
		externalPlace: values.placeId
			? {
					provider: 'GOOGLE_MAPS',
					placeId: values.placeId,
					pinMoved: values.pinMoved,
					...(values.pointProof ? { pointProof: values.pointProof } : {})
				}
			: null
	};
}
