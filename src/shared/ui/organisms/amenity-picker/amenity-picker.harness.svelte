<script lang="ts">
	import { NO_OFFICE_AMENITIES, type OfficeAmenities } from '$shared/lib/office-form';
	import AmenityPicker from './amenity-picker.svelte';

	let {
		start = NO_OFFICE_AMENITIES,
		floor = 2,
		onChange
	}: {
		start?: OfficeAmenities;
		floor?: number;
		onChange?: (next: OfficeAmenities) => void;
	} = $props();

	// svelte-ignore state_referenced_locally
	let value = $state(start);

	const labels = {
		group: 'Τι έχει',
		parking: 'Parking',
		parkingHint: 'Βρίσκουν πού να αφήσουν το αυτοκίνητο.',
		parkingKinds: 'Τι parking υπάρχει;',
		parkingKind: { PRIVATE: 'Ιδιωτικό', PUBLIC_NEARBY: 'Δημόσιο κοντά', STREET: 'Στον δρόμο' },
		access: 'Πρόσβαση ΑμεΑ',
		accessHint: 'Χωρίς σκαλιά.',
		accessMore: 'Τι άλλο υπάρχει;',
		accessToilet: 'Τουαλέτα ΑμεΑ',
		accessParking: 'Θέση στάθμευσης ΑμεΑ',
		elevator: 'Ανελκυστήρας',
		elevatorHint: 'Στον 2ο όροφο.',
		transit: 'Κοντά σε μέσα μεταφοράς',
		transitHint: 'Σε λίγα λεπτά.'
	};
</script>

<AmenityPicker
	{labels}
	{value}
	{floor}
	onChange={(next) => {
		value = next;
		onChange?.(next);
	}}
	testId="amenity"
	parkingTestId="parking-kind"
	accessTestId="access-detail"
/>
