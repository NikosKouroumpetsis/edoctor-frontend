<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { TILL_TAX_AMOUNT_LENGTH } from '$modules/till/config';
	import {
		tillTaxAmountTyped,
		tillTaxPolicyChoices,
		tillTaxTitle,
		type TillTaxPage
	} from '$modules/till/lib/series-form';
	import { useTillSeriesTax } from '../hooks';
	import type { TillSeriesLinks } from '../types';

	let {
		locale,
		seriesId,
		page,
		readOnly,
		links,
		note,
		onWrite
	}: {
		locale: SupportedLocale;
		seriesId: string;
		page: TillTaxPage;
		readOnly: boolean;
		links: TillSeriesLinks;
		note?: Snippet;
		onWrite?: () => void;
	} = $props();

	const options = $derived({ locale });
	const tax = useTillSeriesTax({
		locale: () => locale,
		seriesId: () => seriesId,
		page: () => page,
		readOnly: () => readOnly,
		links: () => links,
		onWrite: () => onWrite?.()
	});
	const title = $derived(tillTaxTitle(page, locale));
	const values = $derived(tax.values);
	const policies = $derived(tillTaxPolicyChoices(page, locale));
	const codes = $derived(
		tax.choices.map((choice) => ({ value: String(choice.code), label: choice.label }))
	);
	const codesId = useId(undefined, 'till-series-tax-codes');
	const frame = $derived({
		// `till.js` `seTaxBody`: from 950 the series' code over the title.
		eyebrow: tax.code ?? undefined,
		eyebrowBesideList: true,
		title,
		subtitle:
			page === 'withholding'
				? m.till_series_withholding_lead({}, options)
				: m.till_series_fee_lead({}, options),
		backHref: links.series(seriesId),
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-series-tax-back'
	});
	const WAIT_ROWS = [0, 1, 2];

	/** The field keeps only what it holds (a letter typed or pasted leaves nothing behind). */
	function keepAmount(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillTaxAmountTyped(event.currentTarget.value, TILL_TAX_AMOUNT_LENGTH);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}
</script>

<!-- 🔴 Wave 6.1 · screen 103, one tax of a series' invoice (D-W61-65, 6E, 6F, 6H; `review/wave6/till.js` `seTaxBody`,
     `till.css` `.k-se`, `.k-ekinds`, `.k-ethr`; `103-serie/shots/m-tax.png`, `m-taxask.png`, `m-fee.png`, `w-1440-tax.png`):
     the 5.3 form — below 950 a page over the tabs with «‹» to the series (below 744; with an ended licence inside them), from
     950 the right column with the series' code over the title, no «‹» (U-217). The four policies one under another (U-112),
     «Όχι» saying what it means for this tax; «Ποσό τιμολογίου (€)» only for «Μόνο πάνω από ένα ποσό»; the server's
     catalogue with its words and in its order, NONE chosen for the doctor (U-259, U-214), «Ρωτήστε τον λογιστή σας»;
     «Άκυρο · Αποθήκευση». Every word of the server a text node (U-65.6); no colour under the pointer (U-100). -->
<StepScreen
	{...frame}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveLoading={tax.saving}
	bar={!readOnly && tax.view === 'ready'}
	onCancel={() => tax.cancel()}
	onSave={() => void tax.save()}
	testId="till-series-tax"
	cancelTestId="till-series-tax-cancel"
	saveTestId="till-series-tax-save"
>
	{#if readOnly && note}
		<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
		<div class="mb-6 split:hidden">{@render note()}</div>
	{/if}

	{#if tax.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => tax.retry()}
			testId="till-series-tax-error"
			actionTestId="till-series-tax-retry"
		/>
	{:else if tax.view === 'loading'}
		<div data-testid="till-series-tax-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else}
		<RadioRows
			label={title}
			value={values.policy}
			options={policies}
			frame="always"
			notePlace="under"
			disabled={readOnly}
			onChange={(next) => tax.pickPolicy(next)}
			testId="till-series-tax-policies"
		/>

		{#if values.policy === 'AUTO_OVER_THRESHOLD'}
			<div class="mt-3.5">
				<TextField
					label={m.till_series_tax_amount({}, options)}
					size="lg"
					inputmode="decimal"
					autocomplete="off"
					maxlength={TILL_TAX_AMOUNT_LENGTH}
					readonly={readOnly}
					error={tax.problems.amount ? m.till_series_amount_low({}, options) : undefined}
					helperText={m.till_series_tax_amount_help({}, options)}
					inputClass="read-only:text-muted-foreground"
					bind:value={() => values.amount, (next: string) => tax.typeAmount(next)}
					oninput={keepAmount}
					data-testid="till-series-tax-amount"
				/>
			</div>
		{/if}

		{#if values.policy !== 'DISABLED'}
			<h3 id={codesId} class="mt-6 text-body-lg font-semibold text-foreground">
				{page === 'withholding'
					? m.till_series_withholding_kind({}, options)
					: m.till_series_fee_rate({}, options)}
			</h3>
			<p class="text-body-sm text-muted-foreground">
				{m.till_series_tax_catalogue_help({}, options)}
			</p>
			{#if tax.problems.pick}
				<p
					role="alert"
					data-testid="till-series-tax-pick"
					class="mt-2 text-label-lg font-medium text-danger-text"
				>
					{m.till_series_pick_one({}, options)}
				</p>
			{/if}
			<div class="mt-3">
				<RadioRows
					labelledby={codesId}
					value={values.taxCategory === null ? null : String(values.taxCategory)}
					options={codes}
					frame="always"
					disabled={readOnly}
					onChange={(next) => tax.pickCode(next)}
					testId="till-series-tax-codes"
				/>
			</div>
		{/if}

		{#if tax.failure}
			<p
				role="alert"
				data-testid="till-series-tax-failure"
				class="mt-3 text-label-lg font-medium text-danger-text"
			>
				{tax.failure}
			</p>
		{/if}
	{/if}
</StepScreen>
