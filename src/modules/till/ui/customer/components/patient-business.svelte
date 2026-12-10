<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { browser } from '$app/environment';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { tillPatientLinksQuery } from '$modules/till/api/traders';

	let {
		locale,
		patientId,
		href
	}: {
		locale: SupportedLocale;
		/** The patient of 73's card (an account's id: only an account is ever linked, D-W62-53). */
		patientId: string;
		/** The card of a business (screen 119), already resolved by the screen. */
		href: (traderId: string) => string;
	} = $props();

	const options = $derived({ locale });
	const read = createQuery(() => ({ ...tillPatientLinksQuery(patientId), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (66's gotcha).
	const links = $derived(read.data);
	const link = $derived(links?.find((entry) => entry.patientId === patientId) ?? null);
</script>

<!-- 🔴 D-W62-5F «Και από τις δύο πλευρές» (U-288): on 73's card of a patient who is also a business of the doctor, the row
     «Επιχείρηση · {επωνυμία}» with «›» to its card (screen 119) — composed by the screen (the doctor's module never reads the
     till), only with a licence of the till; nothing while it is read, when none, or when the read fails. -->
{#if link}
	<!-- The screen's address, already resolved in the page's language. -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		href={href(link.traderId)}
		data-testid="till-patient-business"
		class="group mt-section flex min-h-row w-full flex-row items-center gap-3 border-y border-line py-3 text-start outline-none"
	>
		<span
			class="min-w-0 flex-1 rounded-xs text-body-md font-semibold break-words text-foreground group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
			>{m.till_setup_customer_patient_business({ name: link.name }, options)}</span
		>
		<Ionicon
			name="chevron-forward"
			class="icon-md shrink-0 text-muted-foreground"
			aria-hidden="true"
		/>
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/if}
