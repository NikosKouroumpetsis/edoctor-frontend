<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ChoiceDialog } from '$shared/ui/templates/choice-picker';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		TILL_ITEM_AMOUNT_LENGTH,
		TILL_ITEM_DESCRIPTION_MAX_LENGTH,
		TILL_ITEM_QUANTITY_LENGTH
	} from '$modules/till/config';
	import {
		readTillItemCause,
		readTillItemRate,
		TILL_ITEM_NO_SERVICE,
		TILL_ITEM_TYPES,
		TILL_ITEM_UNITS,
		tillItemAmountTyped,
		tillItemCauseText,
		tillItemDescriptionHelp,
		tillItemDescriptionTyped,
		tillItemExemptionChoices,
		tillItemQuantityTyped,
		tillItemRateChoices,
		tillItemServiceChoices,
		tillItemServiceText,
		tillItemSplitText,
		tillItemTypeChoices,
		tillItemTypeLabel,
		tillItemUnitChoices,
		tillItemUnitLabel,
		type TillItemProblemField
	} from '$modules/till/lib/item-form';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import { useTillItem } from '../hooks';
	import type { TillItemFormEmbed, TillItemsLinks } from '../types';
	import Confirm from './confirm.svelte';
	import PickRow from './pick-row.svelte';

	let {
		locale,
		itemId,
		readOnly,
		tillOnly,
		links,
		embed,
		note,
		onWrite
	}: {
		locale: SupportedLocale;
		/** The item the address names; `null` «Νέο είδος». */
		itemId: string | null;
		readOnly: boolean;
		tillOnly: boolean;
		links?: TillItemsLinks;
		/** 🔴 D-W62-79 (screen 108): «Νέο είδος» inside a sale — its own way back, and the new item handed back to it. */
		embed?: TillItemFormEmbed;
		note?: Snippet;
		onWrite?: () => void;
	} = $props();

	const options = $derived({ locale });
	const form = useTillItem({
		locale: () => locale,
		itemId: () => itemId,
		readOnly: () => readOnly,
		tillOnly: () => tillOnly,
		links: () => links,
		embed: () => embed,
		onWrite: () => onWrite?.()
	});
	const values = $derived(form.values);
	const problems = $derived(form.problems);
	const defaults = $derived(form.defaults);
	const reference = $derived(form.reference);
	const zero = $derived(defaults?.regime === 'zero');
	const vatId = useId(undefined, 'till-item-vat');
	const moreId = useId(undefined, 'till-item-more');
	const limitsId = useId(undefined, 'till-item-limits');
	const sectionLabel = $derived(tillSettingsSectionLabel('items', locale));
	const frame = $derived({
		eyebrow: embed ? undefined : sectionLabel,
		eyebrowBesideList: true,
		// 🔴 D-W61-89: the SAVED description (it never changes while typed), «Νέο είδος» for a new one.
		title: form.isNew ? m.till_item_new({}, options) : (form.item?.description ?? sectionLabel),
		titleClamp: !form.isNew,
		subtitle: form.isNew ? m.till_item_new_lead({}, options) : undefined,
		backHref: embed?.backHref ?? links?.list ?? null,
		// «‹» is a link: a plain press follows it.
		onBack: (event: MouseEvent) => {
			if (!embed) return;
			event.preventDefault();
			form.cancel();
		},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: embed ? ('page' as const) : ('menu' as const),
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: !embed,
		backNarrow: Boolean(embed),
		backTestId: 'till-item-back'
	});
	// 🔴 D-W61-8B (`till.css` `.k-ie .k-oro input`): a field that reads only says its value muted.
	const fieldClass = 'read-only:text-muted-foreground';
	const helpClass = 'text-body-sm text-muted-foreground';
	const errorClass = 'mt-2 text-label-lg font-medium text-danger-text';
	const headingClass = 'mt-6 text-body-lg font-semibold text-foreground';
	const WAIT_ROWS = [0, 1, 2];
	const rates = $derived(
		defaults && reference ? tillItemRateChoices(defaults, reference, locale) : []
	);
	const split = $derived(
		values && defaults && reference ? tillItemSplitText(values, defaults, reference, locale) : null
	);
	const service = $derived(values?.type === 'service' && !tillOnly);
	// 🔴 D-W61-89 (`till.js` `causeRow`): the accountant's line under «Χωρίς ΦΠΑ» of a profession that carries VAT.
	const taxedWarning = $derived(
		!readOnly && !zero && form.taxed && values?.type === 'service' && !problems?.cause
	);

	// 🔴 D-W61-8G: where each field that can hold a problem stands on the page.
	const anchors = $state<Partial<Record<TillItemProblemField, HTMLElement | null>>>({});

	/**
	 * 🔴 D-W61-8G (`till.js` `ieSave`, only 105 / 106 do it): «Δημιουργία είδους» / «Αποθήκευση» stopped by a problem — once
	 * drawn (the limits open first when it is theirs), the page brings the FIRST problem's line to its middle; no colour
	 * moves (U-100).
	 */
	async function submit() {
		const first = await form.save();
		if (first === null) return;
		await tick();
		const anchor = anchors[first];
		const line = anchor?.querySelector('[data-slot="field-message"][data-state="error"]') ?? anchor;
		line?.scrollIntoView?.({ block: 'center' });
	}

	/** The field keeps only what it holds (a letter or a control character typed or pasted leaves nothing behind). */
	function keepTyped(keep: (raw: string) => string) {
		return (event: Event & { currentTarget: HTMLInputElement }) => {
			const kept = keep(event.currentTarget.value);
			if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
		};
	}
