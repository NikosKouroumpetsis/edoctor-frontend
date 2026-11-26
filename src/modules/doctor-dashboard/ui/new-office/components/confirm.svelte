<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { AddressFields } from '$shared/ui/molecules/address-fields';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { DoctorNewOfficeFlow } from '../hooks';

	let {
		locale,
		flow,
		findHref,
		onBack,
		onNext,
		onSearch
	}: {
		locale: SupportedLocale;
		flow: DoctorNewOfficeFlow;
		/** «‹» below 950 and «Πίσω»: the search (🔴 D-W53-40: «‹» and «Άκυρο» the office, for an office's address). */
		findHref: string;
		onBack: () => void;
		/** The address has its point: the pin. */
		onNext: () => void;
		/** 🔴 D-W53-40: «Αναζήτηση άλλης διεύθυνσης» of an office's address. */
		onSearch?: () => void;
	} = $props();

	const options = $derived({ locale });
	const draft = $derived(flow.draft);

	async function next() {
		if (await flow.confirm()) onNext();
	}
</script>

<!-- 🔴 D-W53-22 · step 2 (`64-switch/sw.js` `ofConfirmPage`, `86-offices/shots/m-confirm.png`, `m-dup.png`, `m-manual.png`):
     «Νέο ιατρείο · 2 από 3», «Επιβεβαιώστε τη διεύθυνση», the registration's joined fields (D-W53-03: the shared
     `AddressFields` — the country read only, the street line, the 5-digit postal code, the town). 🔴 D-W53-13: an
     address of an office the doctor already has says «Έχετε ήδη ιατρείο σε αυτή τη διεύθυνση.» and «Συνέχεια» waits.
     «Πίσω · Συνέχεια» in the bar. 🔴 D-W53-40 (`87-office/shots/m-addr.png`): an office's address opens HERE, filled,
     over «Διεύθυνση ιατρείου», with «Αναζήτηση άλλης διεύθυνσης» under the fields and «Άκυρο · Συνέχεια» in the bar. -->
{#if draft}
	<StepScreen
		eyebrow={flow.editing
			? m.doctor_office_address_eyebrow({}, options)
			: m.doctor_new_office_step({ step: 2 }, options)}
		title={m.doctor_onboarding_address_confirm_title({}, options)}
		subtitle={draft.source === 'google'
			? m.doctor_onboarding_address_confirm_subtitle({}, options)
			: m.doctor_new_office_manual_lead({}, options)}
		backHref={findHref}
		onBack={() => {}}
		backLabel={m.doctor_my_profile_back({}, options)}
		backIcon="chevron-back"
		placement="menu"
		besideList
		cancelLabel={flow.editing
			? m.doctor_photos_cancel({}, options)
			: m.doctor_my_profile_back({}, options)}
		saveLabel={m.doctor_new_office_continue({}, options)}
		saveDisabled={!flow.complete || flow.taken}
		saveLoading={flow.looking}
		onCancel={onBack}
		onSave={() => void next()}
		testId="doctor-new-office-confirm"
		backTestId="doctor-new-office-back"
		cancelTestId="doctor-new-office-cancel"
		saveTestId="doctor-new-office-next"
	>
		<AddressFields
			values={draft}
			labels={{
				country: m.doctor_onboarding_address_confirm_country({}, options),
				countryValue: m.doctor_onboarding_address_confirm_country_greece({}, options),
				street: m.doctor_onboarding_address_confirm_street({}, options),
				postalCode: m.doctor_onboarding_address_confirm_postal_code({}, options),
				city: m.doctor_onboarding_address_confirm_city({}, options),
				postalCodeError: m.doctor_onboarding_address_confirm_postal_code_error({}, options)
			}}
			onChange={(edits) => flow.edit(edits)}
			testId="doctor-new-office"
		/>
		{#if flow.editing && onSearch}
			<button
				type="button"
				onclick={onSearch}
				data-testid="doctor-new-office-search-again"
				class="mt-4 flex min-h-touch min-w-touch items-center self-start text-body-md font-semibold text-foreground transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
			>
				{m.doctor_office_address_again({}, options)}
			</button>
		{/if}
		{#if flow.taken}
			<p
				role="alert"
				class="mt-2.5 text-label-lg font-medium text-danger-text"
				data-testid="doctor-new-office-taken"
			>
				{m.doctor_new_office_taken({}, options)}
			</p>
		{/if}
	</StepScreen>
{/if}
