<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { InlineLinkText } from '$shared/ui/primitives/inline-link-text';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import {
		TILL_ACTIVITY_MAX_LENGTH,
		TILL_BUSINESS_NAME_MAX_LENGTH,
		TILL_PHONE_MAX_LENGTH,
		TILL_TAX_NUMBER_LENGTH
	} from '$modules/till/config';
	import {
		readTillVatRegime,
		tillPhoneTyped,
		tillServicesApplyLabel,
		tillTaxNumberProblemText,
		tillTaxNumberTyped,
		type TillBusinessPrefill
	} from '$modules/till/lib/business';
	import type { TillBusiness } from '../hooks';

	let {
		business,
		locale,
		prefill,
		specialty,
		readOnly,
		registryHref = '',
		lookup = true,
		services = true
	}: {
		/** The page's controller (`useTillBusiness`): its values, its problems and what each field does. */
		business: TillBusiness;
		locale: SupportedLocale;
		prefill: TillBusinessPrefill | null;
		specialty: string | null;
		readOnly: boolean;
		/** 🔴 D-W61-4K: the page of «Κωδικοί μητρώου ΑΑΔΕ» that «Προσθήκη κωδικών» opens. */
		registryHref?: string;
		/** 🔴 D-W61-4K: «Συμπλήρωση από το μητρώο της ΑΑΔΕ» under the tax number (`false`: the first set-up, screen 97). */
		lookup?: boolean;
		/** «ΦΠΑ στις υπηρεσίες σας» (`false`: the first set-up, D-W61-A7 — its VAT is the specialty's, U-253). */
		services?: boolean;
	} = $props();

	const options = $derived({ locale });
	const servicesId = useId(undefined, 'till-business-services');
	const regimeId = useId(undefined, 'till-business-regime');
	const values = $derived(business.values);
	const problems = $derived(business.problems);
	const help = $derived(business.servicesHelp(specialty));
	const applyLabel = $derived(
		help?.kind === 'apply' ? tillServicesApplyLabel(help.count, locale) : ''
	);
	// 🔴 D-W61-2K (`till.css` `.k-biz.ro .r-fld input`): a field that reads only says its value muted.
	const fieldClass = 'read-only:text-muted-foreground';
	const headingClass = 'mt-6 mb-3 text-body-lg font-semibold text-foreground';
	const helpClass = 'text-label-lg font-normal text-muted-foreground';

	/** The field keeps only what it holds (a letter typed or pasted leaves nothing behind, `identifier-form`'s way). */
	function keepTyped(keep: (raw: string) => string) {
		return (event: Event & { currentTarget: HTMLInputElement }) => {
			const kept = keep(event.currentTarget.value);
			if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
		};
	}
</script>