</script>

<!-- 🔴 Wave 6.1 · screen 105 «Το είδος» (U-245, U-253, U-255, U-260, U-262; D-W61-87 … 8C; `review/wave6/till.js` `ieBody`,
     `ieSheet`, `till.css` `.k-ie`; `105-item/shots/m-open.png`, `m-new.png`, `m-good.png`, `m-taxed.png`, `m-zero.png`,
     `m-only.png`, `m-expired.png`, `w-1440*.png`): the 5.3 form — below 950 a page over the tabs with «‹» (below 744; with
     an ended licence inside them), from 950 the right column with «Είδη και τιμές» over the title, no «‹» (U-217). Three
     fields on top — «Περιγραφή στην απόδειξη», «Τελική τιμή (€)», «ΦΠΑ» whole (and its reason) — then «Περισσότερα» in
     rows that open their lists, «Όρια» closed, «Αρχειοθέτηση είδους» underlined (U-255), «Άκυρο ·
     Δημιουργία είδους / Αποθήκευση». Under a field its problem or its help, never both. Every value a text node or an
     input's value (U-65.6); no colour under the pointer (U-100). -->
<StepScreen
	{...frame}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={form.isNew ? m.till_item_create({}, options) : m.doctor_photos_save({}, options)}
	saveDisabled={!form.changed}
	saveLoading={form.saving}
	bar={!readOnly && form.view === 'ready'}
	onCancel={() => form.cancel()}
	onSave={() => void submit()}
	testId="till-item"
	cancelTestId="till-item-cancel"
	saveTestId="till-item-save"
