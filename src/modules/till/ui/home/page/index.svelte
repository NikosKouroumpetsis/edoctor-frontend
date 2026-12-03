<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { VisitCard } from '$shared/ui/molecules/visit-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import {
		tillHomeAttentionLine,
		tillHomeAttentionTitle,
		tillHomeCartLine,
		tillHomeClock,
		tillHomeCustomer,
		tillHomeDateLabel,
		tillHomeOfficeChoices,
		tillHomeUnbilledLine
	} from '$modules/till/lib/home';
	import { tillAmountText } from '$modules/till/lib/items';
	import type { TillSetupStep } from '$modules/till/lib/setup';
	import TillLicenceNote from '$modules/till/ui/licence-note';
	import Card from '../components/card.svelte';
	import Office from '../components/office.svelte';
	import Receipts from '../components/receipts.svelte';
	import Section from '../components/section.svelte';
	import Setup from '../components/setup.svelte';
	import Summary from '../components/summary.svelte';
	import { useTillHome } from '../hooks';
	import type { TillHomeProps } from '../types';

	let {
		locale,
		links,
		places,
		placesFailed,
		onRetryPlaces,
		office: remembered,
		onOffice,
		offline
	}: TillHomeProps = $props();

	const options = $derived({ locale });
	const home = useTillHome({
		places: () => places,
		placesFailed: () => placesFailed,
		office: () => remembered
	});
	const standing = getDoctorStandingOptional();
	const endsAt = $derived(standing?.till.endsAt ?? null);
	const choices = $derived(tillHomeOfficeChoices(home.offices));
	const many = $derived(home.offices.length > 1);
	const onDay = $derived(home.view === 'day');

	// 🔴 D-W61-B6 · D-W61-B9: the pills stay on top as «Σήμερα»'s (66); «Παραστατικά» comes with its screen (6.4).
	let pill = $state('till');
	const pills = $derived([{ label: m.doctor_dashboard_tabs_till({}, options), value: 'till' }]);

	/** 🔴 D-W61-B7: each row of the first set-up to its own section; «Τρόποι πληρωμής» to the first set-up (6.2's screen). */
	function hrefOf(step: TillSetupStep): string {
		switch (step) {
			case 'pay':
				return links.setup;
			case 'series':
				return home.office ? links.seriesOffice(home.office.id) : links.section('series');
			default:
				return links.section(step);
		}
	}

	function retry() {
		if (placesFailed) onRetryPlaces();
		home.retry();
	}
</script>

<svelte:head>
	<title>{m.doctor_dashboard_tabs_till({}, options)} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet officeChoice()}
	{#if many && home.office}
		<Office office={home.office} {choices} {locale} onPick={onOffice} />
	{/if}
{/snippet}

<!-- 🔴 Wave 6.1 · screen 96 «Ταμείο», the tab's home (D-W61-B5 … B9; `review/wave6/till.js` Screen 96, `till.css` `k-`,
     `96-home/shots/`): «Σήμερα»'s page (66) — one column in the middle (720 from 744; below 744 the application's, its
     capsule under it, U-81.2), the pill held under the bar while the page scrolls, the day and, with more than one office,
     the office beside it. The first set-up stands in its place while the till is not set up (B7), an ended licence keeps
     its receipts (B8). 🔴 D-W61-B9: nothing of 6.2 / 6.4 on the web — no «Νέα απόδειξη», no «Παραστατικά», no button on a
     card, no receipt pressed; the page shows what the day holds. Reads only: nothing is written on opening (B5). -->
<main
	data-testid="till-home"
	data-view={home.view}
	class={[
		'mx-auto flex w-full max-w-content flex-col px-gutter-sm pb-section',
		home.view === 'setup' ? 'tablet:max-w-split-solo' : 'pt-2 tablet:max-w-document-wide'
	]}
