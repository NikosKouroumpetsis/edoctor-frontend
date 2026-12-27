<script lang="ts">
	import { goto } from '$app/navigation';
	import { m } from '$paraglide/messages.js';
	import Doctor from '$modules/backoffice/ui/doctor';
	import Doctors from '$modules/backoffice/ui/doctors';
	import LicenseChange from '$modules/backoffice/ui/license-change';
	import LicenseForm from '$modules/backoffice/ui/license-form';
	import Licenses from '$modules/backoffice/ui/licenses';
	import LicensesSummary from '$modules/backoffice/ui/licenses-summary';
	import NewDoctor from '$modules/backoffice/ui/new-doctor';
	import PackageForm from '$modules/backoffice/ui/package-form';
	import Packages from '$modules/backoffice/ui/packages';
	import PackagesSummary from '$modules/backoffice/ui/packages-summary';
	import RecentActions from '$modules/backoffice/ui/recent-actions';
	import { useBackofficeDoctorsScreen } from '../hooks';
	import type { BackofficeDoctorsScreenProps } from '../types';

	let { data }: BackofficeDoctorsScreenProps = $props();

	const screen = useBackofficeDoctorsScreen(() => data);
	const address = $derived(screen.address);
	const options = $derived({ locale: screen.locale });

	// 🔴 A mobile, a tax number or an email that came in the address leaves it at once; the list goes on searching with it.
	$effect(() => {
		if (!screen.cleaned) return;
		const { href, state } = screen.cleaned;
		// The screen's address, already resolved.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, { replace: true, reset: false, state });
	});
</script>

<svelte:head>
	<title>{m.backoffice_doctors_title({}, options)} | {m.brand_name({}, options)}</title>
</svelte:head>

<!-- Wave 7.2 · screens 145 to 149 «Γιατροί» inside the backoffice's frame: the list, and beside it from 950 (below, in its
     place) what the address names — one doctor's card, or a page under it: the licences, a new one, a change, the SMS, a new
     package. The screen composes the slices, one per address (`#key`), each starting its own state as a route of its own
     would; the card's parts with reads of their own come in here too. -->
<Doctors locale={screen.locale} {address} links={screen.listLinks}>
	{#snippet pane()}
		{#if address.view === 'new-doctor'}
			<NewDoctor
				locale={screen.locale}
				links={screen.newDoctorLinks}
				readIdentifier={screen.readIdentifier}
			/>
		{:else if address.view !== 'list' && screen.partLinks}
			{@const part = {
				doctorId: address.doctorId,
				locale: screen.locale,
				links: screen.partLinks
			}}
			{#key address.doctorId}
				{#if address.view === 'doctor'}
					<Doctor locale={screen.locale} doctorId={address.doctorId} links={screen.doctorLinks}>
						{#snippet licenses()}<LicensesSummary {...part} />{/snippet}
						{#snippet packages()}<PackagesSummary {...part} />{/snippet}
						{#snippet history()}<RecentActions doctorId={address.doctorId} />{/snippet}
					</Doctor>
				{:else if address.view === 'licenses'}
					<Licenses {...part} />
				{:else if address.view === 'new-license'}
					{#key address.target}
						<LicenseForm {...part} preset={address.target} cover={address.cover} />
					{/key}
				{:else if address.view === 'change-license'}
					{#key address.licenseId}
						<LicenseChange {...part} licenseId={address.licenseId} />
					{/key}
				{:else if address.view === 'sms'}
					<Packages {...part} />
				{:else}
					<PackageForm {...part} />
				{/if}
			{/key}
		{/if}
	{/snippet}
</Doctors>
