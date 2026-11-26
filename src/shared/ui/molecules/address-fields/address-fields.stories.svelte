<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { AddressFields } from '$shared/ui/molecules/address-fields';

	const labels = {
		country: 'Χώρα',
		countryValue: 'Ελλάδα',
		street: 'Οδός και αριθμός',
		postalCode: 'Ταχυδρομικός κώδικας',
		city: 'Πόλη ή περιοχή',
		postalCodeError: 'Ο ταχυδρομικός κώδικας έχει 5 ψηφία.'
	};

	// D-W53-03: the joined fields of an address — filled by a suggestion, or typed by hand.
	const { Story } = defineMeta({
		title: 'Molecules/AddressFields',
		component: AddressFields,
		tags: ['autodocs']
	});
</script>

<script lang="ts">
	let filled = $state({ streetLine: 'Κηφισίας 220', postalCode: '152 31', city: 'Χαλάνδρι' });
	let typed = $state({ streetLine: '', postalCode: '152', city: '' });
</script>

<Story name="Filled">
	{#snippet template()}
		<div class="w-full max-w-form">
			<AddressFields
				values={filled}
				{labels}
				onChange={(edits) => (filled = { ...filled, ...edits })}
				testId="filled"
			/>
		</div>
	{/snippet}
</Story>

<Story name="Typed, the postal code short">
	{#snippet template()}
		<div class="w-full max-w-form">
			<AddressFields
				values={typed}
				{labels}
				onChange={(edits) => (typed = { ...typed, ...edits })}
				testId="typed"
			/>
		</div>
	{/snippet}
</Story>
