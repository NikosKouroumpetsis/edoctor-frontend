<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		TILL_SERIES_DESCRIPTION_MAX_LENGTH,
		TILL_SERIES_NAME_MAX_LENGTH,
		TILL_SERIES_START_LENGTH
	} from '$modules/till/config';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import {
		TILL_TAX_PAGES,
		tillSeriesDefaultLine,
		tillSeriesDescriptionTyped,
		tillSeriesIssuedText,
		tillSeriesKindName,
		tillSeriesNameError,
		tillSeriesNameTyped,
		tillSeriesNextText,
		tillSeriesStartError,
		tillSeriesStartTyped,
		tillTaxCategoryOf,
		tillTaxLine,
		tillTaxTitle
	} from '$modules/till/lib/series-form';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import { useTillSeriesDetail } from '../hooks';
	import type { TillSeriesLinks } from '../types';
	import Confirm from './confirm.svelte';

	let {
		locale,
		seriesId,
		places,
		readOnly,
		links,
		note,
		onWrite
	}: {
		locale: SupportedLocale;
		seriesId: string;
		places: readonly TillOfficePlace[] | null;
		readOnly: boolean;
		links: TillSeriesLinks;
		note?: Snippet;
		onWrite?: () => void;
	} = $props();

	const options = $derived({ locale });
	const detail = useTillSeriesDetail({
		locale: () => locale,
		seriesId: () => seriesId,
		places: () => places,
		readOnly: () => readOnly,
		links: () => links,
		onWrite: () => onWrite?.()
	});
	const series = $derived(detail.series);
	const values = $derived(detail.values);
	const kindName = $derived(
		series ? (tillSeriesKindName(series.myDataType, locale) ?? series.description) : ''
	);
	const taxesId = useId(undefined, 'till-series-taxes');
	const frame = $derived({
		eyebrow: tillSettingsSectionLabel('series', locale),
		eyebrowBesideList: true,
		title: series?.code ?? tillSettingsSectionLabel('series', locale),
		subtitle:
			series && detail.officeTitle
				? m.till_series_kind_of_office({ type: kindName, office: detail.officeTitle }, options)
				: series
					? kindName
					: undefined,
		backHref: series ? links.office(series.officeId) : links.list,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-series-detail-back'
	});
	// 🔴 D-W61-2N / 6H (`till.css` `.k-se .k-oro input`): a field that reads only says its value muted.
	const fieldClass = 'read-only:text-muted-foreground';
	const noteClass = 'mt-5 text-body-sm text-muted-foreground';
	const WAIT_ROWS = [0, 1, 2];
	// The help under the last field (`till.js` `seBody`): why the name and the kind locked, or that the kind never changes.
	const lockHelp = $derived(
		!series
			? undefined
			: series.issuedCount > 0
				? readOnly
					? undefined
					: m.till_series_locked_help({}, options)
				: m.till_series_kind_help({}, options)
	);

	/** The field keeps only what it holds (a letter or a control character typed or pasted leaves nothing behind). */
	function keepTyped(keep: (raw: string) => string) {
		return (event: Event & { currentTarget: HTMLInputElement }) => {
			const kept = keep(event.currentTarget.value);
			if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
		};
	}
</script>

<!-- 🔴 Wave 6.1 · screen 103, ONE series (U-251, U-255, U-259; D-W61-6C, 6D, 6F, 6H; `review/wave6/till.js` `seBody`,
     `till.css` `.k-se`, `.k-pst`, `.k-psw`, `.k-ohq`, `.k-pdel`; `103-serie/shots/m-open.png`, `m-apy.png`, `m-unused.png`,
     `m-busy.png`, `m-expired.png`, `w-1440.png`): the 5.3 form — below 950 a page over the tabs with «‹» (below 744; with an
     ended licence inside them), from 950 the right column with «Σειρές παραστατικών» over the title, no «‹» (U-217). Its
     code, «{είδος} · {ιατρείο}»; the card of what it issued and its next number («Περιμένει μια πληρωμή με κάρτα.» first
     while one waits); «Όνομα σειράς» (locked once it issued), «Περιγραφή», «Είδος παραστατικού · myDATA …» (never
     changes), «Ξεκινά από τον αριθμό» while it issued nothing, and why; «Προεπιλογή σε αυτό το ιατρείο» or that it is the
     only one of its kind (U-251); the two taxes of an invoice (2.1); «Αρχειοθέτηση σειράς» / «Διαγραφή σειράς» underlined
     (U-255), or the note of a card payment that waits; «Άκυρο · Αποθήκευση» lit by a change. Every value a text node or an
     input's value (U-65.6); no colour under the pointer (U-100). -->
<StepScreen
	{...frame}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveDisabled={!detail.changed || detail.problems?.name === 'taken'}
	saveLoading={detail.saving}
	bar={!readOnly && detail.view === 'ready'}
	onCancel={() => detail.cancel()}
	onSave={() => void detail.save()}
	testId="till-series-detail"
	cancelTestId="till-series-detail-cancel"
	saveTestId="till-series-detail-save"
