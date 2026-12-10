<script module lang="ts">
	import type { Snippet } from 'svelte';
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import type { AppointmentReceipt } from '$shared/lib/appointment-receipt';
	import { tillAppointmentReceiptView } from '$modules/till/lib/appointment-receipt';
	import Block from '../components/block.svelte';
	import Row from '../components/row.svelte';

	/** The prototype's day (`sale.js` «Screen 117»): Saturday 14 November 2026 — synthetic, names of nobody. */
	const DAY = '2026-11-14';
	const CART = '0199a0d0-0000-7000-8000-000000001170';
	const DOCUMENT = '0199a0d0-0000-7000-8000-000000001171';
	const NONE: AppointmentReceipt = { state: 'none' };
	const OPEN: AppointmentReceipt = {
		state: 'open',
		cartId: CART,
		startedAt: '2026-11-14T07:15:00.000Z'
	};
	const ISSUED: AppointmentReceipt = {
		state: 'issued',
		documentId: DOCUMENT,
		code: 'ΑΠΥ-Α',
		number: 129,
		totalInCents: 6000,
		method: 'cash',
		issuedAt: '2026-11-14T07:20:00.000Z'
	};
	const cartHref = (cartId: string) => `#cart-${cartId}`;
	const doneHref = (documentId: string) => `#done-${documentId}`;

	// 🔴 D-W62-G7 (card w62-w16, screen 117): «Απόδειξη» of an appointment for its check beside the test server — 68's
	// section in its three forms (and an ended licence's open one), 66's row in its three (no server: nothing is pressed
	// for real). 107's part is `ui/sale/page/appointment.stories.svelte`. Light and dark, the eight widths.
	const { Story } = defineMeta({
		title: 'Till/117 Appointment Receipt',
		parameters: { layout: 'fullscreen' }
	});
</script>

{#snippet frame(children: Snippet)}
	<main
		class="mx-auto flex w-full max-w-content flex-col px-gutter-sm py-4 tablet:max-w-document-wide"
	>
		{@render children()}
	</main>
{/snippet}

{#snippet detail(receipt: AppointmentReceipt, readOnly: boolean)}
	{#snippet body()}
		<Block
			view={tillAppointmentReceiptView(
				{ receipt, services: ['Επίσκεψη'], totalInCents: 4500 },
				DAY,
				'el'
			)}
			locale="el"
			{readOnly}
			busy={false}
			{cartHref}
			{doneHref}
			onCut={() => {}}
		/>
	{/snippet}
	{@render frame(body)}
{/snippet}

<Story name="Detail None" exportName="DetailNone">
	{#snippet template()}
		{@render detail(NONE, false)}
	{/snippet}
</Story>

<Story name="Detail Open" exportName="DetailOpen">
	{#snippet template()}
		{@render detail(OPEN, false)}
	{/snippet}
</Story>

<Story name="Detail Open Ended Licence" exportName="DetailOpenEndedLicence">
	{#snippet template()}
		{@render detail(OPEN, true)}
	{/snippet}
</Story>

<Story name="Detail Issued" exportName="DetailIssued">
	{#snippet template()}
		{@render detail(ISSUED, false)}
	{/snippet}
</Story>

<Story name="Today Rows" exportName="TodayRows">
	{#snippet template()}
		{#snippet body()}
			<ul class="grid grid-cols-1 gap-3">
				{#each [NONE, OPEN, ISSUED] as receipt (receipt.state)}
					<li class="rounded-lg border border-border p-4">
						<Row {receipt} locale="el" readOnly={false} busy={false} {cartHref} onCut={() => {}} />
					</li>
				{/each}
			</ul>
		{/snippet}
		{@render frame(body)}
	{/snippet}
</Story>