<!-- 🔴 Wave 6.1 · screen 99 «Στοιχεία επιχείρησης» (U-250, U-253, U-254; D-W61-2J, D-W61-22, D-W61-4K) — its fields, ONE
     source for the page of «Ρυθμίσεις ταμείου» and 🔴 (D-W61-A7) the first step of the first set-up (screen 97, without
     the registry's lookup and «ΦΠΑ στις υπηρεσίες σας»): ΑΦΜ (nine digits, its check digit as it is typed), the note of a
     changed one, «Επωνυμία», «Δραστηριότητα», «Τηλέφωνο στην απόδειξη», «Ειδικό καθεστώς ΦΠΑ» as rows with their line
     (U-112). 🔴 U-65.6: every value is text, never HTML. -->
<div data-testid="till-business-fields" class="flex flex-col gap-4">
	<TextField
		label={m.profile_personal_afm_title({}, options)}
		size="lg"
		inputmode="numeric"
		autocomplete="off"
		spellcheck={false}
		maxlength={TILL_TAX_NUMBER_LENGTH}
		readonly={readOnly}
		error={problems.taxNumber ? tillTaxNumberProblemText(problems.taxNumber, locale) : undefined}
		inputClass={fieldClass}
		bind:value={() => values.taxNumber, (next: string) => business.typeTaxNumber(next)}
		oninput={keepTyped(tillTaxNumberTyped)}
		data-testid="till-business-tax-number"
	/>
	{#if lookup && business.lookupKind === 'button'}
		<!-- 🔴 D-W61-4K · U-214: the registry fills the form only when pressed, never by itself; lit by a valid number. -->
		<div class="-mt-2 -mb-1.5">
			<TextButton
				label={m.till_business_lookup({}, options)}
				tone="foreground"
				underline
				disabled={!business.canLookup}
				aria-busy={business.looking || undefined}
				onclick={() => void business.lookUp()}
				data-testid="till-business-lookup"
			/>
		</div>
	{:else if lookup && business.lookupKind === 'line'}
		<!-- 🔴 D-W61-4K: no registry codes — the way to them (screen 101's form), and the page works by hand. -->
		<InlineLinkText
			text={m.till_business_lookup_codes({}, options)}
			linkLabel={m.till_business_lookup_add({}, options)}
			href={registryHref}
			data-testid="till-business-lookup-line"
			linkTestId="till-business-lookup-add"
			class="-mt-1"
		/>
	{/if}
	{#if business.lookupDone && !readOnly}
		<NoticeCard
			tone="done"
			title={m.till_business_lookup_done_title({}, options)}
			lines={[m.till_business_lookup_done_body({}, options)]}
			testId="till-business-lookup-done"
		/>
	{:else if business.lookupFailure && !readOnly}
		<p
			role="alert"
			data-testid="till-business-lookup-failure"
			class="-mt-1 text-label-lg font-medium text-danger-text"
		>
			{business.lookupFailure}
		</p>
	{/if}
	{#if business.taxNumberChanging && !readOnly}
		<NoticeCard
			tone="warm"
			title={m.till_business_tax_number_change_title({}, options)}
			lines={[
				m.till_business_tax_number_change_body({ taxNumber: business.saved.taxNumber }, options)
			]}
			testId="till-business-tax-number-change"
		/>
	{/if}
	<TextField
		label={m.till_business_name({}, options)}
		size="lg"
		autocomplete="off"
		maxlength={TILL_BUSINESS_NAME_MAX_LENGTH}
		readonly={readOnly}
		error={problems.businessName ? m.till_business_name_missing({}, options) : undefined}
		inputClass={fieldClass}
		bind:value={() => values.businessName, (next: string) => business.typeBusinessName(next)}
		data-testid="till-business-name"
	/>
	<TextField
		label={m.till_business_activity({}, options)}
		size="lg"
		autocomplete="off"
		maxlength={TILL_ACTIVITY_MAX_LENGTH}
		readonly={readOnly}
		error={problems.activity ? m.till_business_activity_missing({}, options) : undefined}
		inputClass={fieldClass}
		bind:value={() => values.activity, (next: string) => business.typeActivity(next)}
		data-testid="till-business-activity"
	/>
	<TextField
		label={m.till_business_phone({}, options)}
		size="lg"
		type="tel"
		inputmode="tel"
		autocomplete="off"
		maxlength={TILL_PHONE_MAX_LENGTH}
		readonly={readOnly}
		inputClass={fieldClass}
		bind:value={() => values.phone, (next: string) => business.typePhone(next)}
		oninput={keepTyped(tillPhoneTyped)}
		data-testid="till-business-phone"
	/>
	{#if business.firstTime && prefill && !readOnly}
		<p data-testid="till-business-from-profile" class={helpClass}>
			{m.till_business_from_profile({}, options)}
		</p>
	{/if}
</div>

{#if services}
	<h3 id={servicesId} class={headingClass}>{m.till_business_services_vat({}, options)}</h3>
	<RadioRows
		labelledby={servicesId}
		value={values.exempt ? 'exempt' : 'taxed'}
		options={[
			{
				value: 'exempt',
				label: m.till_business_services_exempt({}, options),
				note: m.till_business_services_exempt_note({}, options)
			},
			{
				value: 'taxed',
				label: m.till_business_services_taxed({}, options),
				note: m.till_business_services_taxed_note({}, options)
			}
		]}
		frame="always"
		notePlace="under"
		disabled={readOnly}
		onChange={(next) => business.chooseServices(next === 'exempt')}
		testId="till-business-services"
	/>
	{#if help?.kind === 'apply'}
		<div class="mt-3">
			<CheckRows
				label={applyLabel}
				values={business.apply ? ['apply'] : []}
				options={[
					{
						value: 'apply',
						label: applyLabel,
						detail: m.till_business_services_apply_note({}, options)
					}
				]}
				onToggle={() => business.toggleApply()}
				testId="till-business-apply"
			/>
		</div>
	{:else if help}
		<p data-testid="till-business-services-help" class={['mt-2.5', helpClass]}>{help.text}</p>
	{/if}
{/if}

<h3 id={regimeId} class={headingClass}>{m.till_business_regime({}, options)}</h3>
<RadioRows
	labelledby={regimeId}
	value={values.regime}
	options={[
		{
			value: 'standard',
			label: m.doctor_application_none({}, options),
			note: m.till_business_regime_standard_note({}, options)
		},
		{
			value: 'reduced',
			label: m.till_business_regime_reduced({}, options),
			note: m.till_business_regime_reduced_note({}, options)
		},
		{
			value: 'zero',
			label: m.till_business_regime_zero({}, options),
			note: m.till_business_regime_zero_note({}, options)
		}
	]}
	frame="always"
	notePlace="under"
	disabled={readOnly}
	onChange={(next) => {
		const regime = readTillVatRegime(next);
		if (regime) business.chooseRegime(regime);
	}}
	testId="till-business-regime"
/>
{#if values.regime === 'zero' && !readOnly}
	<NoticeCard
		tone="neutral"
		title={m.till_business_zero_title({}, options)}
		lines={[m.till_business_zero_body({}, options)]}
		testId="till-business-zero"
		class="mt-3"
	/>
{/if}
{#if business.failure}
	<p
		role="alert"
		data-testid="till-business-failure"
		class="mt-3 text-label-lg font-medium text-danger-text"
	>
		{business.failure}
	</p>
{/if}
