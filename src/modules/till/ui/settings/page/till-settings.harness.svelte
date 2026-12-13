<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { TillBusinessPrefill } from '$modules/till/lib/business';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import type { TillSettingsSectionId } from '$modules/till/lib/settings';
	import type { TillOfficeCardSlot } from '$modules/till/ui/offices';
	import type { TillItemsPage } from '$modules/till/ui/items';
	import type { TillProviderForm } from '$modules/till/ui/provider';
	import type { TillSeriesPage } from '$modules/till/ui/series';
	import type { TillWebEcrPage } from '$modules/till/lib/webecr';
	import TillSettings from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts = new ToastState(),
		section = null,
		prefill = null,
		specialty = null,
		officeId = null,
		places = null,
		placesFailed = false,
		onRetryPlaces = () => {},
		phone = null,
		withFlow = false,
		providerForm = null,
		seriesOffice = null,
		seriesPage = null,
		itemsPage = null,
		payOffice = null,
		terminalsOffice = null,
		terminalsPage = null,
		devicesOffice = null,
		deviceStation = null,
		lookOffice = null,
		notifications = '/doctor/practice-settings/notifications',
		onWrite = () => {}
	}: {
		client: QueryClient;
		session?: Session;
		standing?: DoctorStanding;
		toasts?: ToastState;
		section?: TillSettingsSectionId | null;
		prefill?: TillBusinessPrefill | null;
		specialty?: string | null;
		officeId?: string | null;
		places?: readonly TillOfficePlace[] | null;
		placesFailed?: boolean;
		onRetryPlaces?: () => void;
		phone?: string | null;
		withFlow?: boolean;
		providerForm?: TillProviderForm | null;
		/** Screen 102 (card w61-w5): the office the address names (`?office=`), with the same offices as screen 100's. */
		seriesOffice?: string | null;
		/** Screen 103 (card w61-w6): the page under «Σειρές παραστατικών» the address names. */
		seriesPage?: TillSeriesPage | null;
		/** Screen 105 (card w61-w8): the page under «Είδη και τιμές» the address names. */
		itemsPage?: TillItemsPage | null;
		/** Screen 120 (card w62-w1): the office the address names (`?office=`), with the same offices as screen 102's. */
		payOffice?: string | null;
		/** Screen 121 (card w62-w2): the office the address names (`?office=`), with the same offices as screen 120's. */
		terminalsOffice?: string | null;
		/** Screen 122 (card w62-w3): the WebECR page under «Τερματικά καρτών» the address names. */
		terminalsPage?: TillWebEcrPage | null;
		/** Screen 124 (card w63-w1): the office the address names (`?office=`), with the same offices as screen 121's. */
		devicesOffice?: string | null;
		/** Screen 125 (card w63-w2): the device whose page the address names. */
		deviceStation?: string | null;
		/** Screen 127 (card w63-w4): the office the address names (`?office=`), with the same offices as screen 124's. */
		lookOffice?: string | null;
		/** Screen 128 (card w63-w5): «Ειδοποιήσεις και SMS» (93), `null` when it is not the doctor's (D-W63-57). */
		notifications?: string | null;
		onWrite?: () => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<!-- Tests only: the card the screen draws (screen 86's, a module of its own): what the till hands it, as plain text. -->
{#snippet card(slot: TillOfficeCardSlot)}
	<li data-testid={slot.testId}>
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={slot.href}
			data-badge={slot.badge ?? undefined}
			data-attention={slot.detail.attention || undefined}
			class="flex min-h-touch min-w-touch">{slot.badge ?? ''}|{slot.detail.text}</a
		>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</li>
{/snippet}

{#snippet flow()}
	<p data-testid="flow">Τα βήματα της διεύθυνσης</p>
{/snippet}

<!-- Tests only: «Ρυθμίσεις ταμείου» under the page tree's query client, the layout's session, standing and toast, with
     the addresses the screen resolves. -->
<QueryClientProvider {client}>
	<TillSettings
		locale="el"
		{section}
		links={{
			menu: '/doctor/menu',
			settings: '/doctor/till-settings',
			section: (id) => `/doctor/till-settings/${id}`,
			account: '/doctor/practice-settings/account',
			office: (id) => `/doctor/till-settings/offices/${id}`,
			newOffice: '/doctor/till-settings/offices/new',
			officeAddress: (id) => `/doctor/till-settings/offices/${id}/address`,
			providerForm: (form) => `/doctor/till-settings/provider/${form}`,
			// As the screen resolves it (`doctorTillSeriesOfficeSearch` of the doctor's paths).
			seriesOffice: (id) => '/doctor/till-settings/series?office=' + id,
			newSeries: (id) => '/doctor/till-settings/series/new?office=' + id,
			seriesPage: (id) => `/doctor/till-settings/series/${id}`,
			seriesTax: (id, tax) => `/doctor/till-settings/series/${id}/taxes/${tax}`,
			newItem: '/doctor/till-settings/items/new',
			itemPage: (id) => `/doctor/till-settings/items/${id}`,
			fromServices: '/doctor/till-settings/items/from-services',
			profileServices: '/doctor/profile/services',
			payOffice: (id) => '/doctor/till-settings/pay?office=' + id,
			terminalsOffice: (id) => '/doctor/till-settings/terminals?office=' + id,
			newWebEcr: (id) => '/doctor/till-settings/terminals/webecr/new' + (id ? '?office=' + id : ''),
			webEcr: (id, office) =>
				`/doctor/till-settings/terminals/webecr/${id}` + (office ? '?office=' + office : ''),
			webEcrStep: (id, step, office) =>
				`/doctor/till-settings/terminals/webecr/${id}/${step}` +
				(office ? '?office=' + office : ''),
			customers: '/doctor/patients/businesses',
			devicesOffice: (id) => '/doctor/till-settings/devices?office=' + id,
			device: (id, office) =>
				`/doctor/till-settings/devices/${id}` + (office ? '?office=' + office : ''),
			saleRun: (cartId, attemptId) => `/doctor/till-sale/${cartId}/payments/${attemptId}`,
			lookOffice: (id) => '/doctor/till-settings/look?office=' + id,
			notifications,
			accountEmail: '/doctor/practice-settings/account/email'
		}}
		{prefill}
		{specialty}
		offices={{
			officeId,
			places,
			placesFailed,
			onRetryPlaces,
			phone,
			card,
			flow: withFlow ? flow : undefined
		}}
		{providerForm}
		series={{ officeId: seriesOffice, page: seriesPage, places, placesFailed, onRetryPlaces }}
		{itemsPage}
		pay={{ officeId: payOffice, places, placesFailed, onRetryPlaces }}
		terminals={{
			officeId: terminalsOffice,
			page: terminalsPage,
			places,
			placesFailed,
			onRetryPlaces
		}}
		devices={{
			officeId: devicesOffice,
			stationId: deviceStation,
			places,
			placesFailed,
			onRetryPlaces
		}}
		look={{ officeId: lookOffice, places, placesFailed, onRetryPlaces }}
		delivery={{ places, placesFailed, onRetryPlaces }}
		{onWrite}
	/>
</QueryClientProvider>
