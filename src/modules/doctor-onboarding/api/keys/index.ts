/**
 * The sign-up's reads in TanStack's cache, under ONE root (the application's `doctorOnboardingQueryKeys`): the progress,
 * the specialties' catalogue and the doctors' terms' version (41); 🔴 D-W53-03: the address search's suggestions and a
 * typed town's centre live under the shared `addressSearchQueryKeys` now (`$shared/lib/address-search`). Every one wears the
 * sign-out's mark (`personalQueryMeta`): a sign-out leaves none of them in the tab.
 */
export const doctorOnboardingQueryKeys = {
	all: ['doctor-onboarding'] as const,
	progress: () => [...doctorOnboardingQueryKeys.all, 'progress'] as const,
	professions: () => [...doctorOnboardingQueryKeys.all, 'professions'] as const,
	termsVersion: (locale: string) =>
		[...doctorOnboardingQueryKeys.all, 'terms-version', locale] as const
};
