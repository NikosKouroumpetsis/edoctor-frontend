<script lang="ts">
	import { untrack } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { ButtonStack } from '$shared/ui/molecules/button-stack';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { VisitCard } from '$shared/ui/molecules/visit-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import {
		tillHomeCartLine,
		tillHomeClock,
		tillHomeCustomer,
		tillHomeDateLabel,
		tillHomeOfficeChoices,
		tillHomeUnbilledLine
	} from '$modules/till/lib/home';
	import { tillAmountText } from '$modules/till/lib/items';
	import type { TillSetupStep } from '$modules/till/lib/setup';
	import { TillAttentionSection } from '$modules/till/ui/attention';
	import TillDocuments, {
		forgetTillDocuments,
		recallTillDocuments
	} from '$modules/till/ui/documents';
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
		office: () => remembered
	});
	const standing = getDoctorStandingOptional();
	const endsAt = $derived(standing?.till.endsAt ?? null);
	// 🔴 D-W64-67 · D-W64-6A: where «Θέλουν προσοχή» leads — 135, 101, 124 with the row's office, 131, 134, 113 / 114, 133.
	const attentionLinks = $derived({
		attention: links.attention,
		provider: links.section('provider'),
		devices: links.devices,
		document: links.document,
		fix: links.fix,
		run: links.run,
		refund: links.refund
	});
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
	// Rewritten by w64-w6c (D-W64-6H): a blocked account is the reason «Ο πάροχος δεν δέχεται αποδείξεις»; the check of the
	// connection alone (`ESP_UNVERIFIED`) keeps «Η σύνδεση με τον πάροχο θέλει έλεγχο».
	const why = $derived(
		home.providerNeedsCheck
			? home.accountBlocked
				? m.till_attention_provider_title({}, options)
				: m.till_home_provider_title({}, options)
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

	// 🔴 D-W61-B6: the pills stay on top as «Σήμερα»'s (66). 🔴 D-W64-1D (screen 130): «Παραστατικά» is the second — a
	// state of the same page and address, as 66's «Σήμερα · Επερχόμενα» (never a page under `/doctor/till`, D-W61-B5).
	// 🔴 D-W64-2E (screen 131): a document's «‹» comes back to «Παραστατικά» with the list as it was; any other visit starts
	// on «Ταμείο» with the list forgotten (its words, period and filters).
	const client = useQueryClient();
	// 🔴 w64-w8d Ε6: 137's «Ραντεβού χωρίς απόδειξη» asks for the section of «Ταμείο» — never «Παραστατικά», whatever the
	// list left (137 opened from 130's band marks it `back`).
	const UNBILLED_TITLE = 'till-home-unbilled-title';
	const toUnbilled = page.url.hash === `#${UNBILLED_TITLE}`;
	const returning = !toUnbilled && recallTillDocuments(client)?.back === true;
	if (!returning) forgetTillDocuments(client);
	let pill = $state<'till' | 'docs'>(returning ? 'docs' : 'till');
	const pills = $derived([
		{ label: m.doctor_dashboard_tabs_till({}, options), value: 'till' },
		{ label: m.till_documents_pill({}, options), value: 'docs' }
	]);
	/** 🔴 D-W64-1D (`till.js` `k-pill` of «Όλα τα παραστατικά»): the second pill, from the top of the page. */
	function openDocuments() {
		pill = 'docs';
		window.scrollTo?.(0, 0);
	}
	// 🔴 D-W64-1D: «Νέα απόδειξη» stays the pill «Ταμείο»'s (`till.js` `top(null)`: «Παραστατικά» keeps the pills alone).
	const selling = $derived(sells && pill === 'till');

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

	// 🔴 D-W64-86 (screen 137, D-W64-6A's way): «Αναφορές» opens 137 one step on, so its «‹» comes back here.
	const reportSteps = useHistorySteps('tillReports');
	function openReports(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		reportSteps.open(links.reports, 1);
	}
	/** 🔴 D-W64-86: «Αναφορές» of 130's period — the list kept as it is, so 137's «‹» comes back to «Παραστατικά». */
	function openPeriodReports(href: string) {
		reportSteps.open(href, 1);
	}
	const reports = $derived({ href: links.reports, onOpen: openReports });

	// 🔴 D-W64-88 · rewritten by w64-w8d Ε6 (live 16/12, `w8-g-137-unbilled-96-1440.png`): 137's «Ραντεβού χωρίς απόδειξη:
	// {ν}» lands on its section ONCE, when both hold — the navigation has ended (SvelteKit's own scroll, to the top while the
	// section is not there yet, comes before `afterNavigate`) and the section is in the page (its list mounted). Before: the
	// section's data alone (137 leaves it in the cache) spent the landing while 96 still loaded, so 96 stayed at the top.
	// 🔴 w64-w8f Ε8: and every read that draws above it has answered (`aboveUnbilledSettled`: else they push it down after
	// the landing); the person's own move first (a wheel, a touch, a key, a press) and the page never moves under them.
	let navigated = $state(false);
	let unbilledShown = $state(false);
	let landed = false;
	afterNavigate(() => {
		navigated = true;
	});
	const unbilledMounted: Attachment = () => {
		unbilledShown = true;
		return () => {
			unbilledShown = false;
		};
	};
	function keepPlace() {
		landed = true;
	}
	$effect(() => {
		if (landed || !navigated || !unbilledShown || !home.aboveUnbilledSettled) return;
		if (page.url.hash !== `#${UNBILLED_TITLE}`) return;
		const title = document.getElementById(UNBILLED_TITLE);
		if (!title) return;
		landed = true;
		untrack(() => title.scrollIntoView?.({ block: 'start' }));
	});
</script>

<svelte:window
	onwheel={keepPlace}
	ontouchstart={keepPlace}
	onkeydown={keepPlace}
	onpointerdown={keepPlace}
/>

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
     (below), «Συνέχεια» of the open receipt, «Δείτε την πληρωμή» of a card payment not closed. 🔴 D-W64-1D (6.4 opens
     with screen 130): the second pill «Παραστατικά» and «Όλα τα παραστατικά» under the latest receipts open the documents
     on this page (the pills alone above them: no day, no «Νέα απόδειξη»); still no «Διόρθωση», no «Αναφορές» (until 134 /
     137). Rewritten by D-W64-2E (screen 131): a receipt is pressed now — its document's page. Rewritten by D-W64-86
     (screen 137): «Αναφορές» under «Εισπράξεις σήμερα», and with an ended licence under «Όλα τα παραστατικά». Reads only:
     nothing is written on opening (B5). -->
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
			{#if selling}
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
		{#if selling && why}
			<span id={whyId} hidden>{why}</span>
		{/if}
		{#if pill === 'docs'}
			<!-- 🔴 D-W64-1D (screen 130): the documents under the pills, every office (96's office is no filter here). -->
			<TillDocuments
				{locale}
				offices={places ?? []}
				documentHref={links.document}
				reportsHref={links.reportsOf}
				onReports={openPeriodReports}
			/>
		{:else}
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
				{#if onDay && home.providerNotice}
					<!-- 🔴 D-W61-B7 · D-W61-4C (state 5): a set-up till whose provider needs a check — why, and where it is fixed.
					     Rewritten by w64-w6b (D-W64-6G): only for `ESP_UNVERIFIED` while nothing blocks the account; a blocked
					     account is told once, by the provider's card of «Θέλουν προσοχή» (D-W64-63, its true reason). -->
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
					<Summary takings={home.takings} {locale} {reports} />
				{/if}
				<!-- 🔴 D-W64-68 (rewritten from 96's own section, D-W61-B6 · D-W62-ED · w64-w5b): «Θέλουν προσοχή» — the first two
				     cards of 135, the server's count, «Όλα τα «Θέλουν προσοχή»» ⇒ 135; every office (D-W64-62); an ended licence
				     sees it too with D-W64-67's buttons (before: hidden). -->
				<TillAttentionSection
					{locale}
					links={attentionLinks}
					attention={home.attention}
					readOnly={home.readOnly}
					{many}
					now={home.now}
				/>
				{#if onDay}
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
							<ul {@attach unbilledMounted} class="mt-3 grid grid-cols-1 gap-3">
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
						<Receipts
							receipts={home.receipts}
							day={home.day}
							{locale}
							documentHref={links.document}
						/>
						<!-- 🔴 D-W64-1D (`till.js` `.t-all`, 66's «Όλα τα ραντεβού»): the documents' pill, from its top. -->
						<div class="mt-2 flex flex-row justify-center">
							<button
								type="button"
								data-testid="till-home-all-documents"
								class="inline-flex min-h-touch min-w-touch items-center justify-center rounded-md px-4.5 text-body-md font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
								onclick={openDocuments}
							>
								{m.till_documents_all({}, options)}
							</button>
						</div>
					</Section>
				{/if}
				{#if home.readOnly}
					<!-- 🔴 D-W64-86 (`till.js` `tab` `expired`): an ended licence's «Αναφορές», under «Όλα τα παραστατικά». -->
					<div class="mt-1 flex flex-row justify-center">
						<!-- The screen's address, already resolved (a module knows no route). -->
						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						<a
							href={links.reports}
							onclick={openReports}
							data-testid="till-home-reports"
							class="inline-flex min-h-touch min-w-touch items-center justify-center rounded-md px-4.5 text-body-md font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
						>
							{m.till_reports_title({}, options)}
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</div>
				{/if}
			{/if}
		{/if}
	{/if}
	{#if selling}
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
