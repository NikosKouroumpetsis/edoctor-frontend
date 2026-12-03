<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { PasswordField } from '$shared/ui/molecules/password-field';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { TillRegistryFacts } from '$modules/till/api/registry';
	import { TILL_ACCOUNT_FIELD_MAX_LENGTH } from '$modules/till/config';
	import { tillAccountTyped } from '$modules/till/lib/provider';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import { useTillRegistry } from '../hooks';
	import type { TillProviderLinks } from '../types';
	import Confirm from './confirm.svelte';

	let {
		locale,
		saved,
		readOnly,
		links,
		note,
		afterWrite
	}: {
		locale: SupportedLocale;
		/** The codes as the server tells them (a masked user name), `null` none yet. */
		saved: TillRegistryFacts | null;
		readOnly: boolean;
		links: TillProviderLinks;
		note?: Snippet;
		afterWrite: () => Promise<void>;
	} = $props();

	const options = $derived({ locale });
	const form = useTillRegistry({
		locale: () => locale,
		saved: () => saved,
		readOnly: () => readOnly,
		links: () => links,
		afterWrite: () => afterWrite()
	});
	const values = $derived(form.values);
	const frame = $derived({
		eyebrow: tillSettingsSectionLabel('provider', locale),
		eyebrowBesideList: true,
		title: m.till_provider_registry({}, options),
		subtitle: m.till_registry_lead({}, options),
		backHref: links.provider,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the form — no «‹» there.
		besideList: true,
		backTestId: 'till-registry-back'
	});
	// 🔴 D-W61-2N / 4J: a field that reads only says its value muted; a check on its way locks them the same way.
	const fieldClass = 'read-only:text-muted-foreground placeholder:text-body-sm';

	/** The field keeps only what it holds (a control character typed or pasted leaves nothing behind). */
	function keepTyped(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillAccountTyped(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}
</script>

<!-- 🔴 Wave 6.1 · screen 101 «Κωδικοί μητρώου ΑΑΔΕ» (D-W61-40, 44, 4E, 4F, 4G, 4I, 4J; `till.js` `pvForm` of `gsis`,
     `101-provider/shots/m-gsis.png`, `m-gsisnew.png`, `m-gsisbad.png`, `m-gsisdel.png`, `w-1440-gsis.png`): the 5.3 form —
     «Όνομα χρήστη» and «Κωδικός», EMPTY (the masked name, «Αποθηκευμένο · …» their placeholders), the box «Δεν είναι οι
     κωδικοί Taxisnet», «Με το «Έλεγχος και αποθήκευση» τους δοκιμάζουμε…», «Διαγραφή κωδικών» underlined only while codes
     are stored (U-255), «Άκυρο · Έλεγχος και αποθήκευση». Every value a text node or an input's value (U-65.6). -->
<StepScreen
	{...frame}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={form.pending
		? m.till_provider_checking({}, options)
		: m.till_provider_save({}, options)}
	saveDisabled={!form.ready}
	bar={!readOnly}
	onCancel={() => form.cancel()}
	onSave={() => void form.save()}
	testId="till-registry"
	cancelTestId="till-registry-cancel"
	saveTestId="till-registry-save"
>
	{#if readOnly && note}
		<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
		<div class="mb-6 split:hidden">{@render note()}</div>
	{/if}
	<div
		data-testid="till-registry-fields"
		data-pending={form.pending || undefined}
		class="flex flex-col gap-4"
	>
		<TextField
			label={m.till_registry_account({}, options)}
			size="lg"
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
			data-testid="till-registry-account"
		/>
		<PasswordField
			label={m.till_provider_password({}, options)}
			showLabel={m.auth_register_password_show({}, options)}
			hideLabel={m.auth_register_password_hide({}, options)}
			size="lg"
			autocomplete="new-password"
			spellcheck={false}
			autocapitalize="off"
			maxlength={TILL_ACCOUNT_FIELD_MAX_LENGTH}
			placeholder={saved ? m.till_provider_stored({}, options) : ''}
			placeholderAtRest
			readonly={form.locked}
			invalid={form.refused}
			inputClass={fieldClass}
			bind:value={() => values.password, (next: string) => form.type('password', next)}
			oninput={keepTyped}
			data-testid="till-registry-password"
		/>
		{#if form.failureText}
			<p
				role="alert"
				data-testid="till-registry-failure"
				class="text-label-lg font-medium text-danger-text"
			>
				{form.failureText}
			</p>
		{/if}
	</div>

	<NoticeCard
		tone="neutral"
		title={m.till_registry_not_taxisnet({}, options)}
		lines={[m.till_registry_not_taxisnet_body({}, options)]}
		testId="till-registry-not-taxisnet"
		class="mt-5"
	/>

	{#if !readOnly}
		<p
			data-testid="till-registry-help"
			class="mt-5 text-label-lg font-normal text-muted-foreground"
		>
			{m.till_registry_save_help({}, options)}
		</p>
	{/if}

	{#if saved && !readOnly}
		<!-- 🔴 U-255.1: underlined, in the colour of 87's «Διαγραφή ιατρείου»; U-255.2: the window first. -->
		<div class="mt-5">
			<TextButton
				label={m.till_registry_delete({}, options)}
				tone="accent"
				underline
				textClass="text-body-md underline-offset-3"
				onclick={() => form.ask()}
				data-testid="till-registry-delete"
			/>
		</div>
	{/if}
</StepScreen>

{#if saved && !readOnly}
	<Confirm
		{locale}
		asked={form.asked ? 'delete' : null}
		busy={form.removing}
		onConfirm={() => void form.remove()}
		onClose={() => form.close()}
	/>
{/if}
