/**
 * The address search's reads in TanStack's cache, under ONE root (🔴 D-W53-03: moved from the sign-up's own keys, its
 * one code for two pages): the suggestions of the typed words and a typed town's centre. Every one wears the sign-out's
 * mark (`personalQueryMeta`, in its query): a sign-out leaves none of them in the tab.
 */
export const addressSearchQueryKeys = {
	all: ['address-search'] as const,
	suggestionsAll: () => [...addressSearchQueryKeys.all, 'suggestions'] as const,
	suggestions: (input: string) => [...addressSearchQueryKeys.suggestionsAll(), input] as const,
	town: (town: string, locale: string) =>
		[...addressSearchQueryKeys.all, 'town', locale, town] as const
};