>
	{#if readOnly && note}
		<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
		<div class="mb-6 split:hidden">{@render note()}</div>
	{/if}

	{#if detail.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => detail.retry()}
			testId="till-series-detail-error"
			actionTestId="till-series-detail-retry"
		/>
	{:else if detail.view === 'loading' || !series || !values}
		<div data-testid="till-series-detail-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else}
		<!-- 🔴 D-W61-6C (`till.css` `.k-pst`): what the series issued and the number its next document takes. -->
		<NoticeCard
			tone="neutral"
			icon="receipt-text-outline"
			title={tillSeriesIssuedText(series.issuedCount, locale)}
			lines={[tillSeriesNextText(series, locale)]}
			testId="till-series-status"
		/>

		<div
			data-testid="till-series-detail-fields"
			data-open={detail.open || undefined}
			class="mt-5 flex flex-col gap-4"
		>
			<TextField
				label={m.till_series_name({}, options)}
				size="lg"
				autocomplete="off"
				spellcheck={false}
				maxlength={TILL_SERIES_NAME_MAX_LENGTH}
				readonly={readOnly || !detail.open}
				tabindex={readOnly || !detail.open ? -1 : undefined}
				error={tillSeriesNameError(detail.problems?.name ?? null, locale)}
				inputClass={fieldClass}
				bind:value={() => values.name, (next: string) => detail.typeName(next)}
				oninput={keepTyped(tillSeriesNameTyped)}
				data-testid="till-series-name"
			/>
			<TextField
				label={m.doctor_service_description_label({}, options)}
				size="lg"
				autocomplete="off"
				maxlength={TILL_SERIES_DESCRIPTION_MAX_LENGTH}
				placeholder={kindName}
				placeholderAtRest
				readonly={readOnly}
				inputClass={fieldClass}
				bind:value={() => values.description, (next: string) => detail.typeDescription(next)}
				oninput={keepTyped(tillSeriesDescriptionTyped)}
				data-testid="till-series-description"
			/>
			<TextField
				label={m.till_series_kind_code({ code: series.myDataType }, options)}
				size="lg"
				value={kindName}
				readonly
				aria-readonly="true"
				tabindex={-1}
				inputClass={fieldClass}
				helperText={detail.open ? undefined : lockHelp}
				data-testid="till-series-kind"
			/>
			{#if detail.open}
				<TextField
					label={m.till_series_start_from({}, options)}
					size="lg"
					inputmode="numeric"
					autocomplete="off"
					maxlength={TILL_SERIES_START_LENGTH}
					readonly={readOnly}
					error={tillSeriesStartError(detail.problems?.start ?? null, locale)}
					helperText={lockHelp}
					inputClass={fieldClass}
					bind:value={() => values.start, (next: string) => detail.typeStart(next)}
					oninput={keepTyped(tillSeriesStartTyped)}
					data-testid="till-series-start-number"
				/>
			{/if}
		</div>

		{#if !series.isOnlyOfKind}
			<!-- 🔴 U-251 (`till.css` `.k-psw`): a line over and under the switch, its title and what it means. -->
			<div class="mt-5 border-t border-line">
				<SwitchCard
					title={m.till_series_default_here({}, options)}
					line={tillSeriesDefaultLine(series.myDataType, locale)}
					checked={values.isDefault}
					disabled={readOnly}
					look="row"
					onChange={() => detail.toggleDefault()}
					testId="till-series-default"
				/>
			</div>
		{:else}
			<p data-testid="till-series-only" class={noteClass}>
				{m.till_series_only_kind({}, options)}
			</p>
		{/if}

		{#if series.isTaxFee}
			<!-- 🔴 D-W61-6C (`till.js` `seBody` taxes): the invoice's two taxes, each its page and what it is now. -->
			<h3 id={taxesId} class="mt-6 text-body-lg font-semibold text-foreground">
				{m.till_series_taxes({}, options)}
			</h3>
			<p class="text-body-sm text-muted-foreground">{m.till_series_taxes_hint({}, options)}</p>
			<ul aria-labelledby={taxesId} data-testid="till-series-taxes" class="mt-2 flex flex-col">
				{#each TILL_TAX_PAGES as page (page)}
					{@const rule =
						detail.taxes?.find((entry) => entry.category === tillTaxCategoryOf(page)) ?? null}
					{#snippet taxWords()}
						<span class="flex min-w-0 flex-1 flex-col">
							<span class="text-body-lg text-foreground">{tillTaxTitle(page, locale)}</span>
							<span data-slot="till-series-tax-line" class="text-body-sm text-muted-foreground"
								>{detail.taxes ? tillTaxLine(rule, locale) : ''}</span
							>
						</span>
					{/snippet}
					<li data-testid={`till-series-tax-${page}`}>
						{#if readOnly}
							<!-- 🔴 D-W61-6H: shown, never opened — no press, no «›» (D-W61-5F's way). -->
							<div
								data-readonly=""
								class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start"
							>
								{@render taxWords()}
							</div>
						{:else}
							<!-- The tax's address, already resolved by the screen in the page's language. -->
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={links.tax(series.id, page)}
								data-slot="till-series-tax-link"
								class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
							>
								{@render taxWords()}
								<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if !readOnly}
			{#if series.busy}
				<!-- 🔴 D-W61-6C: while a card payment holds one of its numbers it stays (`SERIES_BUSY`). -->
				<p data-testid="till-series-busy" class={noteClass}>
					{m.till_series_busy_note({}, options)}
				</p>
			{:else}
				<!-- 🔴 U-255.1: underlined, in the colour of 87's «Διαγραφή» (100's «Αφαίρεση ταμείου»); U-255.2: the window first. -->
				<div class="mt-5">
					<TextButton
						label={series.issuedCount > 0
							? m.till_series_archive({}, options)
							: m.till_series_delete({}, options)}
						tone="accent"
						underline
						textClass="text-body-md underline-offset-3"
						onclick={() => detail.ask(true)}
						data-testid="till-series-remove"
					/>
				</div>
			{/if}
		{/if}

		{#if detail.failure}
			<p
				role="alert"
				data-testid="till-series-detail-failure"
				class="mt-3 text-label-lg font-medium text-danger-text"
			>
				{detail.failure}
			</p>
		{/if}
	{/if}
</StepScreen>

{#if !readOnly}
	<Confirm {locale} {detail} />
{/if}
