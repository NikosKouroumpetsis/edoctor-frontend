<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { PasswordField } from '$shared/ui/molecules/password-field';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { TILL_ACCOUNT_FIELD_MAX_LENGTH } from '$modules/till/config';
	import { tillWorldlineTyped } from '$modules/till/lib/terminals';
	import type { TillWorldline } from '../hooks';

	let {
		locale,
		open,
		form,
		storedLogin,
		readOnly,
		onClose
	}: {
		locale: SupportedLocale;
		open: boolean;
		/** The window's form (`useTillWorldline`): what is typed lives in its runes alone (U-169). */
		form: TillWorldline;
		/** The stored name as the server masked it (`null` none): told under the field, never put in it. */
		storedLogin: string | null;
		/** 🔴 D-W62-01: an ended licence — the field and the switch read only, no «Αποθήκευση». */
		readOnly: boolean;
		onClose: () => void;
	} = $props();

	const options = $derived({ locale });
	const hint = $derived(
		storedLogin
			? m.till_terminals_worldline_login_now({ login: storedLogin }, options)
			: m.till_terminals_worldline_login_hint({}, options)
	);
	// The words under the field: the missing name, else a refused save, else what is stored or what to type.
	const error = $derived(form.missingText ?? form.failureText ?? undefined);

	/** The field keeps only what it holds (a control character typed or pasted leaves nothing behind). */
	function keepTyped(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillWorldlineTyped(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}
</script>

<!-- 🔴 D-W62-28 · U-169 (`sale.js` `tmSheet` `wl`; `121-terminals/shots/m-wlsheet.png`, `m-wlerr.png`, `m-wlok.png`): the
     doctor's ONE Worldline account — the shared `ActionDialog`, «Λογαριασμός Worldline» its title; what it is; «Όνομα χρήστη
     Worldline» EMPTY, hidden as typed (the card's `PasswordField`, its eye to check it; never the browser's own), under it
     «Τώρα: {κρυμμένο}. Γράψτε νέο για να αλλάξει.» or «Όπως το βάζετε στην εφαρμογή της Worldline.», or in the error's look
     «Γράψτε το όνομα χρήστη…»; «Μετατροπή νομίσματος για ξένες κάρτες (DCC)» with its switch; «Αποθήκευση» (strong) over
     «Άκυρο» — the window saves by itself. An ended licence reads only. Every word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => open, (next) => !next && onClose()}
	title={m.till_terminals_worldline({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => onClose()}
	testId="till-terminals-worldline-dialog"
>
	<p class="text-body-md text-muted-foreground">{m.till_terminals_worldline_lead({}, options)}</p>
	<div class="mt-4">
		<PasswordField
			label={m.till_terminals_worldline_login({}, options)}
			showLabel={m.auth_register_password_show({}, options)}
			hideLabel={m.auth_register_password_hide({}, options)}
			size="lg"
			autocomplete="new-password"
			spellcheck={false}
			autocapitalize="off"
			maxlength={TILL_ACCOUNT_FIELD_MAX_LENGTH}
			readonly={form.locked}
			disabled={readOnly}
			invalid={error !== undefined}
			{error}
			helperText={error === undefined ? hint : undefined}
			inputClass="read-only:text-muted-foreground"
			bind:value={() => form.typed, (next: string) => form.type(next)}
			oninput={keepTyped}
			data-testid="till-terminals-worldline-login"
		/>
	</div>
	<div class="mt-5 border-y border-line">
		<SwitchCard
			title={m.till_terminals_worldline_dcc({}, options)}
			line={m.till_terminals_worldline_dcc_line({}, options)}
			checked={form.dcc}
			disabled={form.locked}
			look="row"
			onChange={(next) => form.toggleDcc(next)}
			testId="till-terminals-worldline-dcc"
		/>
	</div>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			{#if !readOnly}
				<Button
					tone="contrast"
					bordered={false}
					hover={false}
					label={m.doctor_photos_save({}, options)}
					loading={form.pending}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => void form.save()}
					data-testid="till-terminals-worldline-save"
				/>
			{/if}
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_photos_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => onClose()}
				data-testid="till-terminals-worldline-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
