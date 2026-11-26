<script lang="ts">
	import { untrack } from 'svelte';
	import { AddressFields, type AddressFieldsValues } from '$shared/ui/molecules/address-fields';

	let {
		start,
		onChange
	}: { start: AddressFieldsValues; onChange: (edits: Partial<AddressFieldsValues>) => void } =
		$props();

	// The caller keeps the values, as a page does (the group only draws them and calls back).
	let values = $state(untrack(() => ({ ...start })));
</script>

<!-- Tests only: the joined fields of an address with their words, the values held here. -->
<AddressFields
	{values}
	labels={{
		country: 'Χώρα',
		countryValue: 'Ελλάδα',
		street: 'Οδός και αριθμός',
		postalCode: 'Ταχυδρομικός κώδικας',
		city: 'Πόλη ή περιοχή',
		postalCodeError: 'Ο ταχυδρομικός κώδικας έχει 5 ψηφία.'
	}}
	onChange={(edits) => {
		values = { ...values, ...edits };
		onChange(edits);
	}}
	testId="place"
/>
