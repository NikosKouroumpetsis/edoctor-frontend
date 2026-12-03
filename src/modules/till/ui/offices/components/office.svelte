<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { InlineLinkText } from '$shared/ui/primitives/inline-link-text';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		TILL_BRANCH_NUMBER_LENGTH,
		TILL_PHONE_MAX_LENGTH,
		TILL_TAX_OFFICE_MAX_LENGTH
	} from '$modules/till/config';
	import {
		tillBranchNumberTyped,
		tillNewSeriesLine,
		type TillOffice
	} from '$modules/till/lib/offices';
	import { tillPhoneTyped } from '$modules/till/lib/business';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import { useTillOffice, type TillOffices } from '../hooks';
	import type { TillOfficesLinks } from '../types';
	import Confirm from './confirm.svelte';
	import Waiting from './waiting.svelte';

	let {
		locale,
		offices,
		office,
		phone,
		tillOnly,
		readOnly,
		links,
		note
	}: {
		locale: SupportedLocale;
		offices: TillOffices;
		office: TillOffice;
		/** The office's own phone (the first «Προσθήκη ταμείου», D-W61-3B), `null` none or not read. */
		phone: string | null;
		tillOnly: boolean;
		readOnly: boolean;
		links: TillOfficesLinks;
		note?: Snippet;
	} = $props();

	const options = $derived({ locale });
	const single = $derived(offices.single);
	const form = useTillOffice({
		locale: () => locale,
		office: () => office,
		offices: () => offices.offices,
		single: () => offices.single,
		start: () => ({
			seatTaxOffice: offices.seatTaxOffice,
			nextNumber: offices.nextNumber,
			phone
		}),
		readOnly: () => readOnly,
		links: () => links,
		afterWrite: () => offices.afterWrite()
	});
	const section = $derived(tillSettingsSectionLabel('offices', locale));
	const branch = $derived(office.branch);
	// 🔴 D-W61-3A · D-W61-3D: in the form's place, the note of what comes first — «Στοιχεία επιχείρησης», or (one office) the
	// seat that waits for it.
	const blocked = $derived(offices.issuerMissing || (single && offices.waiting));
	const subtitle = $derived(
		single
			? m.till_offices_single_lead({}, options)
			: [
					office.town,
					branch?.seat
						? m.till_offices_seat({}, options)
						: branch
							? null
							: m.till_offices_no_till({}, options)
				]
					.filter(Boolean)
					.join(' · ')
	);
	const frame = $derived({
		eyebrow: single ? undefined : section,
		eyebrowBesideList: true,
		title: single ? section : office.title,
		subtitle,
		// «‹» below 950: the list of the offices, or — one office, no list — «Ρυθμίσεις ταμείου».
		backHref: single ? links.settings : links.offices,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-office-back'
	});
	// 🔴 D-W61-3F (`till.css` `.k-ofc .k-oro input`): a field that reads only says its value muted.
	const fieldClass = 'read-only:text-muted-foreground';
	const noteClass = 'mt-5 text-body-sm text-muted-foreground';

	/** The field keeps only what it holds (a letter typed or pasted leaves nothing behind, `identifier-form`'s way). */
	function keepTyped(keep: (raw: string) => string) {
		return (event: Event & { currentTarget: HTMLInputElement }) => {
			const kept = keep(event.currentTarget.value);
			if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
		};
	}
</script>

<!-- 🔴 Wave 6.1 · screen 100, the page of ONE office (D-W61-39, 3B, 3C, 3E, 3F; `till.js` `ofcOffice`,
     `100-offices/shots/m-office.png`, `m-office-hq.png`, `m-add.png`, `m-one.png`, `m-one-only.png`, `w-1440-office.png`):
     the 5.3 form — below 950 a page over the tabs with «‹», from 950 the right column with «Έδρα και ιατρεία» over the
     title, no «‹» (U-217). One office: the title «Έδρα και ιατρεία», no seat to move, no till to remove (D-W61-39). The
     address reads only (U-250.2), «Δ.Ο.Υ.», «Αριθμός εγκατάστασης» (three digits), the phone; «Ορισμός ως έδρα» or the
     seat's words; «Αφαίρεση ταμείου» underlined in the colour of 87's «Διαγραφή» (U-255) or the seat's words; «Άκυρο ·
     Αποθήκευση», or without a till «Με το ταμείο φτιάχνονται…» and «Άκυρο · Προσθήκη ταμείου». No colour under the pointer
     (U-100); every value a text node (U-65.6). -->
<StepScreen
	{...frame}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={form.adding ? m.till_offices_add({}, options) : m.doctor_photos_save({}, options)}
	saveDisabled={!form.adding && !form.changed}
	cancelDisabled={single && !form.changed}
	saveLoading={form.saving}
	bar={!readOnly && !blocked}
	onCancel={() => form.cancel()}
	onSave={() => void form.save()}
	testId="till-office"
	cancelTestId="till-office-cancel"
	saveTestId="till-office-save"
