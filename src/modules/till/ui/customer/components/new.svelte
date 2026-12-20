<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ChoiceDialog } from '$shared/ui/templates/choice-picker';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { TillRegistryField } from '$modules/till/api/traders';
	import {
		TILL_CUSTOMER_EU_TAX_NUMBER_MAX_LENGTH,
		TILL_TAX_NUMBER_LENGTH
	} from '$modules/till/config';
	import {
		TILL_CUSTOMER_FIELD_MAX,
		tillCustomerHolderText,
		tillCustomerTaxMasked,
		tillCustomerTaxNumberTyped,
		tillCustomerTaxProblemText,
		tillCustomerTyped,
		tillRegistryAnsweredAt,
		tillRegistryDetailRows
	} from '$modules/till/lib/customer';
	import { TILL_EU_COUNTRIES, tillCountryName } from '$modules/till/lib/customers';
	import { useTillNewCustomer } from '../hooks';
	import type { TillCustomerLinks, TillNewCustomerEnd } from '../types';
	import RegistryCard from './registry-card.svelte';

	let {
		locale,
		readOnly,
		links,
		prefill,
		end = null
	}: {
		locale: SupportedLocale;
		readOnly: boolean;
		links: TillCustomerLinks;
		prefill: string;
		end?: TillNewCustomerEnd | null;
	} = $props();

	const options = $derived({ locale });
	const flow = useTillNewCustomer({
		locale: () => locale,
		readOnly: () => readOnly,
		links: () => links,
		prefill: () => prefill,
		end: () => end
	});
	const saveLabel = $derived(
		end ? m.payments_sale_customer_use({}, options) : m.till_setup_customer_new_save({}, options)
	);
	const greece = $derived(flow.country === 'GR');
	const found = $derived(flow.found);
	const holder = $derived(flow.holder);
	const title = $derived(
		flow.step === 'manual'
			? m.till_setup_customer_new_manual({}, options)
			: m.till_setup_customer_new_title({}, options)
	);
	// «Χώρα»: Greece first, then the other 26 of the EU by their names in the page's language.
	const countries = $derived(
		[...TILL_EU_COUNTRIES]
			.sort((a, b) =>
				a === 'GR'
					? -1
					: b === 'GR'
						? 1
						: tillCountryName(a, locale).localeCompare(tillCountryName(b, locale), locale)
			)
			.map((code) => ({ value: code, label: tillCountryName(code, locale) }))
	);
	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		flow.cancel();
	}
	const frame = $derived({
		title,
		eyebrow: end?.eyebrow ?? undefined,
		backHref: end ? end.backHref : links.list,
		onBack: back,
		backLabel: end ? m.payments_sale_add_back({}, options) : m.doctor_appointment_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: end ? ('page' as const) : ('centred' as const),
		besideList: !end,
		backNarrow: end !== null,
		onCancel: () => flow.cancel(),
		backTestId: 'till-customer-new-back',
		cancelTestId: 'till-customer-new-cancel',
		saveTestId: 'till-customer-new-save'
	});
	/** The field keeps only what it holds (99's way). */
	function keepTyped(keep: (raw: string) => string) {
		return (event: Event & { currentTarget: HTMLInputElement }) => {
			const kept = keep(event.currentTarget.value);
			if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
		};
	}
	/** 🔴 D-W62-5C (`sale.js` `cuNew` `manual`): the details an invoice prints, typed by hand (Greece only). */
	const MANUAL: { field: TillRegistryField; label: () => string; numeric?: boolean }[] = [
		{ field: 'name', label: () => m.till_setup_customer_data_name({}, options) },
		{ field: 'address', label: () => m.till_setup_customer_data_address({}, options) },
		{
			field: 'postalCode',
			label: () => m.till_setup_customer_data_postal_code({}, options),
			numeric: true
		},
		{ field: 'city', label: () => m.till_setup_customer_data_city({}, options) },
		{
			field: 'taxOffice',
			label: () => m.till_setup_customer_fields_tax_office_optional({}, options)
		},
		{ field: 'activity', label: () => m.till_setup_customer_fields_job_title_optional({}, options) }
	];
</script>