>
	{#if home.view === 'setup'}
		<Setup
			rows={home.rows}
			{hrefOf}
			setupHref={links.setup}
			{locale}
			office={many ? officeChoice : undefined}
		/>
	{:else}
		<h1 class="sr-only">{m.doctor_dashboard_tabs_till({}, options)}</h1>
		<div
			data-testid="till-home-top"
			class="sticky top-0 z-20 -mx-gutter-sm flex flex-row justify-center bg-card px-gutter-sm pt-2 pb-2.5 tablet:top-bar-top"
		>
			<PillTabs
				variant="solid"
				tabs={pills}
				bind:value={pill}
				aria-label={m.doctor_dashboard_tabs_till({}, options)}
				testIdPrefix="till-home-pill"
			/>
		</div>
		<div
			data-testid="till-home-date"
			class="mt-1.5 mb-1 flex flex-row flex-wrap items-center justify-center gap-x-2 text-center text-body-sm text-muted-foreground"
		>
			<span>{tillHomeDateLabel(home.day, locale)}</span>
			{@render officeChoice()}
		</div>

		{#if home.view === 'failed'}
			<div class="mt-4">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={retry}
					testId="till-home-load-error"
				/>
			</div>
		{:else if home.view === 'loading'}
			<div data-testid="till-home-loading" aria-busy="true" class="mt-4 grid gap-4">
				<Skeleton class="h-placeholder-xl w-full rounded-lg" />
				<Skeleton class="h-control-md w-1/2 rounded-md" />
			</div>
		{:else}
			{#if home.readOnly}
				<!-- 🔴 D-W61-B8 · U-245.7: an ended licence — no sale; its receipts stay, the way to «Λογαριασμός γιατρού». -->
				<TillLicenceNote
					{locale}
					{endsAt}
					place="home"
					accountHref={links.account}
					testId="till-home-expired"
					class="mt-4"
				/>
			{/if}
			{#if onDay && home.providerNeedsCheck}
				<!-- 🔴 D-W61-B7 · D-W61-4C (state 5): a set-up till whose provider needs a check — why, and where it is fixed. -->
				{#snippet toProvider()}
					<Button
						tone="outline"
						hover={false}
						label={m.till_provider_connect({}, options)}
						href={links.section('provider')}
						data-testid="till-home-provider-connect"
					/>
				{/snippet}
				<NoticeCard
					tone="warm"
					title={m.till_home_provider_title({}, options)}
					lines={[m.till_home_provider_body({}, options)]}
					action={toProvider}
					testId="till-home-provider"
					class="mt-4"
				/>
			{/if}
			{#if onDay && offline}
				<!-- 🔴 D-W61-B8: no connection — a receipt takes its number from the server. -->
				<NoticeCard
					tone="neutral"
					title={m.till_home_offline_title({}, options)}
					lines={[m.till_home_offline_body({}, options)]}
					testId="till-home-offline"
					class="mt-4"
				/>
			{/if}
			{#if home.dayFailed}
				<div class="mt-4">
					<InlineNotice
						variant="danger"
						message={m.doctor_dashboard_load_error({}, options)}
						actionLabel={m.doctor_dashboard_retry({}, options)}
						onAction={retry}
						testId="till-home-day-error"
					/>
				</div>
			{/if}

			{#if onDay}
				<Summary takings={home.takings} {locale} />
				{#if home.attention.length > 0}
					<Section
						id="attention"
						title={m.till_home_attention({}, options)}
						count={home.attention.length}
					>
						<ul class="mt-3 grid grid-cols-1 gap-3">
							{#each home.attention as item (item.id)}
								<Card
									title={tillHomeAttentionTitle(item, locale)}
									line={tillHomeAttentionLine(item, home.day, locale)}
									warm
									testId={`till-home-attention-${item.kind}`}
								/>
							{/each}
						</ul>
					</Section>
				{/if}
				{#if home.cart}
					<Section id="open" title={m.till_home_open({}, options)}>
						<ul class="mt-3 grid grid-cols-1 gap-3">
							<Card
								title={tillHomeCustomer(home.cart.customer, locale)}
								line={tillHomeCartLine(home.cart, locale)}
								amount={tillAmountText(home.cart.totalInCents, locale)}
								testId="till-home-open-card"
							/>
						</ul>
					</Section>
				{/if}
				{#if home.bothLicences && home.unbilled.length > 0}
					<Section
						id="unbilled"
						title={m.till_home_unbilled({}, options)}
						count={home.unbilled.length}
						hint={m.till_home_unbilled_hint({}, options)}
					>
						<ul class="mt-3 grid grid-cols-1 gap-3">
							{#each home.unbilled as appointment (appointment.id)}
								<li data-testid="till-home-unbilled-card" data-id={appointment.id}>
									<VisitCard
										when={tillHomeClock(appointment.startTime)}
										name={tillHomeCustomer(appointment.name, locale)}
										meta={tillHomeUnbilledLine(appointment, locale) || null}
									/>
								</li>
							{/each}
						</ul>
					</Section>
				{/if}
			{/if}
			{#if home.receipts.length > 0}
				<Section id="latest" title={m.till_home_latest({}, options)}>
					<Receipts receipts={home.receipts} day={home.day} {locale} />
				</Section>
			{/if}
		{/if}
	{/if}
</main>
