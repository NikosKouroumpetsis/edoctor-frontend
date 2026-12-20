<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import {
		TILL_DOCUMENTS_PERIODS,
		tillDocumentsPeriodLabel,
		type TillDocumentsPeriod
	} from '$modules/till/lib/documents';
	import type { TillDocuments } from '../hooks';

	let { documents, locale }: { documents: TillDocuments; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
	const title = $derived(m.till_documents_period({}, options));
	const rows = $derived(
		TILL_DOCUMENTS_PERIODS.map((period) => ({
			value: period,
			label: tillDocumentsPeriodLabel(period, locale)
		}))
	);
	const ranged = $derived(documents.periodDraft === 'range');
</script>

{#snippet footer()}
	<Button
		tone="contrast"
		hover={false}
		label={m.till_documents_period_show({}, options)}
		disabled={!documents.rangeReady}
		textClass="text-body-lg"
		class="w-full"
		onclick={() => documents.showRange()}
		data-testid="till-documents-period-show"
	/>
{/snippet}

<!-- 🔴 D-W64-1D · U-316.4 (`docs.js` `sheet` `per`, `130-docs/shots/m-psheet.png`): «Περίοδος» over the page — the shared
     `ActionDialog` (a sheet from below under 744, the window from it), the ready periods one under the other, ONE choice
     (U-112): a press applies it and closes; «Από - έως» shows its two days («Από», «Έως», the browser's own date control)
     and waits for «Εμφάνιση». Days never past today (the field refuses the future). -->
<ActionDialog
	bind:open={() => documents.periodOpen, (next) => !next && documents.closePeriod()}
	{title}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => documents.closePeriod()}
	footer={ranged ? footer : undefined}
	testId="till-documents-period"
>
	<RadioRows
		label={title}
		value={documents.periodDraft}
		options={rows}
		frame="always"
		onChange={(value) => documents.pickPeriod(value as TillDocumentsPeriod)}
		testId="till-documents-period-rows"
	/>
	{#if ranged}
		<div data-testid="till-documents-range" class="mt-4 grid grid-cols-2 gap-3">
			<DateOfBirthField
				variant="single"
				label={m.till_documents_period_from({}, options)}
				bind:value={() => documents.rangeDraft.from, (day) => documents.setRange('from', day)}
			/>
			<DateOfBirthField
				variant="single"
				label={m.till_documents_period_to({}, options)}
				bind:value={() => documents.rangeDraft.to, (day) => documents.setRange('to', day)}
			/>
		</div>
	{/if}
</ActionDialog>
