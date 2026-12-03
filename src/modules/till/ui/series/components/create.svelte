<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		TILL_SERIES_DESCRIPTION_MAX_LENGTH,
		TILL_SERIES_NAME_MAX_LENGTH,
		TILL_SERIES_START_LENGTH
	} from '$modules/till/config';
	import {
		tillSeriesDefaultLine,
		tillSeriesDescriptionTyped,
		tillSeriesKindChoices,
		tillSeriesKindName,
		tillSeriesNameError,
		tillSeriesNameTyped,
		tillSeriesStartError,
		tillSeriesStartTyped
	} from '$modules/till/lib/series-form';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import { useTillSeriesCreate } from '../hooks';
	import type { TillSeriesLinks } from '../types';

	let {
		locale,
		officeId,
		places,
		placesFailed,
		onRetryPlaces,
		links,
		onWrite
	}: {
		locale: SupportedLocale;
		officeId: string | null;
		places: readonly TillOfficePlace[] | null;
		placesFailed: boolean;
		onRetryPlaces: () => void;
		links: TillSeriesLinks;
		onWrite?: () => void;
	} = $props();

	const options = $derived({ locale });
	const form = useTillSeriesCreate({
		locale: () => locale,
		officeId: () => officeId,
		places: () => places,
		placesFailed: () => placesFailed,
		readOnly: () => false,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces(),
		onWrite: () => onWrite?.()
	});
	const kindsId = useId(undefined, 'till-series-kinds');
	const kinds = $derived(tillSeriesKindChoices(locale));
	const values = $derived(form.values);
	const ready = $derived(form.view === 'form');
	const frame = $derived({
		eyebrow: tillSettingsSectionLabel('series', locale),
		eyebrowBesideList: true,
		title: m.till_series_new({}, options),
		subtitle: form.office
			? m.till_series_new_lead({ office: form.office.title }, options)
			: undefined,
		backHref: form.office ? links.office(form.office.id) : links.list,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-series-create-back'
	});
	const WAIT_ROWS = [0, 1, 2];

	/** The field keeps only what it holds (a letter or a control character typed or pasted leaves nothing behind). */
	function keepTyped(keep: (raw: string) => string) {
		return (event: Event & { currentTarget: HTMLInputElement }) => {
			const kept = keep(event.currentTarget.value);
			if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
		};
	}
</script>

{#snippet toOffices()}
	<Button
		tone="outline"
		radius="full"
		hover={false}
		label={m.till_settings_offices({}, options)}
		href={links.offices}
		textClass="text-body-md"
		data-testid="till-series-create-to-offices"
	/>
{/snippet}

<!-- 🔴 Wave 6.1 · screen 103 «Νέα σειρά» (U-251, U-259; D-W61-6B, 6F; `review/wave6/till.js` `seBody` new, `till.css`
     `.k-se`, `.k-ekinds`, `.k-psw`; `103-serie/shots/m-new.png`, `m-newdup.png`, `w-1440-new.png`): the 5.3 form — below 950
     a page over the tabs with «‹» (below 744), from 950 the right column with «Σειρές παραστατικών» over the title, no «‹»
     (U-217). «Για το ιατρείο …»; the six kinds one under another (U-112), each with what it is for, its prefix and its
     myDATA code; «Όνομα σειράς» (the next free one, following the kind until written), «Περιγραφή (προαιρετικό)» with the
     kind's words at rest, «Ξεκινά από τον αριθμό» (digits only); «Προεπιλογή σε αυτό το ιατρείο» only beside another of the
     kind (U-251); «Άκυρο · Δημιουργία σειράς». Every value a text node or an input's value (U-65.6); no colour under the
     pointer (U-100). -->
<StepScreen
	{...frame}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.till_series_create({}, options)}
	saveDisabled={form.problems.name === 'taken'}
	saveLoading={form.saving}
	bar={ready}
	onCancel={() => form.cancel()}
	onSave={() => void form.create()}
	testId="till-series-create"
	cancelTestId="till-series-create-cancel"
	saveTestId="till-series-create-save"
>
	{#if form.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => form.retry()}
			testId="till-series-create-error"
			actionTestId="till-series-create-retry"
		/>
	{:else if form.view === 'loading'}
		<div data-testid="till-series-create-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else if form.view === 'no-till'}
		<!-- 🔴 D-W61-5A: an office without a till has no series to make (the 102's own note). -->
		<NoticeCard
			tone="neutral"
			title={m.till_series_no_till_title({}, options)}
			lines={[m.till_series_no_till_body({}, options)]}
			action={toOffices}
			testId="till-series-create-no-till"
		/>
	{:else}
		<h3 id={kindsId} class="text-body-lg font-semibold text-foreground">
			{m.till_series_kind_title({}, options)}
		</h3>
		<div class="mt-3">
			<RadioRows
				labelledby={kindsId}
				value={form.kind}
				options={kinds}
				frame="always"
				notePlace="under"
				onChange={(next) => form.pickKind(next)}
				testId="till-series-kinds"
			/>
		</div>

		<div data-testid="till-series-create-fields" class="mt-5 flex flex-col gap-4">
			<TextField
				label={m.till_series_name({}, options)}
				size="lg"
				autocomplete="off"
				spellcheck={false}
				maxlength={TILL_SERIES_NAME_MAX_LENGTH}
				error={tillSeriesNameError(form.problems.name, locale)}
				helperText={m.till_series_name_help({}, options)}
				bind:value={() => values.name, (next: string) => form.typeName(next)}
				oninput={keepTyped(tillSeriesNameTyped)}
				data-testid="till-series-name"
			/>
			<TextField
				label={m.till_series_description_optional({}, options)}
				size="lg"
				autocomplete="off"
				maxlength={TILL_SERIES_DESCRIPTION_MAX_LENGTH}
				placeholder={tillSeriesKindName(form.kind, locale) ?? ''}
				placeholderAtRest
				bind:value={() => values.description, (next: string) => form.typeDescription(next)}
				oninput={keepTyped(tillSeriesDescriptionTyped)}
				data-testid="till-series-description"
			/>
			<TextField
				label={m.till_series_start_from({}, options)}
				size="lg"
				inputmode="numeric"
				autocomplete="off"
				maxlength={TILL_SERIES_START_LENGTH}
				error={tillSeriesStartError(form.problems.start, locale)}
				helperText={m.till_series_start_from_help({}, options)}
				bind:value={() => values.start, (next: string) => form.typeStart(next)}
				oninput={keepTyped(tillSeriesStartTyped)}
				data-testid="till-series-start-number"
			/>
		</div>

		{#if form.defaultShown}
			<!-- 🔴 U-251 (`till.css` `.k-psw`): a line over and under the switch, its title and what it means. -->
			<div class="mt-5 border-t border-line">
				<SwitchCard
					title={m.till_series_default_here({}, options)}
					line={tillSeriesDefaultLine(form.kind, locale)}
					checked={values.isDefault}
					look="row"
					onChange={() => form.toggleDefault()}
					testId="till-series-default"
				/>
			</div>
		{/if}

		{#if form.failure}
			<p
				role="alert"
				data-testid="till-series-create-failure"
				class="mt-3 text-label-lg font-medium text-danger-text"
			>
				{form.failure}
			</p>
		{/if}
	{/if}
</StepScreen>
