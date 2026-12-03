<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows, type CheckRowsOption } from '$shared/ui/molecules/check-rows';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { ChoiceDialog } from '$shared/ui/templates/choice-picker';
	import { TILL_ITEM_AMOUNT_LENGTH } from '$modules/till/config';
	import { tillFromServicesLabel, tillFromServicesPrice } from '$modules/till/lib/from-services';
	import {
		readTillItemCause,
		tillItemAmountTyped,
		tillItemCauseText,
		tillItemExemptionChoices
	} from '$modules/till/lib/item-form';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import {
		tillSetupEntryVatText,
		tillSetupItemsHaveText,
		tillSetupVatText
	} from '$modules/till/lib/setup';
	import { TillItemPickRow } from '$modules/till/ui/items';
	import { useTillSetupItems, type TillSetup } from '../hooks';
	import { scrollToFirstProblem } from '../lib';
	import Frame from './frame.svelte';

	let {
		setup,
		locale,
		brand,
		tillOnly
	}: {
		setup: TillSetup;
		locale: SupportedLocale;
		brand?: Snippet;
		tillOnly: boolean;
	} = $props();

	const options = $derived({ locale });
	const step = useTillSetupItems({
		setup: () => setup,
		locale: () => locale,
		tillOnly: () => tillOnly
	});
	const servicesId = useId(undefined, 'till-setup-items-services');
	const extrasId = useId(undefined, 'till-setup-items-extras');
	const section = $derived(tillSettingsSectionLabel('items', locale));
	const helpClass = 'text-label-lg font-normal text-muted-foreground';
	const headingClass = 'text-body-lg font-semibold text-foreground';
	const errorClass = 'mt-2 text-label-lg font-medium text-danger-text';
	let body = $state<HTMLElement | null>(null);

	const serviceOptions = $derived<CheckRowsOption[]>(
		step.rows.map((row) => {
			const price = tillFromServicesPrice(row, locale);
			return {
				value: row.serviceId,
				label: tillFromServicesLabel(row),
				trailing: price?.text,
				trailingMuted: price ? !price.priced : undefined
			};
		})
	);
	const chosenServices = $derived(
		step.rows.filter((row) => row.chosen).map((row) => row.serviceId)
	);
	const extraOptions = $derived<CheckRowsOption[]>(
		step.extras.map((entry) => ({
			value: entry.code,
			label: entry.description,
			detail: entry.vatRate > 0 ? tillSetupEntryVatText(entry, locale) : undefined
		}))
	);

	/** The field keeps only what it holds (a letter typed or pasted leaves nothing behind). */
	function keepAmount(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillItemAmountTyped(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}

	/** «Επόμενο» and «Αποθήκευση και έξοδος»: the items made; `true` once stored. */
	async function commit(): Promise<boolean> {
		const stored = await step.save();
		if (!stored) await scrollToFirstProblem(body);
		return stored;
	}

	async function next() {
		if (await commit()) setup.goNext('items');
	}
</script>

<!-- 🔴 Wave 6.1 · screen 97, step 5 «Τι χρεώνετε;» (D-W61-AB, D-W61-A1, U-245.4, U-253, U-260; `setup.js` `items`, `setup.css`
     `.k-items`, `.k-eur`, `.k-chk`; `97-setup/shots/m-items.png`, `m-items-taxed.png`, `m-items-only.png`,
     `m-items-only-taxed.png`, `m-items-nosvc.png`, `w-items-1440.png`): with a profile — «Από τις υπηρεσίες του προφίλ σας»,
     one row per service without an item (U-112: rows, never tiles), all chosen, its price at the row's end; the ONE VAT
     line (U-253); «Άλλα συνηθισμένα» unticked, without a price. The till's licence alone (or no service with a price) — the
     starter items as the server makes them for the doctor (never the prototype's names, never «Τηλεϊατρική»), each with its
     VAT under it and «Τιμή για {είδος}» at its end, and the line of the final price. Every word a text node (U-65.6). -->
<Frame
	{setup}
	{locale}
	{brand}
	step="items"
	title={m.till_setup_items_title({}, options)}
	subtitle={step.kind === 'starter'
		? m.till_setup_items_starter_lead({}, options)
		: m.till_setup_items_services_lead({}, options)}
	next={{ disabled: !step.ready, loading: step.saving, onClick: () => void next() }}
	commit={step.ready ? commit : undefined}
	testId="till-setup-items"
>
	<div bind:this={body} data-testid="till-setup-items-body" data-kind={step.kind ?? undefined}>
		{#if step.view === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => step.retry()}
				testId="till-setup-items-error"
				actionTestId="till-setup-items-retry"
			/>
		{:else if step.view === 'loading'}
			<div aria-busy="true" class="grid gap-3" data-testid="till-setup-items-wait">
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
			</div>
		{:else}
			{#if step.have > 0}
				<!-- 🔴 D-W61-AB: «υπάρχοντα είδη ⇒ το βήμα το λέει και προχωρά». -->
				<NoticeCard
					tone="done"
					icon="checkmark"
					title={tillSetupItemsHaveText(step.have, locale)}
					lines={[m.till_setup_items_have_line({ section }, options)]}
					testId="till-setup-items-have"
					class="mb-5"
				/>
			{/if}
			{#if step.kind === 'services'}
				<section data-testid="till-setup-items-services">
					<h2 id={servicesId} class={headingClass}>
						{m.till_setup_items_from_profile({}, options)}
					</h2>
					{#if step.defaults}
						<p data-testid="till-setup-items-vat" class={['mt-1 mb-3', helpClass]}>
							{tillSetupVatText(step.defaults, step.reference, locale)}
						</p>
					{/if}
					{#if step.rows.length > 0}
						<CheckRows
							labelledby={servicesId}
							values={chosenServices}
							options={serviceOptions}
							onToggle={(value) => step.toggleService(value)}
							mutedUnchecked
							testId="till-setup-items-rows"
						/>
					{:else}
						<NoticeCard
							tone="done"
							title={m.till_from_services_done_title({}, options)}
							lines={[m.till_from_services_done_body({}, options)]}
							testId="till-setup-items-all-tied"
						/>
					{/if}
					{#if step.causeAsked && step.rows.length > 0}
						<!-- 🔴 D-W61-94 (the 106's): «Απαλλαγή από ΦΠΑ σε όλα» with VAT — ONE reason for all, never guessed. -->
						<ul data-testid="till-setup-items-cause-row" class="mt-1 flex flex-col">
							<TillItemPickRow
								label={m.till_item_cause({}, options)}
								value={tillItemCauseText(step.cause, step.reference?.exemptions ?? [], locale)}
								onOpen={() => step.openCause(true)}
								testId="till-setup-items-cause"
							/>
						</ul>
						{#if step.causeMissing}
							<p role="alert" data-testid="till-setup-items-cause-error" class={errorClass}>
								{m.till_item_cause_missing({}, options)}
							</p>
						{/if}
					{/if}
				</section>
				{#if step.extras.length > 0}
					<section data-testid="till-setup-items-extras" class="mt-6">
						<h2 id={extrasId} class={headingClass}>{m.till_setup_items_extra({}, options)}</h2>
						<p class={['mt-1 mb-3', helpClass]}>
							{m.till_setup_items_extra_line({ section }, options)}
						</p>
						<CheckRows
							labelledby={extrasId}
							values={step.extrasChosen}
							options={extraOptions}
							onToggle={(value) => {
								const entry = step.extras.find((known) => known.code === value);
								if (entry) step.toggleExtra(entry.code);
							}}
							testId="till-setup-items-extra-rows"
						/>
					</section>
				{/if}
			{:else}
				<ul class="flex flex-col border-t border-line" data-testid="till-setup-items-starter">
					{#each step.catalogue as entry (entry.code)}
						{@const wrong = step.priceProblems.includes(entry.code)}
						<li
							class="flex min-h-row-lg flex-col justify-center border-b border-line py-2.5"
							data-testid={`till-setup-items-entry-${entry.code}`}
						>
							<div class="flex flex-row items-center gap-3.5">
								<span class="flex min-w-0 flex-1 flex-col">
									<span class="text-body-md font-medium text-foreground">{entry.description}</span>
									<span class="text-label-lg text-muted-foreground"
										>{tillSetupEntryVatText(entry, locale)}</span
									>
								</span>
								<label
									class={cn(
										'flex w-price-min-w shrink-0 flex-row items-center gap-1.5 rounded-md border border-input px-3 focus-within:border-foreground',
										wrong && 'border-danger-text'
									)}
								>
									<input
										type="text"
										inputmode="decimal"
										autocomplete="off"
										spellcheck="false"
										placeholder="0"
										maxlength={TILL_ITEM_AMOUNT_LENGTH}
										aria-label={m.till_setup_items_price_label(
											{ item: entry.description },
											options
										)}
										aria-invalid={wrong ? 'true' : undefined}
										value={step.prices[entry.code] ?? ''}
										readonly={step.saving}
										oninput={(event) => {
											keepAmount(event);
											step.typePrice(entry.code, event.currentTarget.value);
										}}
										data-testid={`till-setup-items-price-${entry.code}`}
										class="min-h-touch w-full min-w-touch border-0 bg-transparent p-0 text-end text-body-lg text-foreground tabular-nums outline-none placeholder:text-muted-foreground"
									/>
									<span aria-hidden="true" class="text-body-md text-muted-foreground"
										>{m.doctor_onboarding_price_currency({}, options)}</span
									>
								</label>
							</div>
							{#if wrong}
								<p role="alert" class={errorClass}>{m.till_item_price_error({}, options)}</p>
							{/if}
						</li>
					{/each}
				</ul>
				<p data-testid="till-setup-items-foot" class={['mt-3.5', helpClass]}>
					{m.till_setup_items_starter_foot({}, options)}
				</p>
			{/if}
		{/if}
		{#if step.failure}
			<p
				role="alert"
				data-testid="till-setup-items-failure"
				class="mt-3 text-label-lg font-medium text-danger-text"
			>
				{step.failure}
			</p>
		{/if}
	</div>
</Frame>

{#if step.causeAsked && step.reference}
	<!-- 🔴 D-W61-94 (the 106's `msSheet`): the reasons over the page — a sheet below 744, the window from 744. -->
	<ChoiceDialog
		bind:open={() => step.causeOpen, (next) => step.openCause(next)}
		title={m.till_item_cause({}, options)}
		lead={m.till_from_services_cause_lead({}, options)}
		value={step.cause === null ? null : String(step.cause)}
		options={tillItemExemptionChoices(step.reference.exemptions)}
		closeLabel={m.booking_close({}, options)}
		onPick={(next) => step.pickCause(readTillItemCause(next, step.reference?.exemptions ?? []))}
		testId="till-setup-items-cause-dialog"
	/>
{/if}
