<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { tillSaleServiceItemChoices } from '$modules/till/lib/sale-appointment';
	import type { TillSaleAppointmentItem } from '../hooks';
	import Missing from '../components/missing.svelte';
	import ItemDialog from '../components/item-dialog.svelte';

	/** The prototype's service without an item (`sale.js` `q17=cartnoitem`) — synthetic, names of nobody. */
	const SERVICE = {
		serviceId: '0199a0d0-0000-7000-8000-000000001172',
		title: 'Υπέρηχος καρδιάς',
		amountInCents: 8000,
		itemId: null,
		missingItem: true
	};
	const CHOICES = tillSaleServiceItemChoices(
		[
			{
				id: '0199a0d0-0000-7000-8000-000000001173',
				description: 'Ιατρική επίσκεψη',
				type: 'service',
				vatRate: 0,
				article22: false,
				totalInCents: 6000,
				archivedAt: null,
				profileService: null
			},
			{
				id: '0199a0d0-0000-7000-8000-000000001174',
				description: 'Επανέλεγχος',
				type: 'service',
				vatRate: 0,
				article22: false,
				totalInCents: 0,
				archivedAt: null,
				profileService: null
			}
		],
		'el'
	);
	/** 107's service without an item as the page holds it, its window open or not (no server: nothing is pressed for real). */
	const itemOf = (open: boolean, unpicked = false) =>
		({
			missing: [SERVICE],
			service: open ? SERVICE : null,
			choices: CHOICES,
			itemsView: 'ready',
			pick: null,
			keep: true,
			unpicked,
			busy: false,
			creating: false,
			tillOnly: false,
			retry: () => {},
			open: () => {},
			close: () => {},
			choose: () => {},
			toggleKeep: () => {},
			confirm: async () => {},
			openNew: () => {},
			leaveNew: () => {},
			created: () => {}
		}) as unknown as TillSaleAppointmentItem;

	// 🔴 D-W62-GA (card w62-w16, screen 117): 107's box of a service of the appointment without an item and its window
	// «Ποιο είδος κόβει την «{υπηρεσία}»» for their check beside the test server. Light and dark, the eight widths.
	const { Story } = defineMeta({
		title: 'Till/117 Sale From Appointment',
		parameters: { layout: 'fullscreen' }
	});
</script>

<Story name="Missing Item" exportName="MissingItem">
	{#snippet template()}
		<main
			class="mx-auto flex w-full max-w-content flex-col px-gutter-sm py-4 tablet:max-w-document-wide"
		>
			<Missing item={itemOf(false)} locale="el" />
		</main>
	{/snippet}
</Story>

<Story name="Item Window" exportName="ItemWindow">
	{#snippet template()}
		<ItemDialog item={itemOf(true)} locale="el" />
	{/snippet}
</Story>

<Story name="Item Window Unpicked" exportName="ItemWindowUnpicked">
	{#snippet template()}
		<ItemDialog item={itemOf(true, true)} locale="el" />
	{/snippet}
</Story>

<Story name="Item Window English" exportName="ItemWindowEnglish">
	{#snippet template()}
		<ItemDialog item={itemOf(true)} locale="en" />
	{/snippet}
</Story>
