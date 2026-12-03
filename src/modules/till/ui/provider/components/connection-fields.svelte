<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { PasswordField } from '$shared/ui/molecules/password-field';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { TextField } from '$shared/ui/molecules/text-field';
	import type { TillProviderFacts } from '$modules/till/api/provider';
	import { TILL_ACCOUNT_FIELD_MAX_LENGTH } from '$modules/till/config';
	import { tillAccountTyped } from '$modules/till/lib/provider';
	import type { TillConnection } from '../hooks';

	let {
		form,
		saved,
		locale
	}: {
		/** The form's controller (`useTillConnection`): what is typed lives in its runes alone (D-W61-4F). */
		form: TillConnection;
		/** The account as the server tells it (masked names, `has…`), `null` none yet. */
		saved: TillProviderFacts | null;
		locale: SupportedLocale;
	} = $props();

	const options = $derived({ locale });
	const values = $derived(form.values);
	// 🔴 D-W61-4F: what is stored is said by the placeholder, never put in the field.
	const storedWords = $derived(m.till_provider_stored({}, options));
	// 🔴 D-W61-2N / 4J: a field that reads only says its value muted; a check on its way locks them the same way.
	const fieldClass = 'read-only:text-muted-foreground placeholder:text-body-sm';
	const reveal = $derived({
		showLabel: m.auth_register_password_show({}, options),
		hideLabel: m.auth_register_password_hide({}, options)
	});

	/** The field keeps only what it holds (a control character typed or pasted leaves nothing behind). */
	function keepTyped(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillAccountTyped(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}
</script>

<!-- 🔴 Wave 6.1 · screen 101 «Στοιχεία σύνδεσης» (D-W61-40, 4F, 4G) — its fields, ONE source for the form of «Σύνδεση με τον
     πάροχο» and 🔴 (D-W61-A9) the first set-up's third step (screen 97): «Email σύνδεσης», «Κωδικός», «Κλειδί συνδρομής» —
     EMPTY, what is stored their placeholder (D-W61-40: the server's masked email); the passwords hidden, never the
     browser's own (`new-password`), the names never corrected; «Έχω και χρήστη API» with its two fields and «Χρειάζονται
     και τα δύο…». Every value a text node or an input's value, never HTML (U-65.6). No colour under the pointer (U-100). -->
<div
	data-testid="till-connection-fields"
	data-pending={form.pending || undefined}
	class="flex flex-col gap-4"
>
	<TextField
		label={m.till_provider_email({}, options)}
		size="lg"
		inputmode="email"
		autocomplete="off"
		spellcheck={false}
		autocapitalize="off"
		maxlength={TILL_ACCOUNT_FIELD_MAX_LENGTH}
		placeholder={saved?.account ?? ''}
		placeholderAtRest
		readonly={form.locked}
		invalid={form.refused}
		inputClass={fieldClass}
		bind:value={() => values.account, (next: string) => form.type('account', next)}
		oninput={keepTyped}
		data-testid="till-connection-email"
	/>
	<PasswordField
		label={m.till_provider_password({}, options)}
		{...reveal}
		size="lg"
		autocomplete="new-password"
		spellcheck={false}
		autocapitalize="off"
		maxlength={TILL_ACCOUNT_FIELD_MAX_LENGTH}
		placeholder={saved ? storedWords : ''}
		placeholderAtRest
		readonly={form.locked}
		invalid={form.refused}
		inputClass={fieldClass}
		bind:value={() => values.password, (next: string) => form.type('password', next)}
		oninput={keepTyped}
		data-testid="till-connection-password"
	/>
	<PasswordField
		label={m.till_provider_key({}, options)}
		{...reveal}
		size="lg"
		autocomplete="new-password"
		spellcheck={false}
		autocapitalize="off"
		maxlength={TILL_ACCOUNT_FIELD_MAX_LENGTH}
		placeholder={saved ? storedWords : ''}
		placeholderAtRest
		readonly={form.locked}
		invalid={form.refused}
		inputClass={fieldClass}
		bind:value={() => values.key, (next: string) => form.type('key', next)}
		oninput={keepTyped}
		data-testid="till-connection-key"
	/>
	{#if form.failureText}
		<p
			role="alert"
			data-testid="till-connection-failure"
			class="text-label-lg font-medium text-danger-text"
		>
			{form.failureText}
		</p>
	{/if}
</div>

<!-- 🔴 D-W61-4F (`till.css` `.k-psw`): a line over and under the switch, its title and what it means. -->
<div class="mt-5 border-t border-line">
	<SwitchCard
		title={m.till_provider_api({}, options)}
		line={m.till_provider_api_line({}, options)}
		checked={values.api}
		disabled={form.locked}
		look="row"
		onChange={() => form.toggleApi()}
		testId="till-connection-api"
	/>
</div>
{#if values.api}
	<div data-testid="till-connection-api-fields" class="mt-4 flex flex-col gap-4">
		<TextField
			label={m.till_provider_api_account({}, options)}
			size="lg"
			autocomplete="off"
			spellcheck={false}
			autocapitalize="off"
			maxlength={TILL_ACCOUNT_FIELD_MAX_LENGTH}
			placeholder={saved?.apiAccount ?? ''}
			placeholderAtRest
			readonly={form.locked}
			invalid={form.refused || form.apiPair}
			inputClass={fieldClass}
			bind:value={() => values.apiAccount, (next: string) => form.type('apiAccount', next)}
			oninput={keepTyped}
			data-testid="till-connection-api-account"
		/>
		<PasswordField
			label={m.till_provider_api_code({}, options)}
			{...reveal}
			size="lg"
			autocomplete="new-password"
			spellcheck={false}
			autocapitalize="off"
			maxlength={TILL_ACCOUNT_FIELD_MAX_LENGTH}
			placeholder={saved?.apiAccount || saved?.hasApiCode ? storedWords : ''}
			placeholderAtRest
			readonly={form.locked}
			invalid={form.refused || form.apiPair}
			inputClass={fieldClass}
			bind:value={() => values.apiCode, (next: string) => form.type('apiCode', next)}
			oninput={keepTyped}
			data-testid="till-connection-api-code"
		/>
		<p
			role={form.apiPair ? 'alert' : undefined}
			data-testid="till-connection-api-both"
			data-error={form.apiPair || undefined}
			class={[
				'text-label-lg',
				form.apiPair ? 'font-medium text-danger-text' : 'font-normal text-muted-foreground'
			]}
		>
			{m.till_provider_api_both({}, options)}
		</p>
	</div>
{/if}
