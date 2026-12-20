<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { TextareaField } from '$shared/ui/molecules/textarea-field';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import {
		tillExportConfirmLead,
		tillExportEmailLead,
		tillExportNotePlaceholder
	} from '$modules/till/lib/export';
	import type { TillExport } from '../hooks';

	let {
		page,
		locale,
		onSend
	}: {
		page: TillExport;
		locale: SupportedLocale;
		/** «Αποστολή»: the page's own press (it sends, then shows its note on top). */
		onSend: () => Promise<void>;
	} = $props();

	const options = $derived({ locale });
	// 🔴 D-W64-92: the field as typed, spaces around it included (the server's 320); the address kept is 254 after the trim.
	const EMAIL_TYPED_MAX = 320;
	// 🔴 D-W64-93: the server's bound of the note (UTF-16 units, as the browser's `maxlength` counts).
	const NOTE_MAX = 500;
	const emailTitle = $derived(
		page.email
			? m.till_export_email_change_title({}, options)
			: m.till_export_email_title({}, options)
	);
	const setOpen = (next: boolean) => {
		if (!next) page.closeSheet();
	};
	// The question keeps its words while it leaves (the period and the address of the moment it opened).
	const lead = $derived(
		page.email
			? tillExportConfirmLead(
					page.period,
					page.preview ?? { receipts: 0, invoices: 0 },
					page.email,
					locale
				)
			: ''
	);
</script>

{#snippet buttons(testId: string, label: string, busy: boolean, onGo: () => void)}
	<!-- U-321 (134's windows): 28 from the fields — the scale's 24 and 4; the two buttons 12 apart. -->
	<div class="mt-6 flex w-full flex-col gap-3 pt-1">
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			{label}
			loading={busy}
			textClass="text-body-lg"
			class="w-full"
			onclick={onGo}
			data-testid={`${testId}-go`}
		/>
		<Button
			tone="outline"
			hover={false}
			label={m.payments_sale_cancel_back({}, options)}
			textClass="text-body-lg"
			class="w-full"
			onclick={() => page.closeSheet()}
			data-testid={`${testId}-back`}
		/>
	</div>
{/snippet}

<!-- 🔴 D-W64-92 · U-169 (`docs.js` `expSheet` `email`, `138-export/shots/w-1440-email.png`, `m-email.png`): «Email του λογιστή»
     (none yet) or «Αλλαγή λογιστή» — what happens to the next PDFs, «Email του λογιστή» (π.χ. grafeio@logistis.gr), the line
     «Αποθηκεύεται κρυπτογραφημένο και φαίνεται κρυμμένο.» or «Γράψτε ένα σωστό email…» (the form checked here and by the
     server), «Αποθήκευση» — «Αποθήκευση και συνέχεια» when a send waits for it — and «Πίσω». The address typed is never kept
     by the page after it leaves. -->
<ActionDialog
	bind:open={() => page.sheet === 'email', setOpen}
	title={emailTitle}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => page.closeSheet()}
	testId="till-export-email"
>
	<p data-testid="till-export-email-lead" class="text-body-md text-muted-foreground">
		{tillExportEmailLead(page.email, page.auto, locale)}
	</p>
	<div class="mt-4" data-testid="till-export-email-field">
		<TextField
			label={m.till_export_email_title({}, options)}
			type="email"
			inputmode="email"
			autocomplete="off"
			size="lg"
			maxlength={EMAIL_TYPED_MAX}
			placeholder={m.till_export_email_placeholder({}, options)}
			value={page.draft}
			onChangeText={(value) => page.setDraft(value)}
			helperText={m.till_export_email_help({}, options)}
			error={page.draftFailed ? m.till_export_email_error({}, options) : undefined}
			data-testid="till-export-email-input"
		/>
	</div>
	{@render buttons(
		'till-export-email',
		page.then === 'send'
			? m.till_export_email_save_continue({}, options)
			: m.till_export_email_save({}, options),
		page.savingEmail,
		() => void page.saveEmail()
	)}
</ActionDialog>

<!-- 🔴 D-W64-93 (`docs.js` `expSheet`, `w-1440-confirm.png`, `m-confirm.png`): «Αποστολή στον λογιστή;» — «Το PDF «{περίοδος}»
     ({ν} αποδείξεις) πηγαίνει στο {email}.» (ONLY masked, U-169), «Μήνυμα στον λογιστή (προαιρετικό)» (500 at most, plain
     text), «Χωρίς ονόματα ασθενών· το PDF γράφει «Ιδιώτης» στις αποδείξεις.», «Αποστολή» / «Πίσω». Every word a text node
     (U-65.6). -->
<ActionDialog
	bind:open={() => page.sheet === 'confirm', setOpen}
	title={m.till_export_confirm_title({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => page.closeSheet()}
	testId="till-export-confirm"
>
	<p data-testid="till-export-confirm-lead" class="text-body-md text-muted-foreground">{lead}</p>
	<div class="mt-4">
		<TextareaField
			label={m.till_export_note({}, options)}
			placeholder={tillExportNotePlaceholder(page.period, locale)}
			value={page.note}
			counter={m.till_export_note_counter({ count: page.note.length, max: NOTE_MAX }, options)}
			maxLength={NOTE_MAX}
			onInput={(value) => page.setNote(value)}
			testId="till-export-note"
		/>
		<p data-testid="till-export-note-help" class="mt-1 text-label-lg text-muted-foreground">
			{m.till_export_note_help({}, options)}
		</p>
	</div>
	{@render buttons(
		'till-export-confirm',
		m.till_export_confirm_go({}, options),
		page.sending,
		() => void onSend()
	)}
</ActionDialog>
