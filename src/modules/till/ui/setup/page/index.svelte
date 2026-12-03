<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Spinner } from '$shared/ui/primitives/spinner';
	import BusinessStep from '../components/business.svelte';
	import Done from '../components/done.svelte';
	import Frame from '../components/frame.svelte';
	import ItemsStep from '../components/items.svelte';
	import OfficesStep from '../components/offices.svelte';
	import PayStep from '../components/pay.svelte';
	import ProviderStep from '../components/provider.svelte';
	import SeriesStep from '../components/series.svelte';
	import { useTillSetup } from '../hooks';
	import type { TillSetupProps } from '../types';

	let {
		locale,
		links,
		places,
		placesFailed,
		onRetryPlaces,
		prefill,
		specialty,
		brand,
		onLeave,
		onWrite
	}: TillSetupProps = $props();

	const options = $derived({ locale });
	const standing = getDoctorStandingOptional();
	const tillOnly = $derived(standing?.tillOnly ?? false);
	const setup = useTillSetup({
		locale: () => locale,
		links: () => links,
		onLeave: () => onLeave(),
		onWrite: () => onWrite?.()
	});
	const page = $derived(setup.page);
</script>

<!-- 🔴 Wave 6.1 · screen 97 «Οδηγός πρώτης ρύθμισης» (U-245.4, U-248, U-253, U-247.1; D-W61-A6 … AG; `review/wave6/97-setup/
     setup.js`, `setup.css`, `97-setup.html` with its rounds 2 and 3): the sign-up's frame, six steps in three stages,
     opened on the first step missing; each step a component of its own with the 99–106 logic (its form, its reads, its
     writes), «Επόμενο» storing it; the end. A step is drawn anew each time it opens (`{#key}`): what it typed is its own. -->
{#if page === 'loading' || page === 'failed'}
	<Frame
		{setup}
		{locale}
		{brand}
		title={m.till_settings_title({}, options)}
		heading={false}
		testId="till-setup"
	>
		{#if page === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => setup.retry()}
				testId="till-setup-load-error"
				actionTestId="till-setup-retry"
			/>
		{:else}
			<div class="flex justify-center py-section" data-testid="till-setup-loading">
				<Spinner tone="muted" />
			</div>
		{/if}
	</Frame>
{:else}
	{#key page}
		{#if page === 'business'}
			<BusinessStep {setup} {locale} {brand} {prefill} {specialty} />
		{:else if page === 'offices'}
			<OfficesStep {setup} {locale} {brand} {tillOnly} {places} {placesFailed} {onRetryPlaces} />
		{:else if page === 'provider'}
			<ProviderStep {setup} {locale} {brand} saved={setup.provider ?? null} />
		{:else if page === 'series'}
			<SeriesStep {setup} {locale} {brand} {places} />
		{:else if page === 'items'}
			<ItemsStep {setup} {locale} {brand} {tillOnly} />
		{:else if page === 'pay'}
			<PayStep {setup} {locale} {brand} />
		{:else}
			<Done {setup} {locale} {brand} {links} />
		{/if}
	{/key}
{/if}
