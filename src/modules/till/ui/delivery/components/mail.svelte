<script lang="ts">
	import PaperclipIcon from '~icons/lucide/paperclip';
	import { m } from '$paraglide/messages.js';
	import { platform } from '$shared/design/tokens';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { TillDeliveryMail } from '$modules/till/api/delivery-settings';
	import { TILL_RECEIPT_MESSAGE_PALETTE as PAPER } from '$modules/till/config';
	import { tillDeliveryOfficeLine, tillDeliverySigningLine } from '$modules/till/lib/delivery';

	let { locale, mail }: { locale: SupportedLocale; mail: TillDeliveryMail } = $props();

	const options = $derived({ locale });
	// 🔴 D-W63-56: the email drawn at a mail's width, its words on the shared scale, shown at the prototype's 300.
	const MAIL_ZOOM = platform.spacing['receipt-mail-preview'] / platform.spacing['receipt-mail'];
	const signing = $derived(tillDeliverySigningLine(mail.signing, locale));
	const officeLine = $derived(tillDeliveryOfficeLine(mail.address, mail.phone));
	const rows = $derived([
		{
			key: 'receipt',
			label: m.till_delivery_mail_receipt({}, options),
			value: mail.documentNumber
		},
		{ key: 'due', label: m.till_delivery_mail_due({}, options), value: mail.amount },
		{ key: 'method', label: m.till_delivery_mail_method({}, options), value: mail.paymentMethod }
	]);
</script>

<!-- 🔴 D-W63-53 · D-W63-56 · D-W62-E9 (`print.js` `mailPreview`, `print.css` `.y-mail`, `.y-mhead`, `.y-mbody`, `.y-mtab`,
     `.y-mbtn`, `.y-matt`, `.y-msig`, `.y-mmsg`, `.y-mfoot`; `128-send/shots/w-1440.png`, `w-1440-dark.png`): the receipt's
     email as the patient's mail shows it, drawn by the page from the server's DATA (never its HTML, never a frame) — the
     head «Από» / «Θέμα», the office's logo (its `data:` image, the mapper's), «Η απόδειξή σας» and the issuer's line, the
     three rows, «Δείτε το παραστατικό» only with a link (a picture of a button: nothing opens from a preview), the PDF it
     carries, the transmission's small line, the office's message and its address and phone. The email's own colours in
     both themes: it stays white in the dark (U-304). Every word a text node (U-65.6). -->
<div
	role="img"
	aria-label={m.till_delivery_mail_label({}, options)}
	data-testid="till-delivery-mail"
	class="w-receipt-mail-preview overflow-hidden rounded-md shadow-raised"
	style:background-color={PAPER.paper}
	style:color={PAPER.ink}
>
	<div data-slot="till-delivery-mail-sheet" class="w-receipt-mail" style:zoom={MAIL_ZOOM}>
		<div
			data-testid="till-delivery-mail-head"
			class="grid gap-0.5 border-b px-4 py-3 text-body-sm"
			style:background-color={PAPER.head}
			style:border-color={PAPER.line}
			style:color={PAPER.muted}
		>
			<p class="break-words">
				<b class="font-semibold" style:color={PAPER.ink}>{m.till_delivery_mail_from({}, options)}</b
				>
				{mail.fromName}
			</p>
			<p class="break-words">
				<b class="font-semibold" style:color={PAPER.ink}
					>{m.till_delivery_mail_subject({}, options)}</b
				>
				{mail.subject}
			</p>
		</div>
		<div data-testid="till-delivery-mail-body" class="grid gap-2 px-5 pt-5 pb-4.5 text-body-sm">
			{#if mail.logo}
				<img
					data-testid="till-delivery-mail-logo"
					src={mail.logo.dataUri}
					alt=""
					width={mail.logo.width}
					height={mail.logo.height}
					class="h-auto max-h-receipt-logo w-auto max-w-1/2 object-contain"
				/>
			{/if}
			<p class="mt-1 text-title-lg font-semibold">{m.till_delivery_mail_title({}, options)}</p>
			{#if mail.issuerLine}
				<p data-testid="till-delivery-mail-issuer" class="break-words" style:color={PAPER.muted}>
					{mail.issuerLine}
				</p>
			{/if}
			<dl
				data-testid="till-delivery-mail-rows"
				class="my-1 grid gap-1 border-y py-2.5"
				style:border-color={PAPER.line}
			>
				{#each rows as row (row.key)}
					<div class="flex flex-row justify-between gap-4">
						<dt style:color={PAPER.muted}>{row.label}</dt>
						<dd class="text-end font-semibold break-words">{row.value}</dd>
					</div>
				{/each}
			</dl>
			{#if mail.button}
				<span
					data-testid="till-delivery-mail-button"
					class="justify-self-start rounded-sm px-4 py-2 font-semibold"
					style:background-color={PAPER.ink}
					style:color={PAPER.paper}>{m.till_delivery_mail_button({}, options)}</span
				>
			{/if}
			<span
				data-testid="till-delivery-mail-attachment"
				class="inline-flex flex-row items-center gap-2 justify-self-start rounded-sm border px-3 py-1.5 text-label-lg break-all"
				style:border-color={PAPER.line}
			>
				<PaperclipIcon class="icon-sm shrink-0" aria-hidden="true" />{mail.attachmentName}
			</span>
			{#if signing}
				<p
					data-testid="till-delivery-mail-signing"
					class="text-label-md break-all"
					style:color={PAPER.faint}
				>
					{signing}
				</p>
			{/if}
			{#if mail.message}
				<p
					data-testid="till-delivery-mail-message"
					class="font-semibold break-words whitespace-pre-line"
				>
					{mail.message}
				</p>
			{/if}
			{#if officeLine}
				<p
					data-testid="till-delivery-mail-office"
					class="border-t pt-2.5 text-label-md break-words"
					style:border-color={PAPER.line}
					style:color={PAPER.faint}
				>
					{officeLine}
				</p>
			{/if}
		</div>
	</div>
</div>