>
	{#if readOnly && note}
		<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
		<div class="mb-6 split:hidden">{@render note()}</div>
	{/if}

	{#if form.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => form.retry()}
			testId="till-item-error"
			actionTestId="till-item-retry"
		/>
	{:else if form.view === 'loading' || !values || !problems || !defaults || !reference}
		<div data-testid="till-item-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else}
		<div
			data-testid="till-item-fields"
			data-readonly={readOnly || undefined}
			class="flex flex-col gap-4"
		>
			<div bind:this={anchors.description} class="flex flex-col gap-1">
				<TextField
					label={m.till_item_description({}, options)}
					size="lg"
					autocomplete="off"
					maxlength={TILL_ITEM_DESCRIPTION_MAX_LENGTH}
					readonly={readOnly}
					tabindex={readOnly ? -1 : undefined}
					error={problems.description ? m.till_item_description_missing({}, options) : undefined}
					helperText={readOnly
						? undefined
						: tillItemDescriptionHelp(values.description, form.linked, locale)}
					inputClass={fieldClass}
					bind:value={() => values.description, (next: string) => form.typeDescription(next)}
					oninput={keepTyped(tillItemDescriptionTyped)}
					data-testid="till-item-description"
				/>
				{#if !readOnly && form.offersSame && form.linked}
					<!-- 🔴 U-260.2 (`till.js` `.k-fsame`): the service's name into the field; it holds with «Αποθήκευση». -->
					<div>
						<TextButton
							label={m.till_item_same_as_profile({ service: form.linked.title }, options)}
							tone="foreground"
							textClass="text-body-sm"
							onclick={() => form.sameAsProfile()}
							data-testid="till-item-same"
						/>
					</div>
				{/if}
				{#if !readOnly && form.duplicate}
					<!-- 🔴 D-W61-89 (`till.js` `.k-fdup`): another active item says the same — a warning, never a stop. -->
					<p data-testid="till-item-duplicate" class={helpClass}>
						{m.till_item_duplicate({}, options)}
					</p>
				{/if}
			</div>
			<div bind:this={anchors.price}>
				<TextField
					label={m.till_item_price({}, options)}
					size="lg"
					inputmode="decimal"
					autocomplete="off"
					maxlength={TILL_ITEM_AMOUNT_LENGTH}
					placeholder={m.till_items_price_on_receipt({}, options)}
					placeholderAtRest
					readonly={readOnly}
					tabindex={readOnly ? -1 : undefined}
					error={problems.price ? m.till_item_price_error({}, options) : undefined}
					helperText={readOnly ? undefined : m.till_item_price_help({}, options)}
					inputClass={fieldClass}
					bind:value={() => values.price, (next: string) => form.typePrice(next)}
					oninput={keepTyped(tillItemAmountTyped)}
					data-testid="till-item-price"
				/>
			</div>
		</div>

		<!-- 🔴 U-253 · D-W61-89 (`till.js` `vat`): «ΦΠΑ» whole, never in a row; «Απαλλαγή από ΦΠΑ σε όλα» only its reason. -->
		<h3 id={vatId} class={headingClass}>{m.till_item_vat({}, options)}</h3>
		{#if zero}
			<p data-testid="till-item-regime-zero" class="mt-2 {helpClass}">
				{m.till_item_regime_zero({}, options)}
			</p>
		{:else}
			<div class="mt-3">
				<RadioRows
					labelledby={vatId}
					value={String(values.rate)}
					options={rates}
					frame="always"
					notePlace="under"
					disabled={readOnly}
					onChange={(next) => {
						const rate = readTillItemRate(next);
						if (rate !== null) form.pickRate(rate);
					}}
					testId="till-item-rates"
				/>
			</div>
		{/if}
		{#if values.rate === 0}
			<ul data-testid="till-item-cause-row" class="mt-1 flex flex-col">
				<PickRow
					label={m.till_item_cause({}, options)}
					value={tillItemCauseText(values.cause, reference.exemptions, locale)}
					{readOnly}
					onOpen={() => form.openSheet('cause')}
					testId="till-item-cause"
				/>
			</ul>
			{#if problems.cause}
				<p
					bind:this={anchors.cause}
					role="alert"
					data-testid="till-item-cause-error"
					class={errorClass}
				>
					{m.till_item_cause_missing({}, options)}
				</p>
			{:else if taxedWarning}
				<p data-testid="till-item-cause-taxed" class="mt-2 {helpClass}">
					{m.till_item_cause_taxed({}, options)}
				</p>
			{/if}
		{/if}
		{#if split}
			<!-- 🔴 D-W61-89 (`till.css` `.k-fsplit`): how the final price splits, figures of one width. -->
			<p data-testid="till-item-split" class="mt-3.5 text-body-sm text-foreground tabular-nums">
				{split}
			</p>
		{/if}

		<!-- 🔴 D-W61-89 (`till.js` `more`): what changes seldom, each a row that opens its list. -->
		<h3 id={moreId} class={headingClass}>{m.doctor_reviews_more({}, options)}</h3>
		<ul aria-labelledby={moreId} data-testid="till-item-more" class="mt-1 flex flex-col">
			<PickRow
				label={m.till_items_type({}, options)}
				value={tillItemTypeLabel(values.type, locale)}
				{readOnly}
				onOpen={() => form.openSheet('type')}
				testId="till-item-type"
			/>
			{#if values.type !== 'service'}
				<PickRow
					label={m.till_item_unit({}, options)}
					value={tillItemUnitLabel(values.unit, locale)}
					{readOnly}
					onOpen={() => form.openSheet('unit')}
					testId="till-item-unit"
				/>
			{/if}
			{#if service}
				<!-- 🔴 D-W61-8C: never for the till's licence alone (nothing of the profile is his). -->
				<PickRow
					label={m.till_item_service({}, options)}
					value={tillItemServiceText(form.linked, locale)}
					{readOnly}
					onOpen={() => form.openSheet('link')}
					testId="till-item-link"
				/>
			{/if}
		</ul>
		{#if service}
			<p data-testid="till-item-link-help" class="mt-2 {helpClass}">
				{form.linked
					? m.till_item_service_linked_help({}, options)
					: m.till_item_service_none_help({}, options)}
			</p>
		{/if}

		<!-- 🔴 D-W61-89 (`till.js` `limits`, `.k-rarch`): «Όρια» (U-274.1) closed — open when the item has one. -->
		<div class="mt-5">
			<button
				type="button"
				aria-expanded={form.limitsOpen}
				aria-controls={limitsId}
				onclick={() => form.toggleLimits()}
				data-testid="till-item-limits"
				class="inline-flex min-h-touch min-w-touch flex-row items-center gap-1.5 text-body-md font-semibold text-foreground underline underline-offset-3 transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
			>
				{m.till_item_limits({}, options)}
				<Ionicon
					name="chevron-down"
					class={[
						'icon-md shrink-0 transition-transform duration-standard ease-standard',
						form.limitsOpen && 'rotate-180'
					]}
				/>
			</button>
		</div>
		{#if form.limitsOpen}
			<div id={limitsId} data-testid="till-item-limits-fields" class="mt-2 flex flex-col gap-4">
				<div bind:this={anchors.maxPrice}>
					<TextField
						label={m.till_item_limit_price({}, options)}
						size="lg"
						inputmode="decimal"
						autocomplete="off"
						maxlength={TILL_ITEM_AMOUNT_LENGTH}
						readonly={readOnly}
						tabindex={readOnly ? -1 : undefined}
						error={problems.maxPrice === 'invalid'
							? m.till_item_limit_price_error({}, options)
							: problems.maxPrice === 'below'
								? m.till_item_limit_below({}, options)
								: undefined}
						inputClass={fieldClass}
						bind:value={() => values.maxPrice, (next: string) => form.typeMaxPrice(next)}
						oninput={keepTyped(tillItemAmountTyped)}
						data-testid="till-item-max-price"
					/>
				</div>
				<div bind:this={anchors.maxQuantity}>
					<TextField
						label={m.till_item_limit_quantity({}, options)}
						size="lg"
						inputmode="decimal"
						autocomplete="off"
						maxlength={TILL_ITEM_QUANTITY_LENGTH}
						readonly={readOnly}
						tabindex={readOnly ? -1 : undefined}
						error={problems.maxQuantity ? m.till_item_limit_quantity_error({}, options) : undefined}
						inputClass={fieldClass}
						bind:value={() => values.maxQuantity, (next: string) => form.typeMaxQuantity(next)}
						oninput={keepTyped(tillItemQuantityTyped)}
						data-testid="till-item-max-quantity"
					/>
				</div>
				{#if !readOnly}
					<p class={helpClass}>{m.till_item_limits_help({}, options)}</p>
				{/if}
			</div>
		{/if}

		{#if !readOnly && !form.isNew}
			<!-- 🔴 U-255.1: underlined, in the colour of 87's «Διαγραφή» (103's «Αρχειοθέτηση σειράς»); U-255.2: the window first. -->
			<div class="mt-5">
				<TextButton
					label={m.till_item_archive({}, options)}
					tone="accent"
					underline
					textClass="text-body-md underline-offset-3"
					onclick={() => form.ask(true)}
					data-testid="till-item-archive"
				/>
			</div>
		{/if}
	{/if}
</StepScreen>

{#if !readOnly && values && reference}
	<!-- 🔴 U-102 · D-W61-89 (`till.js` `ieSheet`): each list over the page — a sheet below 744, the window from 744 — the chosen
	     one checked; a press of another closes it and hands the choice to the form. -->
	<ChoiceDialog
		bind:open={() => form.sheet === 'type', (next) => form.openSheet(next ? 'type' : null)}
		title={m.till_item_type_title({}, options)}
		wrapTitle
		label={m.till_items_type({}, options)}
		lead={m.till_item_type_lead({}, options)}
		value={values.type}
		options={tillItemTypeChoices(locale)}
		closeLabel={m.booking_close({}, options)}
		onPick={(next) => {
			const type = TILL_ITEM_TYPES.find((entry) => entry === next);
			if (type) form.pickType(type);
		}}
		testId="till-item-type-dialog"
	/>
	<ChoiceDialog
		bind:open={() => form.sheet === 'unit', (next) => form.openSheet(next ? 'unit' : null)}
		title={m.till_item_unit({}, options)}
		value={values.unit}
		options={tillItemUnitChoices(locale)}
		closeLabel={m.booking_close({}, options)}
		onPick={(next) => {
			const unit = TILL_ITEM_UNITS.find((entry) => entry === next);
			if (unit) form.pickUnit(unit);
		}}
		testId="till-item-unit-dialog"
	/>
	<ChoiceDialog
		bind:open={() => form.sheet === 'cause', (next) => form.openSheet(next ? 'cause' : null)}
		title={m.till_item_cause({}, options)}
		lead={m.till_item_cause_lead({}, options)}
		value={values.cause === null ? null : String(values.cause)}
		options={tillItemExemptionChoices(reference.exemptions)}
		closeLabel={m.booking_close({}, options)}
		onPick={(next) => form.pickCause(readTillItemCause(next, reference.exemptions))}
		testId="till-item-cause-dialog"
	/>
	{#if !tillOnly}
		<ChoiceDialog
			bind:open={() => form.sheet === 'link', (next) => form.openSheet(next ? 'link' : null)}
			title={m.till_item_service({}, options)}
			lead={m.till_item_service_lead({}, options)}
			value={values.link ?? TILL_ITEM_NO_SERVICE}
			options={tillItemServiceChoices(form.services, itemId, locale)}
			closeLabel={m.booking_close({}, options)}
			onPick={(next) => form.pickLink(next)}
			testId="till-item-link-dialog"
		/>
	{/if}
	<Confirm {locale} {form} />
{/if}
