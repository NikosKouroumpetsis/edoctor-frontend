<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows, type CheckRowsOption } from '$shared/ui/molecules/check-rows';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ChoiceDialog } from '$shared/ui/templates/choice-picker';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { TILL_ITEM_AMOUNT_LENGTH, TILL_ITEM_DESCRIPTION_MAX_LENGTH } from '$modules/till/config';
	import {
		tillFromServicesCreateLabel,
		tillFromServicesLabel,
		tillFromServicesNote,
		tillFromServicesPrice,
		tillFromServicesVatText
	} from '$modules/till/lib/from-services';
	import {
		readTillItemCause,
		tillItemAmountTyped,
		tillItemCauseText,
		tillItemDescriptionTyped,
		tillItemExemptionChoices
	} from '$modules/till/lib/item-form';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import { useTillFromServices } from '../hooks';
	import type { TillItemsLinks } from '../types';
	import PickRow from './pick-row.svelte';
	import Row from './row.svelte';

	let {
		locale,
		readOnly,
		tillOnly,
		links,
		note,
		onWrite
	}: {
		locale: SupportedLocale;
		readOnly: boolean;
		tillOnly: boolean;
		links: TillItemsLinks;
		note?: Snippet;
		onWrite?: () => void;
	} = $props();

	const options = $derived({ locale });
	const page = useTillFromServices({
		locale: () => locale,
		readOnly: () => readOnly,
		tillOnly: () => tillOnly,
		links: () => links,
		onWrite: () => onWrite?.()
	});
	const freeId = useId(undefined, 'till-from-services-free');
	const tiedId = useId(undefined, 'till-from-services-tied');
	const sectionLabel = $derived(tillSettingsSectionLabel('items', locale));
	const frame = $derived({
		eyebrow: sectionLabel,
		eyebrowBesideList: true,
		title: m.till_from_services_title({}, options),
		subtitle: m.till_from_services_lead({}, options),
		backHref: links.list,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-from-services-back'
	});
	const headingClass = 'mt-6 text-body-lg font-semibold text-foreground';
	const countClass = 'ms-1 font-normal text-muted-foreground';
	const helpClass = 'text-label-lg font-normal text-muted-foreground';
	const errorClass = 'mt-2 text-label-lg font-medium text-danger-text';
	const WAIT_ROWS = [0, 1, 2];
	const rowOptions = $derived<CheckRowsOption[]>(
		page.rows.map((row) => {
			const price = tillFromServicesPrice(row, locale);
			return {
				value: row.serviceId,
				label: tillFromServicesLabel(row),
				detail: tillFromServicesNote(row, locale),
				// 🔴 D-W61-94 (`till.js` `msRow`): only a chosen row has its link or its fields under it.
				followed: row.chosen,
				trailing: price?.text,
				trailingMuted: price ? !price.priced : undefined
			};
		})
	);
	const chosen = $derived(page.rows.filter((row) => row.chosen).map((row) => row.serviceId));
	const vatText = $derived(
		page.defaults ? tillFromServicesVatText(page.defaults, page.reference, locale) : ''
	);

	// 🔴 D-W61-95: the page's rows, where the first problem is looked for once drawn.
	let body = $state<HTMLElement | null>(null);

	/**
	 * 🔴 D-W61-95 · D-W61-8G (`till.js` `msSave`, the 105's way): «Δημιουργία {ν} ειδών» stopped by a problem — once its rows
	 * opened, the page brings the FIRST problem's line (top to bottom: a row's text, its price, then the reason) to its
	 * middle; no colour moves (U-100).
	 */
	async function submit() {
		if (!(await page.save())) return;
		await tick();
		const line = body?.querySelector(
			'[data-slot="field-message"][data-state="error"], [data-testid="till-from-services-cause-error"]'
		);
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

{#snippet under(option: CheckRowsOption)}
	{@const row = page.rows.find((entry) => entry.serviceId === option.value)}
	{#if row}
		{@const problems = page.problemsOf(row)}
		<div data-testid={`till-from-services-under-${row.serviceId}`} class="-mt-1.5 pb-1">
			{#if row.open}
				<!-- 🔴 D-W61-94 (`till.js` `msRow` `.k-mflds`): the row's two fields, and «Έτοιμο» closing them. -->
				<div
					data-testid={`till-from-services-fields-${row.serviceId}`}
					class="mt-2 mb-1 flex flex-col gap-4"
				>
					<div class="flex flex-col gap-1">
						<TextField
							label={m.till_item_description({}, options)}
							size="lg"
							autocomplete="off"
							maxlength={TILL_ITEM_DESCRIPTION_MAX_LENGTH}
							error={problems.description
								? m.till_item_description_missing({}, options)
								: undefined}
							bind:value={
								() => row.description, (next: string) => page.typeDescription(row.serviceId, next)
							}
							oninput={keepTyped(tillItemDescriptionTyped)}
							data-testid={`till-from-services-description-${row.serviceId}`}
						/>
						{#if page.duplicate(row)}
							<!-- 🔴 D-W61-94 (`till.js` `msDup`): another item says the same — a warning, never a stop. -->
							<p data-testid={`till-from-services-duplicate-${row.serviceId}`} class={helpClass}>
								{m.till_item_duplicate({}, options)}
							</p>
						{/if}
					</div>
					<TextField
						label={m.till_item_price({}, options)}
						size="lg"
						inputmode="decimal"
						autocomplete="off"
						maxlength={TILL_ITEM_AMOUNT_LENGTH}
						placeholder={m.till_items_price_on_receipt({}, options)}
						placeholderAtRest
						error={problems.price ? m.till_item_price_error({}, options) : undefined}
						bind:value={() => row.price, (next: string) => page.typePrice(row.serviceId, next)}
						oninput={keepTyped(tillItemAmountTyped)}
						data-testid={`till-from-services-price-${row.serviceId}`}
					/>
				</div>
			{/if}
			<TextButton
				label={row.open
					? m.till_from_services_done({}, options)
					: m.till_from_services_change({}, options)}
				tone="foreground"
				underline
				textClass="text-body-sm underline-offset-3"
				aria-expanded={row.open}
				onclick={() => page.edit(row.serviceId)}
				data-testid={`till-from-services-edit-${row.serviceId}`}
			/>
		</div>
	{/if}
{/snippet}

{#snippet profileAction()}
	<!-- 🔴 D-W61-94 (`till.js` `MS.none`): «Υπηρεσίες και τιμές» — screen 83 of the profile, a page of its own. -->
	<Button
		tone="outline"
		radius="full"
		hover={false}
		label={m.doctor_my_profile_section_services({}, options)}
		href={links.profileServices}
		textClass="text-body-md"
		data-testid="till-from-services-profile"
	/>
{/snippet}

<!-- 🔴 Wave 6.1 · screen 106 «Από τις υπηρεσίες μου» (U-245.4, U-253, U-260, U-262; D-W61-93 … 95; `review/wave6/till.js`
     `msBody`, `msRow`, `msSheet`, `till.css` `.k-ms`; `106-from-services/shots/m-open.png`, `m-edit.png`, `m-part.png`,
     `m-err.png`, `m-done.png`, `m-nosvc.png`, `m-regzero.png`, `w-1440*.png`): the 105's frame — below 950 a page over the
     tabs with «‹» (below 744), from 950 the right column with «Είδη και τιμές» over the title, no «‹» (U-217). «Υπηρεσίες
     χωρίς είδος {ν}» and its line, ONE framed list of rows with ticks (U-112), every one chosen, each its text, «Όπως στο
     προφίλ» / «Στο προφίλ «…»» (« · εκεί {ποσό}»), its final price; under a chosen one «Αλλαγή περιγραφής ή τιμής» opening
     its two fields and «Έτοιμο»; the one VAT of all (U-253) and, under «Απαλλαγή από ΦΠΑ σε όλα» with VAT, the one reason;
     «Έχουν ήδη είδος {ν}», each row the link of its item (screen 105); «Άκυρο · Δημιουργία {ν} ειδών» (none chosen: out).
     Every word of the server and of the doctor a text node or an input's value (U-65.6); no colour under the pointer
     (U-100). -->
<StepScreen
	{...frame}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={tillFromServicesCreateLabel(page.count, locale)}
	saveDisabled={page.count === 0}
	saveLoading={page.saving}
	bar={page.view === 'ready' && page.state === 'open'}
	onCancel={() => page.cancel()}
	onSave={() => void submit()}
	testId="till-from-services"
	cancelTestId="till-from-services-cancel"
	saveTestId="till-from-services-save"
>
	{#if readOnly && note}
		<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
		<div class="mb-6 split:hidden">{@render note()}</div>
	{/if}

	{#if page.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => page.retry()}
			testId="till-from-services-error"
			actionTestId="till-from-services-retry"
		/>
	{:else if page.view === 'loading' || !page.defaults}
		<div data-testid="till-from-services-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else if page.state === 'none'}
		<!-- 🔴 D-W61-94 (`m-nosvc.png`): no service in the profile — what to do, and the profile's services page. -->
		<NoticeCard
			tone="neutral"
			title={m.till_from_services_none_title({}, options)}
			lines={[m.till_from_services_none_body({}, options)]}
			action={profileAction}
			testId="till-from-services-none"
		/>
	{:else}
		<div bind:this={body} data-testid="till-from-services-body" data-state={page.state}>
			{#if page.state === 'done'}
				<!-- 🔴 D-W61-94 (`m-done.png`, `till.js` `.a-note.ok`): every service has its item. -->
				<NoticeCard
					tone="done"
					title={m.till_from_services_done_title({}, options)}
					lines={[m.till_from_services_done_body({}, options)]}
					testId="till-from-services-done"
				/>
			{:else}
				<h3 id={freeId} class="text-body-lg font-semibold text-foreground">
					{m.till_from_services_free({}, options)}
					<span data-slot="till-from-services-count" class={countClass}>{page.rows.length}</span>
				</h3>
				<p
					data-testid="till-from-services-free-help"
					class="mt-1 text-body-sm text-muted-foreground"
				>
					{m.till_from_services_free_help({}, options)}
				</p>
				<div class="mt-3">
					<CheckRows
						labelledby={freeId}
						values={chosen}
						options={rowOptions}
						onToggle={(value) => page.toggle(value)}
						after={under}
						mutedUnchecked
						testId="till-from-services-rows"
					/>
				</div>
				<!-- 🔴 U-253 · D-W61-94 (`till.js` `msVat`, `.k-mvat`): the one VAT of every item made now, the server's. -->
				<p data-testid="till-from-services-vat" class="mt-3 px-0.5 {helpClass}">{vatText}</p>
				{#if page.causeAsked}
					<!-- 🔴 D-W61-94 (`m-regzero.png`): «Απαλλαγή από ΦΠΑ σε όλα» with VAT — ONE reason for all, never guessed. -->
					<ul data-testid="till-from-services-cause-row" class="mt-1 flex flex-col">
						<PickRow
							label={m.till_item_cause({}, options)}
							value={tillItemCauseText(page.cause, page.reference?.exemptions ?? [], locale)}
							onOpen={() => page.openCause(true)}
							testId="till-from-services-cause"
						/>
					</ul>
					{#if page.causeMissing}
						<p role="alert" data-testid="till-from-services-cause-error" class={errorClass}>
							{m.till_item_cause_missing({}, options)}
						</p>
					{/if}
				{/if}
			{/if}
			{#if page.tied.length > 0}
				<!-- 🔴 D-W61-94 (`till.js` `haveList`): the services with their item — each the link of its item (screen 105). -->
				<h3 id={tiedId} data-testid="till-from-services-tied-title" class={headingClass}>
					{m.till_from_services_have({}, options)}
					<span data-slot="till-from-services-count" class={countClass}>{page.tied.length}</span>
				</h3>
				<ul
					aria-labelledby={tiedId}
					data-testid="till-from-services-tied"
					class="mt-2 flex flex-col"
				>
					{#each page.tied as tied (tied.serviceId)}
						<Row
							description={tied.title}
							line={tied.line}
							price={tied.price ?? undefined}
							priced={tied.priced}
							href={links.item(tied.itemId)}
							testId={`till-from-services-tied-${tied.serviceId}`}
						/>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}
</StepScreen>

{#if page.causeAsked && page.reference}
	<!-- 🔴 D-W61-94 (`till.js` `msSheet`): the reasons over the page — a sheet below 744, the window from 744 — the chosen one
	     checked; a press of another closes it and holds for every item made now. -->
	<ChoiceDialog
		bind:open={() => page.causeOpen, (next) => page.openCause(next)}
		title={m.till_item_cause({}, options)}
		lead={m.till_from_services_cause_lead({}, options)}
		value={page.cause === null ? null : String(page.cause)}
		options={tillItemExemptionChoices(page.reference.exemptions)}
		closeLabel={m.booking_close({}, options)}
		onPick={(next) => page.pickCause(readTillItemCause(next, page.reference?.exemptions ?? []))}
		testId="till-from-services-cause-dialog"
	/>
{/if}
