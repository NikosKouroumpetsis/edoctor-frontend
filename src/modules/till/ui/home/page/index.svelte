<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { ButtonStack } from '$shared/ui/molecules/button-stack';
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
	import TillNewReceiptAsk, { useTillNewReceipt } from '$modules/till/ui/new-receipt';
	import Card from '../components/card.svelte';
	import New from '../components/new.svelte';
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
		office: () => remembered,
		locale: () => locale,
		links: () => links
	});
	const standing = getDoctorStandingOptional();
	const endsAt = $derived(standing?.till.endsAt ?? null);
	const choices = $derived(tillHomeOfficeChoices(home.offices));
	const many = $derived(home.offices.length > 1);
	const onDay = $derived(home.view === 'day');

	// 🔴 D-W62-ED (`till.js` `k-new`, `sale.js` `start`): «Νέα απόδειξη» of the day — off while the till cannot sell (the
	// provider needs a check, no connection: the notice's title is its reason, as the application's); with an open receipt it
	// asks first (`TillNewReceiptAsk`). On 96 itself a refusal of the office reads the day again (no «Ταμείο» to leave for).
	const fresh = useTillNewReceipt({
		locale: () => locale,
		links: () => ({ cart: links.cart, till: null })
	});
	const sells = $derived(onDay && !home.readOnly && home.office !== null);
	const why = $derived(
		home.providerNeedsCheck
			? m.till_home_provider_title({}, options)
			: offline
				? m.till_home_offline_title({}, options)
				: null
	);
	const whyId = useId();
	function startNew() {
		if (home.office && why === null) void fresh.start(home.office.id);
	}

	// 🔴 D-W62-G7 · G8 (`till.js:143-144`, `sale.js` `apStart`): «Απόδειξη» of a row of «Ραντεβού χωρίς απόδειξη» — the same
	// action from the appointment (ONE write ⇒ 107, the question when another receipt is open); one that changed meanwhile
	// (issued) reads the day again. An open one is its link (nothing written).
	let cutting = $state<string | null>(null);
	async function cutFor(appointmentId: string) {
		if (!home.office || cutting !== null || home.readOnly) return;
		cutting = appointmentId;
		const outcome = await fresh.startAppointment(home.office.id, appointmentId);
		cutting = null;
		if (outcome === 'changed') home.rereadDay();
	}

	// 🔴 D-W61-B6 · D-W61-B9: the pills stay on top as «Σήμερα»'s (66); «Παραστατικά» comes with its screen (6.4).
	let pill = $state('till');
	const pills = $derived([{ label: m.doctor_dashboard_tabs_till({}, options), value: 'till' }]);

	/**
	 * 🔴 D-W61-B7: each row of the first set-up to its own section — 🔴 D-W62-15: «Τρόποι πληρωμής» too (screen 120, no longer
	 * the first set-up), with an office in its search as «Σειρές παραστατικών»: 🔴 D-W62-1E the one that takes payment, else
	 * this device's.
	 */
	function hrefOf(step: TillSetupStep): string {
		const payOffice = home.payOffice ?? home.office;
		switch (step) {
			case 'pay':
				return payOffice ? links.payOffice(payOffice.id) : links.section('pay');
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
     its receipts (B8). 🔴 D-W62-ED (6.2 opens with 115's round B): «Νέα απόδειξη» beside the pill (from 744) or floating
     (below), «Συνέχεια» of the open receipt, «Δείτε την πληρωμή» of a card payment not closed; 🔴 D-W61-B9 nothing of 6.4 —
     no «Παραστατικά», no «Διόρθωση», no receipt pressed. Reads only: nothing is written on opening (B5). -->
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
			class="sticky top-0 z-20 -mx-gutter-sm grid grid-cols-[1fr_auto_1fr] items-center bg-card px-gutter-sm pt-2 pb-2.5 tablet:top-bar-top"
		>
			<div class="col-start-2">
				<PillTabs
					variant="solid"
					tabs={pills}
					bind:value={pill}
					aria-label={m.doctor_dashboard_tabs_till({}, options)}
					testIdPrefix="till-home-pill"
				/>
			</div>
			{#if sells}
				<div class="col-start-3 justify-self-end">
					<New
						{locale}
						place="top"
						disabled={why !== null}
						busy={fresh.busy}
						reasonId={whyId}
						onPress={startNew}
					/>
				</div>
			{/if}
		</div>
		{#if sells && why}
			<span id={whyId} hidden>{why}</span>
		{/if}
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
								<!-- 🔴 D-W62-ED · DB: a card payment not closed opens its 113 / 114 (waiting for a statement: 114);
								     a rejected receipt's «Διόρθωση» is 6.4's (D-W61-08: none yet). -->
								{#snippet seePayment()}
									<Button
										tone="outline"
										radius="full"
										hover={false}
										label={m.payments_home_attention_see_payment({}, options)}
										loading={home.opening === item.id}
										onclick={() => void home.openPayment(item.id)}
										data-testid={`till-home-attention-${item.kind}-open`}
									/>
								{/snippet}
								<Card
									title={tillHomeAttentionTitle(item, locale)}
									line={tillHomeAttentionLine(item, home.day, locale)}
									warm
									action={item.kind === 'card' ? seePayment : undefined}
									testId={`till-home-attention-${item.kind}`}
								/>
							{/each}
						</ul>
					</Section>
				{/if}
				{#if home.cart}
					{@const open = home.cart}
					<!-- 🔴 D-W62-ED: «Συνέχεια» opens the open receipt's 107 (a step of its own: «back» returns here). -->
					{#snippet resume()}
						<Button
							tone="outline"
							radius="full"
							hover={false}
							label={m.till_home_open_resume({}, options)}
							href={links.cart(open.id)}
							data-testid="till-home-open-resume"
						/>
					{/snippet}
					<Section id="open" title={m.till_home_open({}, options)}>
						<ul class="mt-3 grid grid-cols-1 gap-3">
							<Card
								title={tillHomeCustomer(open.customer, locale)}
								line={tillHomeCartLine(open, locale)}
								amount={tillAmountText(open.totalInCents, locale)}
								action={home.readOnly ? undefined : resume}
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
								{@const open =
									appointment.receipt?.state === 'open' ? appointment.receipt.cartId : null}
								{#snippet receipt()}
									<ButtonStack
										actions={[
											open
												? {
														id: 'resume',
														label: m.payments_appointment_receipt_title({}, options),
														href: links.cart(open),
														testId: 'till-home-unbilled-resume'
													}
												: {
														id: 'cut',
														label: m.payments_appointment_receipt_title({}, options),
														loading: cutting === appointment.id,
														disabled: cutting !== null || fresh.busy,
														onPress: () => void cutFor(appointment.id),
														testId: 'till-home-unbilled-cut'
													}
										]}
									/>
								{/snippet}
								<li
									data-testid="till-home-unbilled-card"
									data-id={appointment.id}
									data-arrived={appointment.arrived || undefined}
								>
									<VisitCard
										when={tillHomeClock(appointment.startTime)}
										soon={appointment.arrived ? m.payments_home_unbilled_here({}, options) : null}
										name={tillHomeCustomer(appointment.name, locale)}
										meta={tillHomeUnbilledLine(appointment, locale) || null}
										actions={sells ? receipt : undefined}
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
	{#if sells}
		<!-- 🔴 D-W62-ED: below 744 «Νέα απόδειξη» floats above the tab bar — the page's end keeps its room. -->
		<div aria-hidden="true" class="h-control-xl tablet:hidden"></div>
		<New
			{locale}
			place="float"
			disabled={why !== null}
			busy={fresh.busy}
			reasonId={whyId}
			onPress={startNew}
		/>
	{/if}
</main>
<TillNewReceiptAsk receipt={fresh} {locale} />
