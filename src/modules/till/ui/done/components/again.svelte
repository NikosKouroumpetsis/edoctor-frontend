<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import {
		TILL_SALE_PAY_EMAIL_MAX_LENGTH,
		TILL_SALE_PAY_MOBILE_MAX_LENGTH
	} from '$modules/till/config';
	import type { TillSaleDoneAgainView } from '$modules/till/lib/sale-done';
	import { TillSaleChoiceRows } from '$modules/till/ui/sale';
	import type { TillSaleDoneView } from '../types';

	let {
		locale,
		open,
		state,
		again,
		phone = '',
		email = '',
		busy = false,
		onChoose,
		onTypePhone,
		onTypeEmail,
		onSend,
		onClose,
		onRetry
	}: {
		locale: SupportedLocale;
		open: boolean;
		/** What may be sent: its read on its way, one without an answer, the window's rows. */
		state: TillSaleDoneView;
		again: TillSaleDoneAgainView | null;
		/** The mobile and the email typed now (the page's memory alone). */
		phone?: string;
		email?: string;
		/** A send on its way: «Αποστολή» busy, presses refused. */
		busy?: boolean;
		onChoose?: (way: string) => void;
		onTypePhone?: (raw: string) => void;
		onTypeEmail?: (raw: string) => void;
		onSend?: () => void;
		onClose?: () => void;
		onRetry?: () => void;
	} = $props();

	const options = $derived({ locale });
	const title = $derived(m.payments_sale_done_again({}, options));
</script>

<!-- 🔴 D-W62-E8 (`sale.js` `doneSheet`, `115-done/shots/w-again-1440.png`): «Στείλτε ξανά» — the shared `ActionDialog` (a sheet
     below 744, a window from it), NO address of its own: «Εκτύπωση», «SMS», «Email» one under the other (a row off with its
     reason), the field of a recipient typed now with its error, «Διαλέξτε πώς.» for a press with no way, «Αποστολή» (strong)
     over «Πίσω». Every word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => open, (next) => !next && onClose?.()}
	{title}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => onClose?.()}
	testId="till-sale-done-again-dialog"
>
	{#if state === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => onRetry?.()}
			testId="till-sale-done-again-error"
		/>
	{:else if state === 'loading' || !again}
		<div data-testid="till-sale-done-again-loading" aria-busy="true" class="grid gap-3">
			<Skeleton class="h-control-md w-full rounded-md" />
			<Skeleton class="h-placeholder-xl w-full rounded-md" />
		</div>
	{:else}
		<TillSaleChoiceRows
			label={m.payments_sale_done_sheet_how({}, options)}
			rows={again.rows}
			onChoose={(way) => onChoose?.(way)}
			testId="till-sale-done-again-ways"
			rowTestIdPrefix="till-sale-done-again-way"
		/>
		{#if again.field?.kind === 'sms'}
			<div class="mt-3">
				<TextField
					label={m.payments_sale_pay_delivery_mobile({}, options)}
					size="lg"
					inputmode="tel"
					autocomplete="off"
					maxlength={TILL_SALE_PAY_MOBILE_MAX_LENGTH}
					error={again.field.error ?? undefined}
					bind:value={() => phone, (next: string) => onTypePhone?.(next)}
					data-testid="till-sale-done-again-mobile"
				/>
			</div>
		{:else if again.field?.kind === 'email'}
			<div class="mt-3">
				<TextField
					label={m.payments_delivery_method_email({}, options)}
					size="lg"
					inputmode="email"
					autocomplete="off"
					maxlength={TILL_SALE_PAY_EMAIL_MAX_LENGTH}
					error={again.field.error ?? undefined}
					bind:value={() => email, (next: string) => onTypeEmail?.(next)}
					data-testid="till-sale-done-again-email"
				/>
			</div>
		{/if}
		{#if again.choose}
			<p
				data-testid="till-sale-done-again-choose"
				role="alert"
				class="mt-2 text-body-sm text-danger-text"
			>
				{again.choose}
			</p>
		{/if}
	{/if}
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={again?.action ?? m.payments_sale_done_sheet_send({}, options)}
				loading={busy}
				disabled={!again}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => onSend?.()}
				data-testid="till-sale-done-again-send"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.payments_sale_cancel_back({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => onClose?.()}
				data-testid="till-sale-done-again-back"
			/>
		</div>
	{/snippet}
</ActionDialog>
