<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { AddressSearch } from '$shared/ui/organisms/address-search';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { DoctorNewOfficeFlow } from '../hooks';

	let {
		locale,
		flow,
		officesHref,
		onCancel,
		onNext
	}: {
		locale: SupportedLocale;
		flow: DoctorNewOfficeFlow;
		/** «‹» below 950: «Ιατρεία» (🔴 D-W53-40: the confirmation, for an office's address). */
		officesHref: string;
		onCancel: () => void;
		/** The address is in the flow's memory: «Επιβεβαιώστε τη διεύθυνση». */
		onNext: () => void;
	} = $props();

	const options = $derived({ locale });

	async function choose(run: () => Promise<boolean>) {
		if (await run()) onNext();
	}
</script>

<!-- 🔴 D-W53-22 · step 1 (`64-switch/sw.js` `ofFindPage`, `86-offices/shots/m-find.png`, `w-find-1440.png`): «Νέο ιατρείο ·
     1 από 3», «Πού είναι το νέο ιατρείο;», the registration's search (D-W53-03: the shared `AddressSearch` — below two
     letters «Χρήση τρέχουσας τοποθεσίας», from two Google's places through our server, «Μη αυτόματη εισαγωγή
     διεύθυνσης», «Google Maps»). A place chosen opens its confirmation. «Άκυρο» alone in the bar: the way on is a row of
     the list. 🔴 D-W53-40: «Αναζήτηση άλλης διεύθυνσης» of an office opens it too, over «Διεύθυνση ιατρείου»; its «Άκυρο»
     goes back to the confirmation with the office's own address (`sw.js` `of-prev`). -->
<StepScreen
	eyebrow={flow.editing
		? m.doctor_office_address_eyebrow({}, options)
		: m.doctor_new_office_step({ step: 1 }, options)}
	title={m.doctor_new_office_find_title({}, options)}
	subtitle={m.doctor_new_office_find_lead({}, options)}
	backHref={officesHref}
	onBack={() => {}}
	backLabel={m.doctor_my_profile_back({}, options)}
	backIcon="chevron-back"
	placement="menu"
	besideList
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={null}
	{onCancel}
	testId="doctor-new-office-find"
	backTestId="doctor-new-office-back"
	cancelTestId="doctor-new-office-cancel"
>
	<AddressSearch
		bind:query={flow.search.query}
		view={flow.search.view}
		picking={flow.search.picking}
		locating={flow.locating}
		notice={flow.notice}
		labels={{
			field: m.doctor_onboarding_address_search_label({}, options),
			placeholder: m.doctor_onboarding_address_search_placeholder({}, options),
			here: m.doctor_onboarding_address_current_location({}, options),
			suggestions: m.doctor_onboarding_address_suggestions({}, options),
			manual: m.doctor_onboarding_address_manual({}, options),
			attribution: m.doctor_onboarding_address_attribution({}, options),
			attributionLabel: m.doctor_onboarding_address_attribution_label({}, options),
			none: m.doctor_onboarding_address_no_results({}, options),
			failed: m.doctor_onboarding_address_search_error({}, options)
		}}
		onHere={() => void choose(() => flow.locate())}
		onPick={(suggestion) => void choose(() => flow.choose(suggestion))}
		onManual={() => {
			flow.manual();
			onNext();
		}}
		testId="doctor-new-office-address"
	/>
</StepScreen>
