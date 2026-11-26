<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { PlaceDetails } from '$shared/ui/organisms/place-details';

	const labels = {
		phone: 'Τηλέφωνο',
		floor: 'Όροφος',
		floorDown: 'Χαμηλότερος όροφος',
		floorUp: 'Ψηλότερος όροφος',
		floorValue: (floor: number) => (floor < 0 ? 'Υπόγειο' : floor === 0 ? 'Ισόγειο' : `${floor}ος`),
		directions: 'Οδηγίες για να σας βρουν (προαιρετικό)',
		directionsPlaceholder: 'π.χ. Είσοδος από την πίσω πλευρά του κτιρίου.',
		directionsCount: (count: number) => `${count}/1000`
	};

	// D-W53-39: the phone, the floor and the directions of a place, one under the other.
	const { Story } = defineMeta({
		title: 'Organisms/PlaceDetails',
		component: PlaceDetails,
		tags: ['autodocs']
	});
</script>

<script lang="ts">
	let phone = $state('210 692 4410');
	let floor = $state(2);
	let directions = $state('Είσοδος από την πίσω πλευρά.');
	let emptyPhone = $state('');
</script>

<Story name="Filled">
	{#snippet template()}
		<div class="w-full max-w-form">
			<PlaceDetails
				{labels}
				{phone}
				phoneHelp="Χρειάζεται για να ανοίξουν οι ώρες."
				{floor}
				{directions}
				onPhone={(next) => (phone = next)}
				onFloor={(next) => (floor = next)}
				onDirections={(next) => (directions = next)}
			/>
		</div>
	{/snippet}
</Story>

<Story name="The phone missing">
	{#snippet template()}
		<div class="w-full max-w-form">
			<PlaceDetails
				{labels}
				phone={emptyPhone}
				phoneError="Συμπληρώστε έγκυρο τηλέφωνο."
				floor={0}
				directions=""
				onPhone={(next) => (emptyPhone = next)}
				onFloor={() => {}}
				onDirections={() => {}}
			/>
		</div>
	{/snippet}
</Story>
