<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { getOnBehalfOptional } from '$shared/state/on-behalf';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import type { DoctorAccountFacts } from '$modules/doctor-dashboard/api/account';
	import {
		doctorContactEmailRow,
		doctorInsuranceRow,
		doctorTermsRow
	} from '$modules/doctor-dashboard/lib/account';
	import type { DoctorAccount } from '../hooks';
	import type { DoctorAccountLinks } from '../types';
	import Row from './row.svelte';
	import Service from './service.svelte';

	let {
		locale,
		account,
		facts,
		links
	}: {
		locale: SupportedLocale;
		account: DoctorAccount;
		facts: DoctorAccountFacts;
		links: DoctorAccountLinks;
	} = $props();

	const options = $derived({ locale });
	const behalf = getOnBehalfOptional();
	const titleId = useId(undefined, 'doctor-account-title');
	const email = $derived(doctorContactEmailRow(facts.contactEmail, locale));
	const insurance = $derived(doctorInsuranceRow(facts.liability, locale));
	const terms = $derived(doctorTermsRow(facts.terms, locale));
	const box = $derived(account.box);
</script>

<!-- 🔴 Wave 5.3 · screen 94 «Λογαριασμός γιατρού» (U-240.1, D-W53-108.2 … 108.7; `64-switch/sw.js:916-928` `acHub`,
     `94-account/shots/m-hub.png`, `m-hub-end.png`, `m-soon.png`, `m-expired.png`, `m-terms.png`, `m-till.png`,
     `w-hub-1440.png`, `w-768.png`): below 950 a page of its own with «‹» to «Ρυθμίσεις ιατρείου» and the capsule; from 950
     the right column, no «‹» (U-217). The title; the licence's box (green while active, warm when it ends or ended);
     «Οι άδειές σας»; «Υπηρεσίες eDoctor» — the three of the registration, «Ενεργό / Σε παύση / Θέλω να ενεργοποιηθεί»;
     «Στοιχεία» — the contact email as the server hides it, the insurance, the doctors' terms. -->
<section
	aria-labelledby={titleId}
	data-testid="doctor-account"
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
			href={links.settings}
			data-testid="doctor-account-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{m.doctor_practice_settings_account({}, options)}
		</h2>

		{#if box}
			<NoticeCard
				tone={box.kind === 'active' ? 'done' : 'warm'}
				icon={box.kind === 'active' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
				title={box.title}
				lines={box.line ? [box.line] : []}
				testId="doctor-account-licence"
				class="mt-4"
			/>
		{/if}
		<!-- The licences and what eDoctor gives are on the doctor's card for the team (screens 146, 147). -->
		{#if !behalf}
			<ul class="mt-2 flex flex-col">
				<Row
					glyph="shield-checkmark-outline"
					label={m.doctor_account_licences({}, options)}
					has={m.doctor_account_licences_row({}, options)}
					href={links.page('licences')}
					testId="doctor-account-row-licences"
				/>
			</ul>

			<h3
				data-testid="doctor-account-services-title"
				class="mt-6 text-body-md font-semibold text-muted-foreground"
			>
				{m.doctor_account_services({}, options)}
			</h3>
			<p data-testid="doctor-account-services-lead" class="mt-1 text-body-md text-muted-foreground">
				{m.doctor_account_services_lead({}, options)}
			</p>
			<div data-testid="doctor-account-services" class="mt-2">
				{#each account.services as service (service.id)}
					<Service
						{locale}
						{service}
						asking={account.asking}
						onWant={() => void account.ask(service.id)}
					/>
				{/each}
			</div>
		{/if}

		<h3
			data-testid="doctor-account-details-title"
			class="mt-6 mb-2 text-body-md font-semibold text-muted-foreground"
		>
			{m.doctor_account_details({}, options)}
		</h3>
		<ul data-testid="doctor-account-details" class="flex flex-col">
			<Row
				glyph="mail-outline"
				label={m.doctor_application_row_email({}, options)}
				has={email.has}
				missing={email.missing}
				href={links.page('email')}
				testId="doctor-account-row-email"
			/>
			<Row
				glyph="shield-checkmark-outline"
				label={m.doctor_account_insurance({}, options)}
				has={insurance.has}
				missing={insurance.missing}
				href={links.page('insurance')}
				testId="doctor-account-row-insurance"
			/>
			{#if !behalf}
				<Row
					glyph="document-text-outline"
					label={m.legal_document_doctor_marketplace_terms({}, options)}
					has={terms.has}
					missing={terms.missing}
					note={terms.upcoming}
					href={terms.edition === 'upcoming' ? links.termsUpcoming : links.terms}
					testId="doctor-account-row-terms"
				/>
			{/if}
		</ul>
	</div>
</section>
