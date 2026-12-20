<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { createQuery } from '@tanstack/svelte-query';
	import { browser } from '$app/environment';
	import { m } from '$paraglide/messages.js';
	import { breakpoints } from '$shared/design/tokens';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { SplitView } from '$shared/ui/templates/split-view';
	import { tillBranchesQuery } from '$modules/till/api/branches';
	import { tillProviderQuery } from '$modules/till/api/provider';
	import { tillReadinessOfficesQuery } from '$modules/till/api/readiness';
	import { tillSeriesGapsQuery } from '$modules/till/api/series';
	import {
		tillDevicesAttention,
		tillPayAttention,
		tillSectionNeedsAttention,
		tillSettingsGroups,
		tillSettingsSectionLabel,
		tillSettingsSections,
		type TillSettingsSectionId
	} from '$modules/till/lib/settings';
	import TillBusiness from '$modules/till/ui/business';
	import TillDevice from '$modules/till/ui/device';
	import TillDelivery from '$modules/till/ui/delivery';
	import TillDevices from '$modules/till/ui/devices';
	import TillItems from '$modules/till/ui/items';
	import TillLicenceNote from '$modules/till/ui/licence-note';
	import TillLook from '$modules/till/ui/look';
	import TillOffices from '$modules/till/ui/offices';
	import TillPayMethods from '$modules/till/ui/pay-methods';
	import TillProvider from '$modules/till/ui/provider';
	import TillSeries from '$modules/till/ui/series';
	import TillTerminals from '$modules/till/ui/terminals';
	import TillWebEcr from '$modules/till/ui/webecr';
	import { tillWebEcrShownPage } from '$modules/till/lib/webecr';
	import Menu from '../components/menu.svelte';
	import type { TillSettingsPageProps } from '../types';

	let {
		locale,
		section = null,
		links,
		prefill,
		specialty,
		offices,
		providerForm = null,
		series,
		itemsPage = null,
		pay,
		terminals,
		devices,
		look,
		delivery,
		onWrite
	}: TillSettingsPageProps = $props();

	const options = $derived({ locale });
	// 🔴 D-W61-2I (the «Ρυθμίσεις ιατρείου» way, D-W53-21): from 950 the list's own address shows its FIRST section beside
	// it — in place, the address stays the list's — never below 950, where the list is the page.
	const wide = new MediaQuery(`(min-width: ${breakpoints.split}px)`, false);
	const shown = $derived(section ?? (wide.current ? (tillSettingsSections[0]?.id ?? null) : null));
	// Below 950 the right column takes the list's place only for the section the address names.
	const paneOpen = $derived(section !== null);
	const selected = $derived(wide.current ? shown : null);
	// 🔴 D-W61-2K · U-245.7: an ended licence of the till — everything shown, nothing changed, the note on top.
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const endsAt = $derived(standing?.till.endsAt ?? null);
	// 🔴 D-W61-3E (U-248.3): the till's licence alone makes his offices and changes their addresses from «Έδρα και ιατρεία».
	const tillOnly = $derived(standing?.tillOnly ?? false);
	// 🔴 D-W61-2I: the dot of a row whose step the readiness says is missing. 🔴 D-W62-18: the same read with each office's
	// facts (one request), for the dot of «Τρόποι πληρωμής».
	const readiness = createQuery(() => ({ ...tillReadinessOfficesQuery(), enabled: browser }));
	const blockers = $derived(readiness.data?.blockers ?? []);
	// 🔴 D-W62-18: an office of a till whose menu does not work (the readiness' fact of each office).
	const payAttention = $derived(tillPayAttention(readiness.data?.offices ?? []));
	// 🔴 D-W63-04: an office with a device whose printer failed its last print (the readiness' fact of each office).
	const devicesAttention = $derived(tillDevicesAttention(readiness.data?.offices ?? []));
	// 🔴 D-W61-4D: with an ended licence the dot of «Σύνδεση με τον πάροχο» is the provider's own read (none, or dropped).
	const providerRead = createQuery(() => ({
		...tillProviderQuery(),
		enabled: browser && readOnly
	}));
	const providerAttention = $derived(
		providerRead.data === null || providerRead.data?.verified === false
	);
	// 🔴 D-W61-59: the dot of «Σειρές παραστατικών» — an office with a till whose series are none: the tills, then which
	// of them has none. Read only while the list shows (below 950 a section's page has none).
	const menuShown = $derived(section === null || wide.current);
	const branches = createQuery(() => ({ ...tillBranchesQuery(), enabled: browser && menuShown }));
	const tillOffices = $derived(
		(branches.data ?? []).filter((branch) => branch.officeOpen).map((branch) => branch.officeId)
	);
	const seriesGaps = createQuery(() => ({
		...tillSeriesGapsQuery(tillOffices),
		enabled: browser && menuShown && tillOffices.length > 0
	}));
	const seriesAttention = $derived((seriesGaps.data?.length ?? 0) > 0);
	function needsAttention(id: TillSettingsSectionId): boolean {
		if (id === 'provider' && readOnly) return providerAttention;
		if (id === 'series') return seriesAttention;
		if (id === 'pay') return payAttention;
		if (id === 'devices') return devicesAttention;
		return tillSectionNeedsAttention(id, blockers);
	}
	// 🔴 D-W62-38: the WebECR page under «Τερματικά καρτών» — with an ended licence never a step that writes (its screen
	// sends it on; meanwhile 121, or the terminal's page).
	const webEcrPage = $derived(tillWebEcrShownPage(terminals?.page ?? null, readOnly));
	const pageTitle = $derived(
		section ? tillSettingsSectionLabel(section, locale) : m.till_settings_title({}, options)
	);
