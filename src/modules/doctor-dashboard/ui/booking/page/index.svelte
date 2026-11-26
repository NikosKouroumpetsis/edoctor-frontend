<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import Hub from '../components/hub.svelte';
	import RulePage from '../components/rule-page.svelte';
	import { useDoctorBooking } from '../hooks';
	import type { DoctorBookingProps } from '../types';

	let { locale, rule, links, onHub, onWrite }: DoctorBookingProps = $props();

	const options = $derived({ locale });
	const booking = useDoctorBooking({
		locale: () => locale,
		onDone: () => onHub(true),
		onWrite: () => onWrite?.()
	});
	const WAIT_ROWS = [0, 1, 2, 3, 4];
	// Below 950 the «‹» of a wait or a failure leads where the page's own «‹» would.
	const backHref = $derived(rule === null ? links.settings : links.hub);
</script>

<!-- 🔴 Wave 5.3 · screen 91 «Ρυθμίσεις κρατήσεων» (U-237, D-W53-90 … 92): the hub or the page of the rule the address
     names — each ALWAYS drawn from the server's reads, opened from its row or at its own link (never empty, D-W53-42). -->
{#if booking.state === 'failed'}
	<section
		data-testid="doctor-booking-closed"
		class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
	>
		<div class="mx-auto w-full max-w-form split:max-w-none">
			<IconButton
				icon="chevron-back"
				appearance="tint"
				surface="soft"
				size="sm"
				iconSize="md"
				aria-label={m.doctor_my_profile_back({}, options)}
				href={backHref}
				class="mb-2 split:hidden"
			/>
			<h2 class="sr-only">{m.doctor_practice_settings_booking({}, options)}</h2>
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => booking.retry()}
				testId="doctor-booking-error"
				actionTestId="doctor-booking-retry"
			/>
		</div>
	</section>
{:else if booking.state !== 'ready' || !booking.rules}
	<section
		data-testid="doctor-booking-wait"
		aria-busy="true"
		aria-label={m.doctor_practice_settings_booking({}, options)}
		class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
	>
		<div class="mx-auto grid w-full max-w-form gap-3 split:max-w-none">
			<Skeleton class="h-control-md w-2/3 rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
			{#each WAIT_ROWS as row (row)}
				<div aria-hidden="true"><Skeleton class="h-control-md w-full rounded-md" /></div>
			{/each}
		</div>
	</section>
{:else if rule === null}
	<Hub {locale} {booking} {links} />
{:else}
	<RulePage
		{locale}
		{booking}
		rules={booking.rules}
		{rule}
		hubHref={links.hub}
		onCancel={() => onHub(false)}
	/>
{/if}
