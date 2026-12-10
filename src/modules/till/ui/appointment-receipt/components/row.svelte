<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { AppointmentReceipt } from '$shared/lib/appointment-receipt';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { ButtonStack } from '$shared/ui/molecules/button-stack';
	import { tillAppointmentReceiptRow } from '$modules/till/lib/appointment-receipt';

	let {
		receipt,
		locale,
		readOnly,
		busy,
		cartHref,
		onCut
	}: {
		receipt: AppointmentReceipt;
		locale: SupportedLocale;
		/** 🔴 D-W62-01: an ended licence reads what exists — no «Συνέχεια απόδειξης». */
		readOnly: boolean;
		busy: boolean;
		cartHref: (cartId: string) => string;
		onCut: () => void;
	} = $props();

	const row = $derived(tillAppointmentReceiptRow(receipt, locale));
</script>

<!-- 🔴 D-W62-G7 (`sale.js:1433-1439` `apRowBtn`, `117-appt/shots/m-today.png`, `m-todayissued.png`): on a card of
     «Ολοκληρώθηκαν σήμερα», in the place of its answers — «Απόδειξη» (outlined, the 66's own button), «Συνέχεια απόδειξης»
     of an open one (its 107), the issued one's number and amount as a quiet line (no press). Words only. -->
<div data-testid="till-appointment-receipt-row" data-state={row.kind}>
	{#if receipt.state === 'issued'}
		<p class="text-label-lg font-normal text-muted-foreground">{row.words}</p>
	{:else if receipt.state === 'open' && readOnly}
		<!-- 🔴 D-W62-01: an ended licence continues no receipt — what stands, said quietly. -->
		<p class="text-label-lg font-normal text-muted-foreground">
			{m.payments_appointment_receipt_open_title({}, { locale })}
		</p>
	{:else if receipt.state === 'open'}
		<ButtonStack
			actions={[
				{
					id: 'resume',
					label: row.words,
					href: cartHref(receipt.cartId),
					testId: 'till-appointment-receipt-resume'
				}
			]}
		/>
	{:else}
		<ButtonStack
			actions={[
				{
					id: 'cut',
					label: row.words,
					loading: busy,
					disabled: busy,
					onPress: onCut,
					testId: 'till-appointment-receipt-cut'
				}
			]}
		/>
	{/if}
</div>
