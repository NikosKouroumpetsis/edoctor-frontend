<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TILL_SERIES_START_LENGTH } from '$modules/till/config';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import {
		tillSeriesKindHint,
		tillSeriesKindName,
		tillSeriesKindPrefix,
		tillSeriesStartTyped
	} from '$modules/till/lib/series-form';
	import {
		TILL_SETUP_CONTINUED_KINDS,
		tillSetupSeriesRows,
		type TillSetupContinuedKind,
		type TillSetupSeriesRow
	} from '$modules/till/lib/setup';
	import { useTillSetupSeries, type TillSetup } from '../hooks';
	import { scrollToFirstProblem } from '../lib';
	import Frame from './frame.svelte';

	let {
		setup,
		locale,
		brand,
		places
	}: {
		setup: TillSetup;
		locale: SupportedLocale;
		brand?: Snippet;
		/** The doctor's offices (their street names an office's block when there are more than one). */
		places: readonly TillOfficePlace[] | null;
	} = $props();

	const options = $derived({ locale });
	const step = useTillSetupSeries({ setup: () => setup, locale: () => locale });
	const many = $derived(step.officeIds.length > 1);
	let body = $state<HTMLElement | null>(null);

	const isContinued = (kind: string): kind is TillSetupContinuedKind =>
		(TILL_SETUP_CONTINUED_KINDS as readonly string[]).includes(kind);

	/** An office's street (its block's heading); its id while the offices are on their way. */
	function officeTitle(officeId: string): string {
		return places?.find((place) => place.id === officeId)?.title ?? '';
	}

	/** «ΑΠΥ-Α»: the series' own code, or the kind's prefix while the server has not made it (its letter is the server's). */
	function codeOf(row: TillSetupSeriesRow): string {
		return row.series?.code ?? tillSeriesKindPrefix(row.kind);
	}

	/** The field keeps only what it holds (a letter typed or pasted leaves nothing behind). */
	function keepDigits(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillSeriesStartTyped(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}

	/** «Επόμενο» and «Αποθήκευση και έξοδος»: the series made, the first numbers given; `true` once stored. */
	async function commit(): Promise<boolean> {
		const stored = await step.save();
		if (!stored) await scrollToFirstProblem(body);
		return stored;
	}

	async function next() {
		if (await commit()) setup.goNext('series');
	}
</script>

<!-- 🔴 D-W61-AA (`setup.css` `.k-series`, `.k-code`, `.k-num`, `.k-from`): one office's six — its code on the chip, the kind's
     name over what it is for, and at the end «από το {ν}» or, with «Συνεχίζω την αρίθμηση», «Συνεχίζει από» for the ΑΠΥ and
     the ΤΠΥ that issued nothing yet. -->
{#snippet office(officeId: string)}
	<ul class="mt-2 flex flex-col border-t border-line" data-testid={`till-setup-series-${officeId}`}>
		{#each tillSetupSeriesRows(step.series[officeId] ?? []) as row (row.kind)}
			<li class="flex min-h-row-lg flex-row items-center gap-3.5 border-b border-line py-2.5">
				<span
					class="min-w-placeholder-md shrink-0 rounded-sm bg-muted px-2 py-1 text-center text-label-lg font-semibold tabular-nums"
					>{codeOf(row)}</span
				>
				<span class="flex min-w-0 flex-1 flex-col">
					<span class="text-body-md font-medium text-foreground"
						>{tillSeriesKindName(row.kind, locale)}</span
					>
					<span class="text-label-lg text-muted-foreground"
						>{tillSeriesKindHint(row.kind, locale)}</span
					>
				</span>
				{#if step.continuing && row.numbered && isContinued(row.kind)}
					{@const kind = row.kind}
					<label
						class="flex w-choice-max-w shrink-0 flex-col rounded-md border border-input px-2.5 pt-1.5 focus-within:border-foreground"
					>
						<span aria-hidden="true" class="text-label-md text-muted-foreground"
							>{m.till_setup_series_from_label({}, options)}</span
						>
						<input
							type="text"
							inputmode="numeric"
							autocomplete="off"
							spellcheck="false"
							maxlength={TILL_SERIES_START_LENGTH}
							aria-label={m.till_setup_series_number_label({ series: codeOf(row) }, options)}
							value={step.numbers[officeId]?.[kind] ?? ''}
							readonly={step.saving}
							oninput={(event) => {
								keepDigits(event);
								step.typeNumber(officeId, kind, event.currentTarget.value);
							}}
							data-testid={`till-setup-series-number-${officeId}-${kind}`}
							class="min-h-touch w-full min-w-touch border-0 bg-transparent p-0 text-body-lg text-foreground tabular-nums outline-none"
						/>
					</label>
				{:else}
					<span class="shrink-0 text-label-lg whitespace-nowrap text-muted-foreground"
						>{m.till_setup_series_from({ number: row.series?.nextNumber ?? 1 }, options)}</span
					>
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<!-- 🔴 Wave 6.1 · screen 97, step 4 «Οι σειρές παραστατικών σας» (D-W61-AA, D-W61-A0; `setup.js` `series`, `97-setup/shots/
     m-series.png`, `m-series-num.png`, `w-series-1440.png`): the six series of each office with a till (its street over its
     block when there are more), nothing to do; «Συνεχίζω την αρίθμηση από άλλο πρόγραμμα» (a switch between two lines). -->
<Frame
	{setup}
	{locale}
	{brand}
	step="series"
	title={m.till_setup_series_title({}, options)}
	subtitle={many
		? m.till_setup_series_lead_many({}, options)
		: m.till_setup_series_lead_one({}, options)}
	next={{ disabled: !step.loaded || !step.ready, loading: step.saving, onClick: () => void next() }}
	commit={step.loaded && step.ready ? commit : undefined}
	testId="till-setup-series"
>
	<div bind:this={body}>
		{#if !step.loaded}
			<div aria-busy="true" class="grid gap-3" data-testid="till-setup-series-wait">
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
			</div>
		{:else}
			{#each step.officeIds as officeId, index (officeId)}
				{#if many}
					<h2 class={['text-body-lg font-semibold text-foreground', index > 0 ? 'mt-6' : 'mt-0']}>
						{officeTitle(officeId)}
					</h2>
				{/if}
				{@render office(officeId)}
			{/each}
			<div class="mt-5">
				<SwitchCard
					title={m.till_setup_series_continue({}, options)}
					line={m.till_setup_series_continue_line({}, options)}
					checked={step.continuing}
					disabled={step.saving}
					look="row"
					onChange={() => step.toggleContinuing()}
					testId="till-setup-series-continue"
				/>
			</div>
		{/if}
		{#if step.failure}
			<p
				role="alert"
				data-testid="till-setup-series-failure"
				class="mt-3 text-label-lg font-medium text-danger-text"
			>
				{step.failure}
			</p>
		{/if}
	</div>
</Frame>
