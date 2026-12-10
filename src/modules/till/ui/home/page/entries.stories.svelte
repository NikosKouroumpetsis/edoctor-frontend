<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { m } from '$paraglide/messages.js';
	import { Button } from '$shared/ui/primitives/button';
	import { tillHomeCartLine } from '$modules/till/lib/home';
	import { tillAmountText } from '$modules/till/lib/items';
	import TillNewReceiptAsk, { type TillNewReceipt } from '$modules/till/ui/new-receipt';
	import Card from '../components/card.svelte';
	import New from '../components/new.svelte';

	/** The prototype's open receipt (`till.js` `DAY.open`) — synthetic, names of nobody. */
	const OPEN = {
		id: '0199a0d0-0000-7000-8000-000000000320',
		customer: 'Αντώνης Πέτρου',
		lines: ['Επίσκεψη', 'Ηλεκτροκαρδιογράφημα'],
		count: 2,
		totalInCents: 9000
	};
	/** «Νέα απόδειξη» as the page holds it, its question open on the open receipt (no server: nothing is pressed for real). */
	const asking: TillNewReceipt = {
		busy: false,
		replacing: false,
		question: OPEN,
		start: async () => 'skipped',
		startAppointment: async () => 'skipped',
		keep: () => {},
		replace: async () => 'skipped',
		close: () => {}
	};

	// 🔴 D-W62-ED (card w62-w14b, round B of 115): 96's ways into the sale for its check beside the test server — «Νέα
	// απόδειξη» in its two places (beside the pill from 744, floating below it), on or off with its reason, the cards'
	// «Δείτε την πληρωμή» / «Συνέχεια», and the question «Υπάρχει ανοιχτή απόδειξη». Light and dark, the eight widths.
	const { Story } = defineMeta({
		title: 'Till/96 New Receipt',
		parameters: { layout: 'fullscreen' }
	});
</script>

{#snippet seePayment()}
	<Button
		tone="outline"
		radius="full"
		hover={false}
		label={m.payments_home_attention_see_payment({}, { locale: 'el' })}
	/>
{/snippet}
{#snippet resume()}
	<Button
		tone="outline"
		radius="full"
		hover={false}
		label={m.till_home_open_resume({}, { locale: 'el' })}
		href="#open"
	/>
{/snippet}
{#snippet day(off: boolean)}
	<main
		class="mx-auto flex w-full max-w-content flex-col px-gutter-sm pb-section tablet:max-w-document-wide"
	>
		<div class="grid grid-cols-[1fr_auto_1fr] items-center pt-2 pb-2.5">
			<div class="col-start-3 justify-self-end">
				<New locale="el" place="top" disabled={off} reasonId="why" onPress={() => {}} />
			</div>
		</div>
		{#if off}
			<span id="why" hidden>{m.till_home_provider_title({}, { locale: 'el' })}</span>
		{/if}
		<ul class="mt-3 grid grid-cols-1 gap-3">
			<Card
				title={m.till_home_attention_card({}, { locale: 'el' })}
				line={`${tillAmountText(4000, 'el')} · 12:31`}
				warm
				action={seePayment}
				testId="till-home-attention-card"
			/>
			<Card
				title={OPEN.customer}
				line={tillHomeCartLine(OPEN, 'el')}
				amount={tillAmountText(OPEN.totalInCents, 'el')}
				action={resume}
				testId="till-home-open-card"
			/>
		</ul>
		<div aria-hidden="true" class="h-control-xl tablet:hidden"></div>
		<New locale="el" place="float" disabled={off} reasonId="why" onPress={() => {}} />
	</main>
{/snippet}

<Story name="Entries" exportName="Entries">
	{#snippet template()}
		{@render day(false)}
	{/snippet}
</Story>

<Story name="Entries Off" exportName="EntriesOff">
	{#snippet template()}
		{@render day(true)}
	{/snippet}
</Story>

<Story name="Question" exportName="Question">
	{#snippet template()}
		{@render day(false)}
		<TillNewReceiptAsk receipt={asking} locale="el" />
	{/snippet}
</Story>

<Story name="Question English" exportName="QuestionEnglish">
	{#snippet template()}
		<TillNewReceiptAsk receipt={asking} locale="en" />
	{/snippet}
</Story>