>
	{#if readOnly && note}
		<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
		<div class="mb-6 split:hidden">{@render note()}</div>
	{/if}

	{#if offices.issuerMissing}
		{#snippet toBusiness()}
			<Button
				tone="outline"
				hover={false}
				label={tillSettingsSectionLabel('business', locale)}
				href={links.business}
				data-testid="till-office-no-issuer-business"
			/>
		{/snippet}
		<!-- 🔴 D-W61-3A: no till before «Στοιχεία επιχείρησης» (the server refuses it). -->
		<NoticeCard
			tone="warm"
			title={m.till_offices_no_issuer_title({}, options)}
			lines={[m.till_offices_no_issuer_body({}, options)]}
			action={toBusiness}
			testId="till-office-no-issuer"
		/>
	{:else if single && offices.waiting}
		<Waiting {locale} {offices} {readOnly} />
	{:else}
		<div
			data-testid="till-office-fields"
			data-adding={form.adding || undefined}
			class="flex flex-col gap-4"
		>
			<div>
				<TextField
					label={m.till_offices_address({}, options)}
					size="lg"
					value={office.address}
					readonly
					aria-readonly="true"
					tabindex={-1}
					inputClass={fieldClass}
					helperText={tillOnly
						? readOnly
							? m.till_offices_address_own({}, options)
							: undefined
						: m.till_offices_address_help({}, options)}
					data-testid="till-office-address"
				/>
				{#if tillOnly && !readOnly}
					<!-- 🔴 D-W61-3E · U-248.3: his address changes here — screen 86's steps, under the till's address. -->
					<InlineLinkText
						text={m.till_offices_moved({}, options)}
						linkLabel={m.doctor_office_move_confirm({}, options)}
						href={links.address(office.id)}
						linkTestId="till-office-move"
						class="mt-1"
					/>
				{/if}
			</div>
			<TextField
				label={m.till_offices_tax_office({}, options)}
				size="lg"
				autocomplete="off"
				maxlength={TILL_TAX_OFFICE_MAX_LENGTH}
				readonly={readOnly}
				error={form.problems.taxOffice ? m.till_offices_tax_office_missing({}, options) : undefined}
				inputClass={fieldClass}
				bind:value={() => form.values.taxOffice, (next: string) => form.typeTaxOffice(next)}
				data-testid="till-office-tax-office"
			/>
			<TextField
				label={m.till_offices_number({}, options)}
				size="lg"
				inputmode="numeric"
				autocomplete="off"
				maxlength={TILL_BRANCH_NUMBER_LENGTH}
				readonly={readOnly}
				error={form.problems.number === 'taken'
					? m.till_offices_number_taken({}, options)
					: form.problems.number === 'missing'
						? m.till_offices_number_missing({}, options)
						: undefined}
				helperText={m.till_offices_number_help({}, options)}
				inputClass={fieldClass}
				bind:value={() => form.values.number, (next: string) => form.typeNumber(next)}
				oninput={keepTyped(tillBranchNumberTyped)}
				data-testid="till-office-number"
			/>
			<TextField
				label={m.till_business_phone({}, options)}
				size="lg"
				type="tel"
				inputmode="tel"
				autocomplete="off"
				maxlength={TILL_PHONE_MAX_LENGTH}
				readonly={readOnly}
				helperText={m.till_offices_phone_help({}, options)}
				inputClass={fieldClass}
				bind:value={() => form.values.phone, (next: string) => form.typePhone(next)}
				oninput={keepTyped(tillPhoneTyped)}
				data-testid="till-office-phone"
			/>
		</div>

		{#if !branch}
			<NoticeCard
				tone="neutral"
				title={m.till_offices_add_note_title({}, options)}
				lines={[tillNewSeriesLine(locale)]}
				testId="till-office-add-note"
				class="mt-5"
			/>
		{:else if !single && !readOnly}
			{#if branch.seat}
				<p data-testid="till-office-is-seat" class={noteClass}>
					{m.till_offices_is_seat({}, options)}
				</p>
			{:else if offices.seatOffice}
				<div class="mt-5">
					<Button
						tone="outline"
						radius="full"
						hover={false}
						label={m.till_offices_make_seat({}, options)}
						textClass="text-body-md"
						onclick={() => form.ask('seat')}
						data-testid="till-office-make-seat"
					/>
				</div>
			{/if}
			{#if offices.tills >= 2}
				{#if branch.seat}
					<p data-testid="till-office-seat-stays" class={noteClass}>
						{m.till_offices_seat_stays({}, options)}
					</p>
				{:else}
					<!-- 🔴 U-255.1: underlined, in the colour of 87's «Διαγραφή ιατρείου»; U-255.2: the window first. -->
					<div class="mt-3">
						<TextButton
							label={m.till_offices_remove({}, options)}
							tone="accent"
							underline
							textClass="text-body-md underline-offset-3"
							onclick={() => form.ask('remove')}
							data-testid="till-office-remove"
						/>
					</div>
				{/if}
			{/if}
		{/if}
	{/if}

	{#if single}
		{#if !tillOnly}
			<p
				data-testid="till-office-single-foot"
				class="mt-5 border-t border-line pt-4 text-body-sm text-muted-foreground"
			>
				{m.till_offices_single_foot({}, options)}
			</p>
		{:else if !readOnly}
			<!-- 🔴 D-W61-3E · U-248.3: his second office is made here (screen 86's steps, under the till's address). -->
			<div class="mt-5">
				<Button
					tone="outline"
					radius="full"
					hover={false}
					label={m.doctor_offices_new({}, options)}
					href={links.newOffice}
					textClass="text-body-md"
					data-testid="till-office-new"
				/>
			</div>
		{/if}
	{/if}

	{#if form.failure}
		<p
			role="alert"
			data-testid="till-office-failure"
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{form.failure}
		</p>
	{/if}
</StepScreen>

{#if !single && branch && !readOnly}
	<Confirm {locale} {form} office={office.title} seat={offices.seatOffice?.title ?? ''} />
{/if}
