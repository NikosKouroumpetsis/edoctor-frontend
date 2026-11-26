<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useAddressSearch, type AddressSuggestion } from '$shared/lib/address-search';
	import { resolveDeviceLocation } from '$shared/lib/location';
	import { AddressSearch } from '$shared/ui/organisms/address-search';
	import type { DoctorOnboardingDraftFields } from '$modules/doctor-onboarding/types';
	import {
		addressEditsOfDetails,
		addressEditsOfDevice,
		addressEditsOfManual
	} from '$modules/doctor-onboarding/lib/payload';
	import SubFrame from '../components/sub-frame.svelte';
	import { useDoctorOnboardingStep } from '../hooks/use-step.svelte';
	import type { DoctorOnboardingContext } from '../types';

	let props: DoctorOnboardingContext = $props();

	const controller = useDoctorOnboardingStep(() => props, 'address-search');
	const draft = controller.draft;
	const options = $derived({ locale: props.locale });
	// 🔴 D-W53-03: the shared search's memory — the same one a new office of the doctor's dashboard asks with.
	const search = useAddressSearch(
		() => controller.signedIn,
		() => controller.session?.expire({})
	);
	let notice = $state<string | null>(null);
	let locating = $state(false);

	/** The address chosen, typed or located: «Επιβεβαιώστε τη διεύθυνση» takes this screen's place in the history. */
	function confirm(edits: Partial<DoctorOnboardingDraftFields['office']>) {
		draft.update('office', edits);
		controller.replace('address-confirm');
	}

	async function choose(suggestion: AddressSuggestion) {
		if (search.picking) return;
		notice = null;
		const answer = await search.pick(suggestion);
		if ('details' in answer) {
			confirm(addressEditsOfDetails(answer.details));
			return;
		}
		// The sign-in opens over the page (NIT-2): nothing to say here.
		if (answer.failure === 'session') return;
		notice =
			answer.failure === 'outside-greece'
				? m.doctor_onboarding_address_no_results({}, options)
				: m.doctor_onboarding_address_search_error({}, options);
	}

	/** D-W3-12: the browser's point for the pin alone; the street and the town are typed on the next screen. */
	async function locate() {
		if (locating) return;
		notice = null;
		locating = true;
		const result = await resolveDeviceLocation({ highAccuracy: true });
		locating = false;
		if (result.status === 'granted') {
			confirm(addressEditsOfDevice(result.coords));
			return;
		}
		notice =
			result.status === 'denied'
				? m.criteria_location_denied({}, options)
				: m.criteria_location_unavailable({}, options);
	}
</script>

<!-- 37 · «Εισαγάγετε τη διεύθυνση του ιατρείου» (record §6.7.2, U-109.2): a page of its own (U-102). The field (at most
     120); below two letters «Χρήση τρέχουσας τοποθεσίας» (the browser's point only, D-W3-12); from two letters, 300 ms
     after the last key, «Προτεινόμενα» with up to five of Google's places — their words are data, shown as text —, «Μη
     αυτόματη εισαγωγή διεύθυνσης» and «Google Maps» under them (no map on this screen, record §6.6); none or a failure
     says so and keeps the manual row. 🔴 D-W53-03: the search itself is the shared one (`AddressSearch`). -->
<SubFrame
	context={props}
	title={m.doctor_onboarding_address_title({}, options)}
	backHref={controller.hrefOf('location')}
	onBack={controller.goBack}
	testId="doctor-onboarding-address-search"
>
	<AddressSearch
		bind:query={search.query}
		view={search.view}
		picking={search.picking}
		{locating}
		{notice}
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
		onHere={() => void locate()}
		onPick={(suggestion) => void choose(suggestion)}
		onManual={() => confirm(addressEditsOfManual())}
		testId="doctor-onboarding-address"
	/>
</SubFrame>
