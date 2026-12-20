<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { Button } from '$shared/ui/primitives/button';
	import { FieldMessage } from '$shared/ui/primitives/field-message';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { tillReportEarliestDay, tillReportMonthChoices } from '$modules/till/lib/reports';
	import type { TillReports } from '../hooks';

	let { reports, locale }: { reports: TillReports; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
	const earliest = $derived(tillReportEarliestDay(reports.today));
	const months = $derived(tillReportMonthChoices(reports.today, locale));
	const ids = {
		from: useId(undefined, 'till-reports-from'),
		to: useId(undefined, 'till-reports-to')
	};
	const messageId = useId(undefined, 'till-reports-months-message');
	const setOpen = (next: boolean) => {
		if (!next) reports.closeSheet();
	};
	const selectClass =
		'block min-h-control-lg w-full rounded-md border border-input bg-card px-3 text-body-lg text-foreground outline-none focus-visible:border-ring aria-[invalid=true]:border-danger';
</script>

{#snippet buttons(testId: string)}
	<!-- U-321 (134's windows): 28 from the fields — the scale's 24 and 4; the two buttons 12 apart. -->
	<div class="mt-6 flex w-full flex-col gap-3 pt-1">
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={m.till_reports_apply({}, options)}
			textClass="text-body-lg"
			class="w-full"
			onclick={() => reports.applySheet()}
			data-testid={`${testId}-apply`}
		/>
		<Button
			tone="outline"
			hover={false}
			label={m.payments_sale_cancel_back({}, options)}
			textClass="text-body-lg"
			class="w-full"
			onclick={() => reports.closeSheet()}
			data-testid={`${testId}-back`}
		/>
	</div>
{/snippet}

<!-- 🔴 D-W64-87 · U-102 (`docs.js` `repSheet`, `137-reports/shots/m-range-sheet.png`): «Από-έως» — «Ποιες ημέρες να δείξει η
     αναφορά.», «Από», «Έως» (the browser's own date control, never past today nor before the server's ten years), the line
     under them, «Εφαρμογή» / «Πίσω»; «έως» before «από» says so and the window stays. -->
<ActionDialog
	bind:open={() => reports.sheet === 'range', setOpen}
	title={m.till_reports_range({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => reports.closeSheet()}
	testId="till-reports-range"
>
	<p data-testid="till-reports-range-lead" class="text-body-md text-muted-foreground">
		{m.till_reports_range_lead({}, options)}
	</p>
	<div class="mt-4 grid gap-3">
		<div data-testid="till-reports-range-from">
			<DateOfBirthField
				variant="single"
				size="lg"
				min={earliest}
				label={m.till_reports_from({}, options)}
				bind:value={() => reports.draft.from, (next: string) => reports.setDraft('from', next)}
			/>
		</div>
		<div data-testid="till-reports-range-to">
			<DateOfBirthField
				variant="single"
				size="lg"
				min={earliest}
				label={m.till_reports_to({}, options)}
				bind:value={() => reports.draft.to, (next: string) => reports.setDraft('to', next)}
				helperText={m.till_reports_range_help({}, options)}
				error={reports.draftFailed ? m.till_reports_range_error({}, options) : undefined}
			/>
		</div>
	</div>
	{@render buttons('till-reports-range')}
</ActionDialog>

<!-- 🔴 D-W64-87 (`docs.js` `repSheet` `months`, `m-months-sheet.png`): «Μήνα-μήνα» — «Από ποιον μήνα έως ποιον.», two months
     of this year and of the two before it (up to this one), the line under them, «Εφαρμογή» / «Πίσω». -->
<ActionDialog
	bind:open={() => reports.sheet === 'months', setOpen}
	title={m.till_reports_months({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => reports.closeSheet()}
	testId="till-reports-months"
>
	<p data-testid="till-reports-months-lead" class="text-body-md text-muted-foreground">
		{m.till_reports_months_lead({}, options)}
	</p>
	<div class="mt-4 grid gap-3">
		{#each ['from', 'to'] as const as field (field)}
			<div class="grid gap-1.5">
				<label for={ids[field]} class="text-body-sm text-muted-foreground">
					{field === 'from' ? m.till_reports_from({}, options) : m.till_reports_to({}, options)}
				</label>
				<select
					id={ids[field]}
					value={reports.draft[field]}
					aria-invalid={field === 'to' && reports.draftFailed ? 'true' : undefined}
					aria-describedby={field === 'to' ? messageId : undefined}
					onchange={(event) => reports.setDraft(field, event.currentTarget.value)}
					data-testid={`till-reports-months-${field}`}
					class={selectClass}
				>
					{#each months as month (month.value)}
						<option value={month.value}>{month.label}</option>
					{/each}
				</select>
			</div>
		{/each}
		<FieldMessage
			id={messageId}
			error={reports.draftFailed ? m.till_reports_months_error({}, options) : undefined}
			helperText={m.till_reports_months_help({}, options)}
			data-testid="till-reports-months-message"
		/>
	</div>
	{@render buttons('till-reports-months')}
</ActionDialog>
