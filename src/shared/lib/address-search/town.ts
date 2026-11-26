import { queryOptions } from '@tanstack/svelte-query';
import type { DoctorPublicMarketplaceLocationSuggestionsResponseView } from '$shared/lib/api-client';
import { httpGet } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { ADDRESS_TOWN_QUERY_MAX_LENGTH } from './config';
import { addressSearchQueryKeys } from './keys';

/** A typed town's centre in our own catalogue (B-8, the public location suggestions): its point. */
export type TownPoint = { latitude: number; longitude: number };

/**
 * The first place of our own catalogue the typed town names (B-8, D-W3-12: the public `locations/suggestions`, no new
 * route, no Google): a public read, without the cookies. 🔴 D-W53-03: moved from the sign-up's `api/town`, the pin of a
 * typed address starts there for the sign-up and for a new office alike.
 */
export function getTownPoint(
	request: { town: string; locale: string },
	signal?: AbortSignal
): Promise<DoctorPublicMarketplaceLocationSuggestionsResponseView> {
	return httpGet<DoctorPublicMarketplaceLocationSuggestionsResponseView>(
		'/doctor/public/locations/suggestions',
		{
			params: { q: request.town, limit: 1, lang: request.locale },
			signal
		}
	);
}

const inGreece = (latitude: number, longitude: number) =>
	latitude >= 34 && latitude <= 42 && longitude >= 19 && longitude <= 30;

/** The first item's point, or `null` without one (or with one no map of Greece would show), read as it really came. */
export function mapTownPoint(
	view: DoctorPublicMarketplaceLocationSuggestionsResponseView | null | undefined
): TownPoint | null {
	const items: unknown = view?.items;
	const first = Array.isArray(items)
		? (items[0] as Partial<Record<'latitude' | 'longitude', unknown>> | null | undefined)
		: undefined;
	const latitude = first?.latitude;
	const longitude = first?.longitude;
	return typeof latitude === 'number' &&
		typeof longitude === 'number' &&
		Number.isFinite(latitude) &&
		Number.isFinite(longitude) &&
		inGreece(latitude, longitude)
		? { latitude, longitude }
		: null;
}

/** The typed town's centre (asked once per town, on «Επόμενο»); `null` when the catalogue does not know it. */
export function townPointQuery(town: string, locale: string) {
	const words = town.trim().slice(0, ADDRESS_TOWN_QUERY_MAX_LENGTH);
	return queryOptions({
		queryKey: addressSearchQueryKeys.town(words, locale),
		queryFn: async ({ signal }) =>
			mapTownPoint(await getTownPoint({ town: words, locale }, signal)),
		meta: personalQueryMeta,
		retry: 0,
		staleTime: Infinity
	});
}
