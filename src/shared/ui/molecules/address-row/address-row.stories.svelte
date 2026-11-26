<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import MapPinIcon from '~icons/lucide/map-pin';
	import NavigationIcon from '~icons/lucide/navigation';
	import PencilIcon from '~icons/lucide/pencil';
	import { AddressRow } from '$shared/ui/molecules/address-row';

	const noop = () => {};

	// D-W53-03: the row of an address search — a place, the device's position, the address typed by hand.
	const { Story } = defineMeta({
		title: 'Molecules/AddressRow',
		component: AddressRow,
		tags: ['autodocs']
	});
</script>

{#snippet pin()}<MapPinIcon class="icon-lg" />{/snippet}
{#snippet locate()}<NavigationIcon class="icon-lg" />{/snippet}
{#snippet pencil()}<PencilIcon class="icon-lg" />{/snippet}

<Story name="A search">
	{#snippet template()}
		<div class="flex flex-col">
			<AddressRow
				title="Χρήση τρέχουσας τοποθεσίας"
				icon={locate}
				busy={false}
				onclick={noop}
				testId="here"
			/>
			<AddressRow
				title="Κηφισίας 220"
				line="Χαλάνδρι, Ελλάδα"
				icon={pin}
				busy={false}
				onclick={noop}
				testId="place"
			/>
			<AddressRow
				title="Μη αυτόματη εισαγωγή διεύθυνσης"
				icon={pencil}
				busy={false}
				onclick={noop}
				testId="manual"
			/>
		</div>
	{/snippet}
</Story>

<Story name="Busy">
	{#snippet template()}
		<AddressRow
			title="Χρήση τρέχουσας τοποθεσίας"
			icon={locate}
			busy
			onclick={noop}
			testId="busy"
		/>
	{/snippet}
</Story>
