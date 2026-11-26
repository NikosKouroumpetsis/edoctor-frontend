<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { AddressSearch } from '$shared/ui/organisms/address-search';

	const noop = () => {};
	const labels = {
		field: 'Διεύθυνση',
		placeholder: 'Οδός και αριθμός, πόλη',
		here: 'Χρήση τρέχουσας τοποθεσίας',
		suggestions: 'Προτεινόμενα',
		manual: 'Μη αυτόματη εισαγωγή διεύθυνσης',
		attribution: 'Google Maps',
		attributionLabel: 'Προτάσεις από Google Maps',
		none: 'Δεν βρέθηκε η διεύθυνση. Δοκιμάστε με την πόλη, ή συμπληρώστε τη μόνοι σας.',
		failed: 'Η αναζήτηση δεν είναι διαθέσιμη αυτή τη στιγμή.'
	};
	const suggestions = [
		{ placeId: 'ChIJstory0000001', mainText: 'Λεωφ. Κηφισίας 120', secondaryText: 'Αθήνα, Ελλάδα' },
		{ placeId: 'ChIJstory0000002', mainText: 'Κηφισίας 220', secondaryText: 'Χαλάνδρι, Ελλάδα' }
	];

	// D-W53-03: an address search — its states handed in, as the shared search's memory gives them.
	const { Story } = defineMeta({
		title: 'Organisms/AddressSearch',
		component: AddressSearch,
		tags: ['autodocs']
	});
</script>

<script lang="ts">
	let idle = $state('');
	let found = $state('κηφισ');
	let none = $state('ξξξ');
</script>

<Story name="Below two letters">
	{#snippet template()}
		<div class="w-full max-w-form">
			<AddressSearch
				bind:query={idle}
				view={{ kind: 'idle' }}
				picking={false}
				locating={false}
				{labels}
				onHere={noop}
				onPick={noop}
				onManual={noop}
				testId="idle"
			/>
		</div>
	{/snippet}
</Story>

<Story name="Suggestions">
	{#snippet template()}
		<div class="w-full max-w-form">
			<AddressSearch
				bind:query={found}
				view={{ kind: 'suggestions', suggestions }}
				picking={false}
				locating={false}
				{labels}
				onHere={noop}
				onPick={noop}
				onManual={noop}
				testId="found"
			/>
		</div>
	{/snippet}
</Story>

<Story name="None found">
	{#snippet template()}
		<div class="w-full max-w-form">
			<AddressSearch
				bind:query={none}
				view={{ kind: 'none' }}
				picking={false}
				locating={false}
				{labels}
				onHere={noop}
				onPick={noop}
				onManual={noop}
				testId="none"
			/>
		</div>
	{/snippet}
</Story>
