<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { TILL_RECEIPT_MESSAGE_PALETTE as PAPER } from '$modules/till/config';

	let { locale, text, unitsLine }: { locale: SupportedLocale; text: string; unitsLine: string } =
		$props();

	const options = $derived({ locale });
</script>

<!-- 🔴 D-W63-56 (`print.js` `smsPreview`, `print.css` `.y-phone`, `.y-psend`, `.y-bub`; `128-send/shots/w-1440-sms.png`): the SMS
     eDoctor sends, as it lands on a phone — the sender's name over a bubble with the server's own text (its line breaks
     kept, a text node: U-65.6), the phone white in both themes; under it how many units it costs. -->
<div class="grid justify-items-center gap-3">
	<div
		role="img"
		aria-label={m.till_delivery_sms_label({}, options)}
		data-testid="till-delivery-sms-phone"
		class="grid w-receipt-sms gap-1.5 rounded-lg px-3 py-3.5 shadow-raised"
		style:background-color={PAPER.paper}
		style:color={PAPER.ink}
	>
		<span class="justify-self-center text-label-md font-semibold" style:color={PAPER.muted}
			>{m.brand_name({}, options)}</span
		>
		<p
			data-testid="till-delivery-sms-text"
			class="max-w-5/6 justify-self-start rounded-bubble rounded-bl-bubble-tail px-3 py-2 text-label-lg wrap-anywhere whitespace-pre-line"
			style:background-color={PAPER.bubble}
		>
			{text}
		</p>
	</div>
	{#if unitsLine}
		<p data-testid="till-delivery-sms-units" class="text-body-sm text-muted-foreground">
			{unitsLine}
		</p>
	{/if}
</div>
