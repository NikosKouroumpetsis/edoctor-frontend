<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { tillAmountText } from '$modules/till/lib/items';
	import type { TillSaleAppointmentItem } from '../hooks';

	let { item, locale }: { item: TillSaleAppointmentItem; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
	const service = $derived(item.service);
	const amount = $derived(service ? tillAmountText(service.amountInCents, locale) : '');
	const KEEP = 'keep';
	const close = () => item.close();
</script>

{#snippet buttons()}
	<div class="flex w-full flex-col gap-3">
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={m.payments_sale_appointment_item_add({ amount }, options)}
			loading={item.busy}
			onclick={() => void item.confirm()}
			textClass="text-body-lg"
			class="w-full"
			data-testid="till-sale-item-dialog-add"
		/>
		<Button
			tone="outline"
			hover={false}
			label={m.doctor_photos_cancel({}, options)}
			disabled={item.busy}
			textClass="text-body-lg"
			class="w-full"
			onclick={close}
			data-testid="till-sale-item-dialog-cancel"
		/>
	</div>
{/snippet}

<!-- 🔴 D-W62-GA (`sale.js:1511-1520` `apMissSheet`, `117-appt/shots/w-cartnoitemsheet-1440.png`, `m-cartnoitemsheet.png`):
     «Ποιο είδος κόβει την «{υπηρεσία}»» — a sheet below 744, a window from 744 (the till's `ActionDialog`, as 108's): what the
     receipt writes, the doctor's items that are services as radio rows (none chosen), «Διαλέξτε ένα είδος.» after a press
     without one, «Να κόβεται πάντα με αυτό το είδος» (on: 104's tie), «Προσθήκη {ποσό}» and «Άκυρο». With no service item,
     «Δεν το βρίσκετε; · Νέο είδος» (D-W62-79). Words only. -->
<ActionDialog
	bind:open={() => service !== null, (next) => !next && close()}
	title={service ? m.payments_sale_appointment_item_title({ service: service.title }, options) : ''}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={close}
	footer={buttons}
	testId="till-sale-item-dialog"
>
	{#if service}
		<p data-testid="till-sale-item-dialog-body" class="mb-3 text-body-md text-muted-foreground">
			{m.payments_sale_appointment_item_body({ amount }, options)}
		</p>
		{#if item.itemsView === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => item.retry()}
				testId="till-sale-item-dialog-error"
			/>
		{:else if item.itemsView === 'loading'}
			<div aria-busy="true" class="grid gap-3">
				<Skeleton class="h-row w-full rounded-md" />
				<Skeleton class="h-row w-full rounded-md" />
			</div>
		{:else if item.choices.length > 0}
			<RadioRows
				label={m.payments_sale_appointment_pick({}, options)}
				value={item.pick}
				options={item.choices}
				frame="always"
				disabled={item.busy}
				onChange={(next) => item.choose(next)}
				testId="till-sale-item-dialog-rows"
			/>
		{/if}
		{#if item.itemsView === 'ready' && item.choices.length === 0}
			<p
				data-testid="till-sale-item-dialog-new"
				class="flex flex-row flex-wrap items-center gap-x-1 text-body-sm text-muted-foreground"
			>
				{m.payments_sale_add_missing({}, options)}
				<TextButton
					label={m.till_item_new({}, options)}
					tone="foreground"
					textClass="text-body-sm"
					onclick={() => item.openNew()}
					data-testid="till-sale-item-dialog-new-item"
				/>
			</p>
		{/if}
		{#if item.unpicked}
			<p
				role="alert"
				data-testid="till-sale-item-dialog-unpicked"
				class="mt-2 text-label-lg font-medium text-danger-text"
			>
				{m.payments_sale_appointment_item_error({}, options)}
			</p>
		{/if}
		<div class="mt-3">
			<CheckRows
				label={m.payments_sale_appointment_item_keep({}, options)}
				values={item.keep ? [KEEP] : []}
				options={[
					{
						value: KEEP,
						label: m.payments_sale_appointment_item_keep({}, options),
						detail: m.payments_sale_appointment_item_keep_line({}, options)
					}
				]}
				onToggle={() => item.toggleKeep()}
				testId="till-sale-item-dialog-keep"
			/>
		</div>
	{/if}
</ActionDialog>