{#snippet keepRow()}
	{#if end && !end.keeps}
		<div class="mt-4">
			<CheckRows
				label={m.payments_sale_customer_keep({}, options)}
				values={flow.keep ? ['keep'] : []}
				options={[
					{
						value: 'keep',
						label: m.payments_sale_customer_keep({}, options),
						detail: m.payments_sale_customer_keep_hint({}, options)
					}
				]}
				onToggle={() => flow.toggleKeep()}
				testId="till-customer-new-keep"
			/>
		</div>
	{/if}
{/snippet}

{#snippet holderAction(label: string, onclick: () => void, testId: string)}
	<Button
		tone="outline"
		hover={false}
		{label}
		loading={flow.saving}
		{onclick}
		textClass="text-body-sm"
		class="mt-3"
		data-testid={testId}
	/>
{/snippet}

<!-- 🔴 Wave 6.2 · screen 119 «Νέος πελάτης» (D-W62-54, D-W62-5C; 111's flow; `sale.js` `cuNew`; `119-customer/shots/m-new.png`,
     `m-newerr.png`, `m-newfound.png`, `m-newexists.png`, `m-newarch.png`, `m-newdown.png`, `m-newmanual.png`, `m-newmanerr.png`,
     `w-new-1440.png`, `w-newfound-1440.png`, `w-newmanual-1440.png`): the shared step screen (from 1128 beside the list; «‹»
     only below 950, U-243.1). «Χώρα» with «Αλλαγή», the tax number, «Αναζήτηση στο μητρώο»; what the registry found with
     «Αποθήκευση πελάτη»; the doctor's own holder of the number with «Άνοιγμα πελάτη» / «Επαναφορά»; the registry out with
     «Στοιχεία με το χέρι». The number lives in the page's memory only (never the address). Every word a text node. -->
{#if flow.step === 'found' && found}
	<StepScreen
		{...frame}
		subtitle={`${
			found.provider === 'vies'
				? m.till_setup_customer_registry_found_vies({}, options)
				: m.till_setup_customer_registry_found_gsis({}, options)
		}. ${end ? m.payments_sale_customer_found_lead({}, options) : m.till_setup_customer_new_found({}, options)}`}
		cancelLabel={m.booking_change_cancel({}, options)}
		{saveLabel}
		saveLoading={flow.saving}
		saveDisabled={readOnly}
		onSave={() => void flow.saveFound()}
		testId="till-customer-new"
	>
		<RegistryCard
			name={found.details.name}
			rows={[
				{
					id: 'tax',
					label: greece
						? m.till_setup_customer_data_tax_number({}, options)
						: m.till_setup_customer_data_tax_number_eu({}, options),
					value: tillCustomerTaxMasked(flow.taxNumber.slice(-4))
				},
				...tillRegistryDetailRows(found.details, flow.country, locale)
			]}
			foot={tillRegistryAnsweredAt(found.provider, found.checkedAt, locale)}
			testId="till-customer-new-found"
		/>
		{@render keepRow()}
	</StepScreen>
{:else if flow.step === 'manual'}
	<StepScreen
		{...frame}
		subtitle={end
			? m.payments_sale_customer_manual_lead({}, options)
			: m.till_setup_customer_new_manual_lead({}, options)}
		cancelLabel={m.booking_change_cancel({}, options)}
		{saveLabel}
		saveLoading={flow.saving}
		saveDisabled={readOnly}
		onSave={() => void flow.saveManual()}
		testId="till-customer-new"
	>
		<form
			data-testid="till-customer-new-manual"
			class="flex flex-col gap-3.5"
			novalidate
			onsubmit={(event) => {
				event.preventDefault();
				void flow.saveManual();
			}}
		>
			<div class="rounded-md border border-line-2 px-4 py-3">
				<p class="text-label-lg font-semibold text-muted-foreground">
					{m.till_setup_customer_data_tax_number({}, options)}
				</p>
				<!-- 🔴 U-169: the number the doctor typed, its last four only. -->
				<p data-testid="till-customer-new-tax" class="mt-0.5 text-body-md text-foreground">
					{tillCustomerTaxMasked(flow.taxNumber.slice(-4))}
				</p>
			</div>
			{#each MANUAL as entry (entry.field)}
				<TextField
					label={entry.label()}
					size="lg"
					autocomplete="off"
					inputmode={entry.numeric ? 'numeric' : undefined}
					maxlength={TILL_CUSTOMER_FIELD_MAX[entry.field]}
					error={flow.manualProblems[entry.field]}
					value={flow.manual[entry.field]}
					onChangeText={(next) => flow.typeManual(entry.field, next)}
					oninput={keepTyped((raw) => tillCustomerTyped(raw, TILL_CUSTOMER_FIELD_MAX[entry.field]))}
					data-testid={`till-customer-new-${entry.field}`}
				/>
			{/each}
		</form>
		{@render keepRow()}
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		subtitle={greece
			? m.till_setup_customer_new_lead({}, options)
			: m.till_setup_customer_new_lead_vies({}, options)}
		cancelLabel={null}
		saveLabel={m.till_setup_customer_new_search({}, options)}
		saveLoading={flow.looking}
		saveDisabled={readOnly || flow.step !== 'tax'}
		onSave={() => void flow.lookUp()}
		testId="till-customer-new"
	>
		<form
			data-testid="till-customer-new-tax-form"
			class="flex flex-col gap-3.5"
			novalidate
			onsubmit={(event) => {
				event.preventDefault();
				void flow.lookUp();
			}}
		>
			<!-- «Χώρα» (`cuNew` `row('Χώρα', …)`): Greece, or another state of the EU (VIES) through «Αλλαγή». -->
			<div
				data-testid="till-customer-new-country"
				class="flex flex-row items-start justify-between gap-3 rounded-md border border-line-2 px-4 py-3"
			>
				<div class="flex min-w-0 flex-col">
					<p class="text-label-lg font-semibold text-foreground">
						{m.till_setup_customer_data_country({}, options)}
					</p>
					<p data-slot="country-name" class="mt-0.5 text-body-md text-foreground">
						{tillCountryName(flow.country, locale)}
					</p>
					<p class="mt-1 text-label-lg font-normal text-muted-foreground">
						{m.till_setup_customer_new_country_hint({}, options)}
					</p>
				</div>
				<TextButton
					label={m.booking_summary_change({}, options)}
					tone="foreground"
					underline
					disabled={readOnly || flow.step !== 'tax'}
					onclick={() => flow.pickCountry(true)}
					textClass="text-body-sm font-semibold underline-offset-3"
					data-testid="till-customer-new-country-change"
				/>
			</div>
			<TextField
				label={greece
					? m.till_setup_customer_data_tax_number({}, options)
					: m.till_setup_customer_data_tax_number_eu({}, options)}
				size="lg"
				inputmode={greece ? 'numeric' : 'text'}
				autocomplete="off"
				autocapitalize={greece ? 'off' : 'characters'}
				spellcheck={false}
				maxlength={greece ? TILL_TAX_NUMBER_LENGTH : TILL_CUSTOMER_EU_TAX_NUMBER_MAX_LENGTH}
				readonly={flow.step !== 'tax'}
				error={flow.taxProblem
					? tillCustomerTaxProblemText(flow.taxProblem, locale)
					: flow.notFound
						? greece
							? m.till_setup_customer_not_found({}, options)
							: m.till_setup_customer_not_found_vies({}, options)
						: undefined}
				value={flow.taxNumber}
				onChangeText={(next) => flow.typeTaxNumber(next)}
				oninput={keepTyped((raw) => tillCustomerTaxNumberTyped(raw, flow.country))}
				data-testid="till-customer-new-tax-number"
			/>
		</form>

		{#if flow.down && flow.step === 'tax'}
			<!-- 🔴 D-W62-5C (`cuNew` `down`): the registry did not answer — by hand for Greece only (a business of the EU is
			     never stored unchecked, the server's rule). 🔴 D-W62-5K (α): never beside the doctor's own holder. -->
			{#snippet manualAction()}
				{#if greece && !readOnly}
					{@render holderAction(
						m.till_setup_customer_new_manual({}, options),
						() => flow.toManual(),
						'till-customer-new-manual-open'
					)}
				{/if}
			{/snippet}
			<NoticeCard
				tone="neutral"
				role="status"
				title={greece
					? m.till_setup_customer_registry_down_gsis({}, options)
					: m.till_setup_customer_registry_down_vies({}, options)}
				lines={[
					greece
						? m.till_setup_customer_new_down_body({}, options)
						: m.till_setup_customer_registry_down_body({}, options)
				]}
				action={manualAction}
				testId="till-customer-new-down"
				class="mt-4"
			/>
		{/if}

		{#if flow.step === 'exists' || flow.step === 'archived'}
			{@const archived = flow.step === 'archived'}
			<!-- 🔴 D-W62-54 (`cuNew` `exists` / `arch`): the doctor already has the number — one tax number, one customer. -->
			{#snippet holderButton()}
				{#if holder}
					{#if archived}
						{#if !readOnly}
							{@render holderAction(
								m.till_series_restore({}, options),
								() => void flow.restoreHolder(),
								'till-customer-new-restore'
							)}
						{/if}
					{:else}
						{@render holderAction(
							end
								? m.payments_sale_customer_use({}, options)
								: m.till_setup_customer_new_open({}, options),
							() => flow.openHolder(),
							'till-customer-new-open'
						)}
					{/if}
				{/if}
			{/snippet}
			<NoticeCard
				tone="neutral"
				role="status"
				title={archived
					? m.till_setup_customer_new_archived_title({}, options)
					: m.till_setup_customer_new_exists_title({}, options)}
				lines={holder ? [tillCustomerHolderText(holder, archived, locale)] : []}
				action={holderButton}
				testId={archived ? 'till-customer-new-archived' : 'till-customer-new-exists'}
				class="mt-4"
			/>
		{/if}
	</StepScreen>
{/if}

<ChoiceDialog
	bind:open={() => flow.picking, (next) => flow.pickCountry(next)}
	title={m.till_setup_customer_data_country({}, options)}
	wrapTitle
	value={flow.country}
	options={countries}
	closeLabel={m.booking_close({}, options)}
	onPick={(code) => flow.chooseCountry(code)}
	testId="till-customer-new-countries"
/>
