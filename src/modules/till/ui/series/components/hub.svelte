<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { ChoicePicker } from '$shared/ui/templates/choice-picker';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import PlusIcon from '~icons/lucide/plus';
	import { useTillSeries } from '../hooks';
	import type { TillSeriesProps } from '../types';
	import List from './list.svelte';

	let {
		locale,
		officeId,
		places,
		placesFailed,
		onRetryPlaces,
		readOnly,
		links,
		note,
		onWrite
	}: Omit<TillSeriesProps, 'page'> = $props();

	const options = $derived({ locale });
	const title = $derived(tillSettingsSectionLabel('series', locale));
	const titleId = useId(undefined, 'till-series-title');
	const series = useTillSeries({
		locale: () => locale,
		officeId: () => officeId,
		places: () => places,
		placesFailed: () => placesFailed,
		readOnly: () => readOnly,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces(),
		onWrite: () => onWrite?.()
	});
	const WAIT_ROWS = [0, 1, 2];
	const buttonText = 'text-body-md';
</script>

{#snippet clinic()}
	<HouseCross class="icon-md" />
{/snippet}

{#snippet toOffices()}
	<Button
		tone="outline"
		radius="full"
		hover={false}
		label={m.till_settings_offices({}, options)}
		href={links.offices}
		textClass={buttonText}
		data-testid="till-series-to-offices"
	/>
{/snippet}

{#snippet plus()}
	<PlusIcon class="icon-sm" />
{/snippet}

{#snippet bootstrap()}
	<!-- `till.css` `.k-pbtns`: the six basic series, or (🔴 D-W61-6A) only the one needed — «Νέα σειρά» beside it, light. -->
	<div class="flex flex-row flex-wrap gap-x-2.5 gap-y-3">
		<Button
			tone="contrast"
			bordered={false}
			radius="full"
			hover={false}
			label={m.till_series_bootstrap({}, options)}
			loading={series.bootstrapping}
			onclick={() => void series.bootstrap()}
			textClass={buttonText}
			data-testid="till-series-bootstrap"
		/>
		{#if series.office}
			<Button
				tone="outline"
				radius="full"
				hover={false}
				label={m.till_series_new({}, options)}
				href={links.newSeries(series.office.id)}
				textClass={buttonText}
				data-testid="till-series-new"
			/>
		{/if}
	</div>
{/snippet}

{#snippet newSeries()}
	{#if series.office}
		<!-- 🔴 D-W61-6A (`till.js` `.w-arnew`): «+ Νέα σειρά», dark, under the groups — a page of its own (U-102). -->
		<Button
			tone="contrast"
			bordered={false}
			radius="full"
			hover={false}
			leading={plus}
			label={m.till_series_new({}, options)}
			href={links.newSeries(series.office.id)}
			textClass="text-body-md"
			class="mt-4"
			data-testid="till-series-new"
		/>
	{/if}
{/snippet}

<!-- 🔴 Wave 6.1 · screen 102 «Σειρές παραστατικών» (U-251, U-258; D-W61-59 … 5F, 6A; `review/wave6/till.js` `srBody`, `till.css`
     `.k-sr`, `.k-rnote`, `sw.css` `.w-hrpick`; `102-series/shots/m-multi.png`, `m-one.png`, `m-pick.png`, `m-empty.png`,
     `m-notill.png`, `m-expired.png`, `w-1440*.png`): the fourth section of «Ρυθμίσεις ταμείου», the first of its second
     group — below 950 a page of its own with «‹» to the list and the tabs (its address is the section's), from 950 the
     right column, no «‹» (U-217). The title and its line (two offices or more: what each has; one: what series are), 🔴
     D-W61-5F the note of an ended licence, 🔴 D-W61-5A with two offices or more the box «Ιατρείο» (screen 89's, shared),
     then the office's series — or that it has no till (D-W61-5A, «Έδρα και ιατρεία»), or no series yet («Δημιουργία βασικών
     σειρών» and, 🔴 D-W61-6A, «Νέα σειρά» beside it, not with an ended licence). Each series opens its page (screen 103);
     «+ Νέα σειρά» under the groups. Every word of the server a text node (U-65.6). -->
<section
	aria-labelledby={titleId}
	data-testid="till-series"
	data-view={series.view}
	data-office={series.office?.id}
	data-readonly={readOnly || undefined}
	class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
>
	<div class="mx-auto w-full max-w-form split:max-w-none">
		<IconButton
			icon="chevron-back"
			appearance="tint"
			surface="soft"
			size="sm"
			iconSize="md"
			aria-label={m.doctor_my_profile_back({}, options)}
			href={links.settings}
			data-testid="till-series-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{title}
		</h2>
		<p data-testid="till-series-lead" class="text-body-md text-muted-foreground">
			{series.many ? m.till_series_lead_many({}, options) : m.till_series_lead_one({}, options)}
		</p>
		{#if readOnly && note}
			<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
			<div class="mt-4 split:hidden">{@render note()}</div>
		{/if}

		{#if series.view === 'failed'}
			<div class="mt-4">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => series.retry()}
					testId="till-series-error"
					actionTestId="till-series-retry"
				/>
			</div>
		{:else if series.view === 'loading'}
			<div
				data-testid="till-series-loading"
				aria-busy="true"
				aria-labelledby={titleId}
				class="mt-4 grid gap-3"
			>
				{#each WAIT_ROWS as wait (wait)}
					<div aria-hidden="true">
						<Skeleton class="h-row w-full rounded-md" />
					</div>
				{/each}
			</div>
		{:else}
			{#if series.many && series.office}
				<!-- 🔴 D-W61-5A: screen 89's box and its window, shared — every office of the doctor's, the one shown chosen. -->
				<ChoicePicker
					label={m.doctor_hours_office({}, options)}
					value={series.office.id}
					options={series.officeChoices}
					closeLabel={m.booking_close({}, options)}
					icon={clinic}
					onPick={(id) => series.pickOffice(id)}
					testId="till-series-office"
					dialogTestId="till-series-offices"
					class="mt-4"
				/>
			{/if}
			{#if series.view === 'no-till'}
				<!-- 🔴 D-W61-5A (`till.js` `.a-note.plain.k-rnote`): an office without a till — its series come with one. -->
				<NoticeCard
					tone="neutral"
					title={m.till_series_no_till_title({}, options)}
					lines={[m.till_series_no_till_body({}, options)]}
					action={toOffices}
					testId="till-series-no-till"
					class="mt-4"
				/>
			{:else if series.view === 'empty'}
				<!-- 🔴 D-W61-5E (`till.js` `.a-note.k-rnote`): a till without series — the six basic ones with one press. -->
				<NoticeCard
					tone="warm"
					title={m.till_series_empty_title({}, options)}
					lines={[m.till_series_empty_body({}, options)]}
					action={readOnly ? undefined : bootstrap}
					testId="till-series-empty"
					class="mt-4"
				/>
			{:else}
				{#key series.office?.id}
					<List
						{locale}
						{series}
						{readOnly}
						seriesHref={links.series}
						newSeries={readOnly ? undefined : newSeries}
					/>
				{/key}
			{/if}
		{/if}
	</div>
</section>
