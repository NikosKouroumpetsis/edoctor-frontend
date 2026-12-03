<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import Connection from '../components/connection.svelte';
	import Hub from '../components/hub.svelte';
	import Registry from '../components/registry.svelte';
	import { useTillProvider } from '../hooks';
	import type { TillProviderProps } from '../types';

	let { locale, form, readOnly, links, note, onWrite }: TillProviderProps = $props();

	const options = $derived({ locale });
	const provider = useTillProvider({
		locale: () => locale,
		readOnly: () => readOnly,
		onWrite: () => onWrite?.()
	});
	const title = $derived(
		form === 'connection'
			? m.till_provider_connection({}, options)
			: form === 'registry'
				? m.till_provider_registry({}, options)
				: tillSettingsSectionLabel('provider', locale)
	);
	const frame = $derived({
		eyebrow: form ? tillSettingsSectionLabel('provider', locale) : undefined,
		eyebrowBesideList: true,
		title,
		backHref: form ? links.provider : links.settings,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-provider-back',
		cancelLabel: null,
		saveLabel: null,
		onCancel: () => {},
		bar: false
	});
</script>

<!-- 🔴 Wave 6.1 · screen 101 «Σύνδεση με τον πάροχο» (U-257, U-255; D-W61-4D … 4M; `review/wave6/till.js` `pvBody`): the
     third section of «Ρυθμίσεις ταμείου» — the page of the provider's state (its own address, the tabs stay), or one of its
     two forms on an address of its own (`…/provider/connection`, `…/provider/registry`: below 744 over the tabs, from 950
     in the right column with the section named over the title). The two reads are this page's: a form's write reads them
     again, so the state is fresh when it comes back. Each form is keyed by its name: what is typed in one never shows in
     the other, and leaving it takes what was typed with it (U-168). -->
{#if provider.view === 'failed'}
	<!-- A read without an answer: «Δοκιμάστε ξανά» is the way on. -->
	<StepScreen {...frame} testId="till-provider-closed">
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => provider.retry()}
			testId="till-provider-error"
			actionTestId="till-provider-retry"
		/>
	</StepScreen>
{:else if provider.view === 'loading'}
	<StepScreen {...frame} testId="till-provider-wait">
		<div aria-busy="true" aria-label={title} class="grid gap-3">
			<Skeleton class="h-row-lg w-full rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
		</div>
	</StepScreen>
{:else if form === 'connection'}
	{#key form}
		<Connection
			{locale}
			saved={provider.provider}
			{readOnly}
			{links}
			{note}
			afterWrite={() => provider.afterWrite()}
		/>
	{/key}
{:else if form === 'registry'}
	{#key form}
		<Registry
			{locale}
			saved={provider.registry}
			{readOnly}
			{links}
			{note}
			afterWrite={() => provider.afterWrite()}
		/>
	{/key}
{:else}
	<Hub {locale} {provider} {readOnly} {links} {note} />
{/if}
