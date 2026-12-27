<script lang="ts">
	import { useQueryClient } from '@tanstack/svelte-query';
	import { goto } from '$app/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { DoctorDescriptionReader } from '$modules/doctor-dashboard/api/profile';
	import type { DoctorProfileCorrection } from '$modules/doctor-dashboard/lib/paths';
	import DoctorDescription from '$modules/doctor-dashboard/ui/description';
	import DoctorCorrection from '$modules/doctor-onboarding/ui/corrections';

	let {
		locale,
		kind,
		backHref,
		readDescription
	}: {
		locale: SupportedLocale;
		kind: DoctorProfileCorrection;
		/** The section it was opened from, already resolved: the way back, whether something was written or not. */
		backHref: string;
		readDescription: DoctorDescriptionReader;
	} = $props();

	// The visit's own client: only this doctor's reads are in it.
	const client = useQueryClient();
	// The section's address, already resolved by the screen.
	// eslint-disable-next-line svelte/no-navigation-without-resolve
	const onClose = () => void goto(backHref);

	/** A new specialty takes services with it, a new name is on every page: whatever was read of the doctor is asked again. */
	function onSaved() {
		void client.invalidateQueries();
		onClose();
	}
</script>

<!-- Wave 7.2 · screen 151 (U-207, U-209.2): the correction the address names, one form for each — the description beside the
     doctor's profile, the name, the specialty and the licence with the sign-up's own fields (module ↛ module). -->
{#if kind === 'description'}
	<DoctorDescription {locale} {readDescription} {backHref} {onClose} {onSaved} />
{:else}
	{#key kind}
		<DoctorCorrection {locale} {kind} {backHref} {onClose} {onSaved} />
	{/key}
{/if}
