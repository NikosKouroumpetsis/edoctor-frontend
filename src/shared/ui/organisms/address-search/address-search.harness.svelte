<script lang="ts">
	import type { AddressSearchView, AddressSuggestion } from '$shared/lib/address-search';
	import { AddressSearch } from '$shared/ui/organisms/address-search';

	let {
		view,
		picking = false,
		locating = false,
		notice = null,
		onHere,
		onPick,
		onManual
	}: {
		view: AddressSearchView;
		picking?: boolean;
		locating?: boolean;
		notice?: string | null;
		onHere: () => void;
		onPick: (suggestion: AddressSuggestion) => void;
		onManual: () => void;
	} = $props();

	let query = $state('');
</script>

<!-- Tests only: the search with its words and a view handed in, the typed words held here. -->
<AddressSearch
	bind:query
	{view}
	{picking}
	{locating}
	{notice}
	labels={{
		field: 'Διεύθυνση',
		placeholder: 'Οδός και αριθμός, πόλη',
		here: 'Χρήση τρέχουσας τοποθεσίας',
		suggestions: 'Προτεινόμενα',
		manual: 'Μη αυτόματη εισαγωγή διεύθυνσης',
		attribution: 'Google Maps',
		attributionLabel: 'Προτάσεις από Google Maps',
		none: 'Δεν βρέθηκε η διεύθυνση.',
		failed: 'Η αναζήτηση δεν είναι διαθέσιμη.'
	}}
	{onHere}
	{onPick}
	{onManual}
	testId="search"
/>
<p data-testid="typed">{query}</p>
