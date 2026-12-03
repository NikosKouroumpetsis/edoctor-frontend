<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { TillProviderFacts } from '$modules/till/api/provider';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import { useTillConnection } from '../hooks';
	import TillConnectionFields from './connection-fields.svelte';
	import type { TillProviderLinks } from '../types';

	let {
		locale,
		saved,
		readOnly,
		links,
		note,
		afterWrite
	}: {
		locale: SupportedLocale;
		/** The account as the server tells it (masked names, `has…`), `null` none yet. */
		saved: TillProviderFacts | null;
		readOnly: boolean;
		links: TillProviderLinks;
		note?: Snippet;
		afterWrite: () => Promise<void>;
	} = $props();

	const options = $derived({ locale });
	const form = useTillConnection({
		locale: () => locale,
		saved: () => saved,
		readOnly: () => readOnly,
		links: () => links,
		afterWrite: () => afterWrite()
	});
	// «Αν δεν τα δεχτεί, μένουν τα προηγούμενα.» only when details are stored (`till.js` `pvForm`).
	const helpWords = $derived(
		[
			m.till_provider_save_help({}, options),
			form.stored ? m.till_provider_save_help_kept({}, options) : null
		]
			.filter(Boolean)
			.join(' ')
	);
	const frame = $derived({
		eyebrow: tillSettingsSectionLabel('provider', locale),
		eyebrowBesideList: true,
		title: m.till_provider_connection({}, options),
		subtitle: m.till_provider_connection_lead({}, options),
		backHref: links.provider,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the form — no «‹» there.
		besideList: true,
		backTestId: 'till-connection-back'
	});
</script>

<!-- 🔴 Wave 6.1 · screen 101 «Στοιχεία σύνδεσης» (D-W61-40, 4E, 4F, 4G, 4J; `till.js` `pvForm`, `101-provider/shots/m-form.png`,
     `m-formnew.png`, `m-api.png`, `m-checking.png`, `m-bad.png`, `m-unavail.png`, `w-1440-form.png`): the 5.3 form — below 950
     a page of its own over the tabs with «‹» (below 744), from 950 the right column with «Σύνδεση με τον πάροχο» over the
     title, no «‹» (U-217). «Email σύνδεσης», «Κωδικός», «Κλειδί συνδρομής» — EMPTY, what is stored their placeholder
     (D-W61-40: the server's masked email; «Αποθηκευμένο · γράψτε μόνο για να αλλάξει»); the passwords hidden, never the
     browser's own (`new-password`), the names never corrected (`autocomplete`, `spellcheck`, `autocapitalize` off).
     «Έχω και χρήστη API» with its two fields and «Χρειάζονται και τα δύο…». «Άκυρο · Έλεγχος και αποθήκευση». Every value a
     text node or an input's value, never HTML (U-65.6). No colour under the pointer (U-100). -->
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
	testId="till-connection"
	cancelTestId="till-connection-cancel"
	saveTestId="till-connection-save"
>
	{#if readOnly && note}
		<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
		<div class="mb-6 split:hidden">{@render note()}</div>
	{/if}
	<!-- 🔴 D-W61-A9: the fields are one source with the first set-up's third step (screen 97). -->
	<TillConnectionFields {form} {saved} {locale} />

	{#if !readOnly}
		<p
			data-testid="till-connection-help"
			class="mt-5 text-label-lg font-normal text-muted-foreground"
		>
			{helpWords}
		</p>
	{/if}
</StepScreen>
