<script lang="ts">
	import { tick } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { NoteField } from '$shared/ui/molecules/note-field';
	import { TILL_SALE_NOTE_MAX_LENGTH } from '$modules/till/config';
	import { tillSaleNoteCounter } from '$modules/till/lib/sale';
	import type { TillSale } from '../hooks';
	import Change from './change.svelte';

	let { sale, locale }: { sale: TillSale; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
	const notes = $derived(sale.cart?.notes ?? null);
	const open = $derived(sale.noteOpen);
	const label = $derived(
		open
			? m.till_pay_methods_sort_done({}, options)
			: notes
				? m.booking_summary_change({}, options)
				: m.booking_summary_add({}, options)
	);

	let box = $state<HTMLElement | null>(null);
	$effect(() => {
		if (!open || !box) return;
		void tick().then(() => box?.querySelector('textarea')?.focus());
	});

	function press() {
		if (open) void sale.doneNote();
		else sale.openNote();
	}
</script>

<section data-testid="till-sale-note" data-open={open || undefined} class="mt-6">
	<div class="flex flex-row items-start justify-between gap-3">
		<div class="min-w-0 flex-1">
			<p class="text-body-sm font-semibold text-foreground">
				{m.payments_sale_note_title({}, options)}
			</p>
			{#if !open && !notes}
				<p class="mt-1 text-label-lg font-normal text-muted-foreground">
					{m.payments_sale_note_hint({}, options)}
				</p>
			{/if}
		</div>
		<Change
			{label}
			aria-busy={sale.noteSaving || undefined}
			onclick={press}
			testId="till-sale-note-action"
		/>
	</div>
	{#if open}
		<div bind:this={box} class="mt-3">
			<NoteField
				label={m.payments_sale_note_title({}, options)}
				labelAs="hidden"
				placeholder={m.payments_sale_note_placeholder({}, options)}
				value={sale.noteDraft}
				counter={tillSaleNoteCounter(sale.noteDraft, locale)}
				error={sale.noteError}
				maxLength={TILL_SALE_NOTE_MAX_LENGTH}
				height="short"
				onInput={(value) => sale.typeNote(value)}
				testId="till-sale-note-field"
			/>
		</div>
	{:else if notes}
		<p
			data-testid="till-sale-note-value"
			class="mt-1.5 text-body-md whitespace-pre-wrap text-foreground"
		>
			{notes}
		</p>
	{/if}
</section>