</script>

<svelte:head>
	<title>{pageTitle} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet listNote()}
	{#if readOnly}
		<TillLicenceNote
			{locale}
			{endsAt}
			accountHref={links.account}
			testId="till-settings-note"
			class="mt-4 split:hidden"
		/>
	{/if}
{/snippet}

{#snippet sectionNote()}
	<TillLicenceNote {locale} {endsAt} accountHref={links.account} testId="till-section-note" />
{/snippet}

{#snippet menu()}
	<Menu
		{locale}
		groups={tillSettingsGroups}
		selectedId={selected}
		backHref={links.menu}
		hrefOf={(id) => links.section(id)}
		linkHrefOf={() => links.customers}
		needsAttention={(id) => needsAttention(id)}
		note={listNote}
	/>
{/snippet}

<!-- 🔴 Wave 6.1 · screen 98 «Ρυθμίσεις ταμείου» (U-250, U-252; D-W61-2I; `review/wave6/till.js` `tsetPage` / `tsecPage`): the
     page the row of the doctor's «Μενού» and of the ☰ opens, the «Ρυθμίσεις ιατρείου» pattern. Below 950 the list of its
     sections in groups, or the section the address names as a page of its own (U-102); from 950 the list on the left — a
     menu's widths, NO fold (U-215.3) — and the section in the MIDDLE of the right column (U-167), no «‹» (U-217). Since
     screen 99 «Στοιχεία επιχείρησης»; 🔴 since screen 100 (D-W61-39) «Έδρα και ιατρεία», its offices' pages and — for the
     till's licence alone — the steps of an address in its place (D-W61-3E); 🔴 since screen 101 (D-W61-4D / 4E) «Σύνδεση
     με τον πάροχο» and its two forms; 🔴 since screen 102 (D-W61-59) «Σειρές παραστατικών», a second group, 🔴 and since
     screen 103 (D-W61-69) the pages under it (a new series, one series, one of its taxes); 🔴 since screen 104 (D-W61-77)
     «Είδη και τιμές» under it, 🔴 and since screen 105 (D-W61-87) the page of a new item or of one item under that, 🔴 since
     screen 106 (D-W61-93) «Από τις υπηρεσίες μου»; 🔴 since screen 120 (D-W62-14, wave 6.2) «Τρόποι πληρωμής», a third
     group, 🔴 and since screen 121 (D-W62-2D) «Τερματικά καρτών» under it, 🔴 since screen 122 (D-W62-38) with its WebECR
     pages; 🔴 since screen 118 (D-W62-46) the door «Πελατολόγιο» after «Είδη και τιμές», which leads out of the page; 🔴 since
     screen 124 (D-W63-11, wave 6.3) a fourth group with «Συσκευές και εκτυπωτές», its dot a printer that failed its last
     print (D-W63-04), 🔴 and since screen 127 (D-W63-40) «Εμφάνιση απόδειξης» under it, 🔴 since screen 128 (D-W63-58)
     «Αποστολή με email και SMS» third. 🔴 D-W61-2K: with an ended licence of the till the note «Η άδεια ταμείου έληξε στις …» on
     top — under the lead of the list below 950, over the section from 950 (`till.js` `tsNote` in `.s-rcol`), under the
     section's lead on its own page below 950. -->
<main
	data-testid="till-settings"
	data-section={shown ?? undefined}
	data-readonly={readOnly || undefined}
>
	<SplitView list={menu} widths="menu" centred open={paneOpen} data-testid="till-settings-split">
		{#if shown !== null && readOnly}
			<TillLicenceNote
				{locale}
				{endsAt}
				accountHref={links.account}
				testId="till-pane-note"
				class="hidden split:mb-6 split:block"
			/>
		{/if}
		{#if shown === 'business'}
			<TillBusiness
				{locale}
				settingsHref={links.settings}
				registryHref={links.providerForm('registry')}
				{prefill}
				{specialty}
				{readOnly}
				note={sectionNote}
				{onWrite}
			/>
		{:else if shown === 'offices' && offices?.flow}
			{@render offices.flow()}
		{:else if shown === 'offices' && offices}
			<TillOffices
				{locale}
				officeId={offices.officeId}
				places={offices.places}
				placesFailed={offices.placesFailed}
				onRetryPlaces={offices.onRetryPlaces}
				phone={offices.phone}
				{tillOnly}
				{readOnly}
				links={{
					settings: links.settings,
					offices: links.section('offices'),
					office: links.office,
					business: links.section('business'),
					newOffice: links.newOffice,
					address: links.officeAddress
				}}
				card={offices.card}
				note={sectionNote}
				{onWrite}
			/>
		{:else if shown === 'provider'}
			<TillProvider
				{locale}
				form={providerForm}
				{readOnly}
				links={{
					settings: links.settings,
					provider: links.section('provider'),
					form: links.providerForm
				}}
				note={sectionNote}
				{onWrite}
			/>
		{:else if shown === 'series' && series}
			<TillSeries
				{locale}
				officeId={series.officeId}
				page={series.page ?? null}
				places={series.places}
				placesFailed={series.placesFailed}
				onRetryPlaces={series.onRetryPlaces}
				{readOnly}
				links={{
					settings: links.settings,
					offices: links.section('offices'),
					list: links.section('series'),
					office: links.seriesOffice,
					newSeries: links.newSeries,
					series: links.seriesPage,
					tax: links.seriesTax
				}}
				note={sectionNote}
				{onWrite}
			/>
		{:else if shown === 'items'}
			<TillItems
				{locale}
				page={itemsPage}
				{readOnly}
				{tillOnly}
				links={{
					settings: links.settings,
					list: links.section('items'),
					newItem: links.newItem,
					item: links.itemPage,
					fromServices: links.fromServices,
					profileServices: links.profileServices
				}}
				note={sectionNote}
				{onWrite}
			/>
		{:else if shown === 'pay' && pay}
			<TillPayMethods
				{locale}
				officeId={pay.officeId}
				places={pay.places}
				placesFailed={pay.placesFailed}
				onRetryPlaces={pay.onRetryPlaces}
				{readOnly}
				links={{
					settings: links.settings,
					office: links.payOffice,
					offices: links.section('offices'),
					terminals: links.terminalsOffice
				}}
				note={sectionNote}
				{onWrite}
			/>
		{:else if shown === 'terminals' && terminals && webEcrPage}
			<TillWebEcr
				{locale}
				page={webEcrPage}
				officeId={terminals.officeId}
				places={terminals.places}
				placesFailed={terminals.placesFailed}
				onRetryPlaces={terminals.onRetryPlaces}
				{readOnly}
				links={{
					terminals: (officeId) =>
						officeId ? links.terminalsOffice(officeId) : links.section('terminals'),
					offices: links.section('offices'),
					terminal: links.webEcr,
					activate: (id, officeId) => links.webEcrStep(id, 'activate', officeId),
					correct: (id, officeId) => links.webEcrStep(id, 'correct', officeId)
				}}
				note={sectionNote}
				{onWrite}
			/>
		{:else if shown === 'terminals' && terminals}
			<TillTerminals
				{locale}
				officeId={terminals.officeId}
				places={terminals.places}
				placesFailed={terminals.placesFailed}
				onRetryPlaces={terminals.onRetryPlaces}
				{readOnly}
				links={{
					settings: links.settings,
					office: links.terminalsOffice,
					offices: links.section('offices'),
					pay: links.payOffice,
					newWebEcr: links.newWebEcr,
					webEcr: links.webEcr
				}}
				note={sectionNote}
				{onWrite}
			/>
		{:else if shown === 'devices' && devices?.stationId}
			<TillDevice
				{locale}
				stationId={devices.stationId}
				officeId={devices.officeId}
				places={devices.places}
				placesFailed={devices.placesFailed}
				onRetryPlaces={devices.onRetryPlaces}
				{readOnly}
				links={{
					office: links.devicesOffice,
					device: links.device,
					saleRun: links.saleRun
				}}
				note={sectionNote}
				{onWrite}
			/>
		{:else if shown === 'devices' && devices}
			<TillDevices
				{locale}
				officeId={devices.officeId}
				places={devices.places}
				placesFailed={devices.placesFailed}
				onRetryPlaces={devices.onRetryPlaces}
				{readOnly}
				links={{
					settings: links.settings,
					office: links.devicesOffice,
					offices: links.section('offices'),
					device: links.device
				}}
				note={sectionNote}
			/>
		{:else if shown === 'look' && look}
			<TillLook
				{locale}
				officeId={look.officeId}
				places={look.places}
				placesFailed={look.placesFailed}
				onRetryPlaces={look.onRetryPlaces}
				{readOnly}
				links={{
					settings: links.settings,
					office: links.lookOffice,
					offices: links.section('offices')
				}}
				note={sectionNote}
			/>
		{:else if shown === 'delivery' && delivery}
			<TillDelivery
				{locale}
				places={delivery.places}
				placesFailed={delivery.placesFailed}
				onRetryPlaces={delivery.onRetryPlaces}
				{readOnly}
				{tillOnly}
				links={{
					settings: links.settings,
					notifications: links.notifications,
					accountEmail: links.accountEmail
				}}
				note={sectionNote}
			/>
		{/if}
	</SplitView>
</main>
