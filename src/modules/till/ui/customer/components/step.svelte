<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { FactRow } from '$shared/ui/molecules/fact-row';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { TillRegistryField } from '$modules/till/api/traders';
	import {
		TILL_CUSTOMER_EMAIL_MAX_LENGTH,
		TILL_CUSTOMER_PHONE_MAX_LENGTH
	} from '$modules/till/config';
	import {
		TILL_CUSTOMER_FIELD_MAX,
		tillCustomerEmailTyped,
		tillCustomerPhoneProblemText,
		tillCustomerPhoneTyped,
		tillCustomerTaxLabel,
		tillCustomerTaxMasked,
		tillCustomerTyped
	} from '$modules/till/lib/customer';
	import { useTillCustomerStep } from '../hooks';
	import type { TillCustomerMemory } from '../hooks';
	import type { TillCustomerLinks, TillCustomerStep } from '../types';

	let {
		locale,
		traderId,
		step,
		readOnly,
		links,
		memory
	}: {
		locale: SupportedLocale;
		traderId: string;
		step: TillCustomerStep;
		readOnly: boolean;
		links: TillCustomerLinks;
		memory: TillCustomerMemory;
	} = $props();

	const options = $derived({ locale });
	const form = useTillCustomerStep({
		locale: () => locale,
		traderId: () => traderId,
		step: () => step,
		readOnly: () => readOnly,
		links: () => links,
		memory: () => memory
	});
	const card = $derived(form.card);
	const contact = $derived(step === 'contact');
	const title = $derived(
		contact
			? m.till_setup_customer_contact_title({}, options)
			: m.till_setup_customer_data_title({}, options)
	);
	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		form.cancel();
	}
	const frame = $derived({
		title,
		backHref: links.card(traderId),
		onBack: back,
		backLabel: m.doctor_appointment_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'centred' as const,
		besideList: true,
		onCancel: () => form.cancel(),
		backTestId: 'till-customer-step-back',
		cancelTestId: 'till-customer-step-cancel',
		saveTestId: 'till-customer-step-save'
	});
	/** The field keeps only what it holds (a character it refuses, typed or pasted, leaves nothing behind; 99's way). */
	function keepTyped(keep: (raw: string) => string) {
		return (event: Event & { currentTarget: HTMLInputElement }) => {
			const kept = keep(event.currentTarget.value);
			if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
		};
	}
	/** Each detail typed by hand of «Στοιχεία τιμολογίου» (`sale.js` `cuSub` `edit`), in the prototype's order. */
	const FIELDS: { field: TillRegistryField; label: () => string; numeric?: boolean }[] = [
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

{#snippet businessGlyph()}
	<StateGlyph name="business-outline" />
{/snippet}
{#snippet errorGlyph()}
	<StateGlyph name="cloud-offline-outline" />
{/snippet}

<!-- 🔴 Wave 6.2 · screen 119, a page of change of the card (U-102; D-W62-5B; `sale.js` `cuSub`; `119-customer/shots/
     m-contact.png`, `m-contacterr.png`, `m-edit.png`, `m-editerr.png`, `w-contact-1440.png`, `w-edit-1440.png`): the shared step
     screen — below 744 over the tabs, 744–1127 one column in the middle, from 1128 beside the list in the card's place; «‹»
     only below 950 (U-243.1). «Επικοινωνία»: the business's name, «Τηλέφωνο (προαιρετικό)», «Email για τα τιμολόγια
     (προαιρετικό)» EMPTY with «Τώρα: {κρυμμένο}. Γράψτε νέο για να αλλάξει.» (U-169: the saved one never whole), «Αφαίρεση του
     email». «Στοιχεία τιμολογίου» (typed by hand only, D-W62-52): the tax number fixed, the six details. Each problem under
     its field; «Άκυρο» / «Αποθήκευση». Every value is text, never HTML (U-65.6). -->
{#if form.state === 'ready' && card && form.open}
	<StepScreen
		{...frame}
		subtitle={contact ? card.name : m.till_setup_customer_edit_lead({}, options)}
		cancelLabel={m.booking_change_cancel({}, options)}
		saveLabel={m.booking_change_save({}, options)}
		saveLoading={form.sending}
		onSave={() => void form.save()}
		testId={`till-customer-${step}`}
	>
		<form
			data-testid={`till-customer-${step}-form`}
			class="flex flex-col gap-3.5"
			novalidate
			onsubmit={(event) => {
				event.preventDefault();
				void form.save();
			}}
		>
			{#if contact}
				<TextField
					label={m.till_setup_customer_contact_phone_field({}, options)}
					size="lg"
					type="tel"
					inputmode="tel"
					autocomplete="off"
					maxlength={TILL_CUSTOMER_PHONE_MAX_LENGTH}
					error={form.phoneProblem ? tillCustomerPhoneProblemText(card.country, locale) : undefined}
					value={form.phone}
					onChangeText={(next) => form.typePhone(next)}
					oninput={keepTyped(tillCustomerPhoneTyped)}
					data-testid="till-customer-phone"
				/>
				<TextField
					label={m.till_setup_customer_contact_email_field({}, options)}
					size="lg"
					type="email"
					inputmode="email"
					autocomplete="off"
					autocapitalize="off"
					spellcheck={false}
					maxlength={TILL_CUSTOMER_EMAIL_MAX_LENGTH}
					disabled={form.remove}
					error={form.emailProblem
						? m.till_setup_customer_contact_email_error({}, options)
						: undefined}
					helperText={card.emailMasked
						? m.till_setup_customer_contact_email_now({ masked: card.emailMasked }, options)
						: m.till_setup_customer_contact_email_hint({}, options)}
					value={form.email}
					onChangeText={(next) => form.typeEmail(next)}
					oninput={keepTyped(tillCustomerEmailTyped)}
					data-testid="till-customer-email"
				/>
				{#if card.emailMasked}
					<CheckRows
						label={m.till_setup_customer_contact_remove({}, options)}
						values={form.remove ? ['remove'] : []}
						options={[
							{
								value: 'remove',
								label: m.till_setup_customer_contact_remove({}, options),
								detail: m.till_setup_customer_contact_remove_hint({}, options)
							}
						]}
						onToggle={() => form.toggleRemove()}
						testId="till-customer-email-remove"
					/>
				{/if}
			{:else}
				<!-- 🔴 D-W62-51: the tax number shown, never changed («Ο ΑΦΜ δεν αλλάζει…»). -->
				<div class="rounded-md border border-line-2 px-4">
					<FactRow
						row="tax"
						label={tillCustomerTaxLabel(card, locale)}
						values={[tillCustomerTaxMasked(card.taxTail)]}
						hint={m.till_setup_customer_data_tax_number_note({}, options)}
						testId="till-customer-edit-tax"
					/>
				</div>
				{#each FIELDS as entry (entry.field)}
					<TextField
						label={entry.label()}
						size="lg"
						autocomplete="off"
						inputmode={entry.numeric ? 'numeric' : undefined}
						maxlength={TILL_CUSTOMER_FIELD_MAX[entry.field]}
						error={form.manualProblems[entry.field]}
						value={form.manual[entry.field]}
						onChangeText={(next) => form.typeManual(entry.field, next)}
						oninput={keepTyped((raw) =>
							tillCustomerTyped(raw, TILL_CUSTOMER_FIELD_MAX[entry.field])
						)}
						data-testid={`till-customer-edit-${entry.field}`}
					/>
				{/each}
			{/if}
		</form>
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		cancelLabel={null}
		saveLabel={m.doctor_appointment_back({}, options)}
		onSave={() => form.cancel()}
		bar={false}
		testId={`till-customer-${step}-wait`}
	>
		{#if form.state === 'missing'}
			<EmptyState
				titleAs="h3"
				title={m.till_setup_customer_missing({}, options)}
				icon={businessGlyph}
				class="pt-section"
				testId="till-customer-step-missing"
			/>
		{:else if form.state === 'failed'}
			<EmptyState
				titleAs="h3"
				title={m.doctor_patients_failed_title({}, options)}
				description={m.doctor_appointment_error_body({}, options)}
				actionLabel={m.doctor_today_retry({}, options)}
				onActionPress={() => form.retry()}
				actionTone="contrast"
				icon={errorGlyph}
				class="pt-section"
				testId="till-customer-step-failed"
			/>
		{:else}
			<div
				data-testid="till-customer-step-loading"
				aria-busy="true"
				aria-label={title}
				class="grid gap-3"
			>
				<Skeleton class="h-placeholder-lg w-full rounded-md" />
				<Skeleton class="h-pane-skeleton w-full rounded-md" />
			</div>
		{/if}
	</StepScreen>
{/if}
