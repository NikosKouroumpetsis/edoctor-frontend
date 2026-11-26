<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { NO_OFFICE_AMENITIES, type OfficeAmenities } from '$shared/lib/office-form';
	import { AmenityPicker } from '$shared/ui/organisms/amenity-picker';

	const labels = {
		group: 'Τι έχει',
		parking: 'Parking',
		parkingHint: 'Βρίσκουν πού να αφήσουν το αυτοκίνητο.',
		parkingKinds: 'Τι parking υπάρχει;',
		parkingKind: {
			PRIVATE: 'Ιδιωτικό parking',
			PUBLIC_NEARBY: 'Δημόσιο parking κοντά',
			STREET: 'Στάθμευση στον δρόμο'
		},
		access: 'Πρόσβαση ΑμεΑ',
		accessHint: 'Είσοδος χωρίς σκαλιά ή με ράμπα.',
		accessMore: 'Τι άλλο υπάρχει;',
		accessToilet: 'Τουαλέτα ΑμεΑ',
		accessParking: 'Θέση στάθμευσης ΑμεΑ',
		elevator: 'Ανελκυστήρας',
		elevatorHint: 'Στον 2ο όροφο.',
		transit: 'Κοντά σε μέσα μεταφοράς',
		transitHint: 'Μετρό, ηλεκτρικός, τραμ ή λεωφορείο σε λίγα λεπτά.'
	};

	// D-W53-39: the amenities as cards one under the other, the details under their card.
	const { Story } = defineMeta({
		title: 'Organisms/AmenityPicker',
		component: AmenityPicker,
		tags: ['autodocs']
	});
</script>

<script lang="ts">
	let chosen = $state<OfficeAmenities>({
		...NO_OFFICE_AMENITIES,
		parking: true,
		parkingKinds: ['PUBLIC_NEARBY'],
		elevator: true
	});
	let ground = $state<OfficeAmenities>(NO_OFFICE_AMENITIES);
</script>

<Story name="Some chosen, second floor">
	{#snippet template()}
		<div class="w-full max-w-form">
			<AmenityPicker
				{labels}
				value={chosen}
				floor={2}
				onChange={(next) => (chosen = next)}
				testId="chosen"
				parkingTestId="chosen-parking"
				accessTestId="chosen-access"
			/>
		</div>
	{/snippet}
</Story>

<Story name="Ground floor, none">
	{#snippet template()}
		<div class="w-full max-w-form">
			<AmenityPicker
				{labels}
				value={ground}
				floor={0}
				onChange={(next) => (ground = next)}
				testId="ground"
				parkingTestId="ground-parking"
				accessTestId="ground-access"
			/>
		</div>
	{/snippet}
</Story>
