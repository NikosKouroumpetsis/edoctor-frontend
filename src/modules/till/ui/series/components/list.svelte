<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ChoiceDialog } from '$shared/ui/templates/choice-picker';
	import {
		tillSeriesArchivedLine,
		tillSeriesGroups,
		tillSeriesName,
		tillSeriesNextLine,
		tillSeriesStart,
		tillSeriesStartChoices,
		tillSeriesTagText,
		tillSeriesTags
	} from '$modules/till/lib/series';
	import type { TillSeries } from '../hooks';
	import Row from './row.svelte';

	let {
		locale,
		series,
		readOnly,
		seriesHref,
		newSeries
	}: {
		locale: SupportedLocale;
		series: TillSeries;
		readOnly: boolean;
		/** 🔴 D-W61-6A: the page of one series (screen 103) — with an ended licence too, to read it. */
		seriesHref: (seriesId: string) => string;
		/** 🔴 D-W61-6A: «+ Νέα σειρά» under the groups (none with an ended licence). */
		newSeries?: Snippet;
	} = $props();

	const options = $derived({ locale });
	const archivedId = useId(undefined, 'till-series-archived');
	const list = $derived(series.series);
	const groups = $derived(tillSeriesGroups(list, locale));
	const start = $derived(tillSeriesStart(list));
	const choices = $derived(
		tillSeriesStartChoices(list).map((entry) => ({
			value: entry.id,
			label: entry.code,
			detail: entry.description
		}))
	);
	const archived = $derived(series.archived);
	const rowClass =
		'flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70';
</script>

{#snippet startWords()}
	<span class="grid size-6 shrink-0 place-items-center">
		<Ionicon name="receipt-text-plus-outline" class="icon-lg" />
	</span>
	<span class="flex min-w-0 flex-1 flex-col">
		<span class="text-body-lg text-foreground">{m.till_series_start({}, options)}</span>
		{#if start}
			<span
				data-slot="till-series-start-line"
				class="text-body-sm break-words text-muted-foreground">{tillSeriesName(start)}</span
			>
		{/if}
	</span>
{/snippet}

<!-- 🔴 Wave 6.1 · screen 102, the series of an office with a till (D-W61-5B … 5F; `till.js` `srBody`, `till.css` `.k-sr`,
     `.k-rstart`, `.k-rhint`, `.k-rarch`, `.k-rold`; `102-series/shots/m-multi.png`, `m-two.png`, `m-busy.png`, `m-arch.png`,
     `w-1440.png`): «Η «Νέα απόδειξη» ανοίγει με» with its window (D-W61-5C: not with an ended licence, D-W61-5F), the three
     groups from the server's fields (D-W61-5D), «Αρχειοθετημένες (ν)» closed at the end with «Επαναφορά» (D-W61-5E), and the
     closing line. 🔴 D-W61-6A (screen 103): each series opens its page with «›», «+ Νέα σειρά» under the groups. No colour
     under the pointer (U-100). -->
{#if choices.length > 0}
	<div data-testid="till-series-start-row" class="mt-4 border-b border-line pb-2">
		{#if readOnly}
			<!-- 🔴 D-W61-5F: shown, never opened — no press, no «›». -->
			<div
				data-testid="till-series-start"
				data-readonly=""
				class="flex min-h-row flex-row items-center gap-3.5 py-2"
			>
				{@render startWords()}
			</div>
		{:else}
			<button
				type="button"
				aria-haspopup="dialog"
				onclick={() => series.askStart(true)}
				data-testid="till-series-start"
				class={rowClass}
			>
				{@render startWords()}
				<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
			</button>
		{/if}
	</div>
{/if}

{#each groups as group (group.id)}
	<h3
		data-testid={`till-series-group-${group.id}`}
		class="mt-6 mb-1 text-body-lg font-semibold text-foreground"
	>
		{group.title}
	</h3>
	<p class="text-body-sm text-muted-foreground">{group.hint}</p>
	<ul data-testid={`till-series-list-${group.id}`} class="mt-2 flex flex-col">
		{#each group.series as entry (entry.id)}
			<Row
				code={entry.code}
				description={entry.description}
				tags={tillSeriesTags(entry, list).map((tag) => tillSeriesTagText(tag, locale))}
				line={tillSeriesNextLine(entry, locale)}
				attention={entry.busy}
				href={seriesHref(entry.id)}
				testId={`till-series-row-${entry.id}`}
			/>
		{/each}
	</ul>
{/each}

{@render newSeries?.()}

{#if archived.length > 0}
	<div class="mt-5">
		<button
			type="button"
			aria-expanded={series.archivedOpen}
			aria-controls={archivedId}
			onclick={() => series.toggleArchived()}
			data-testid="till-series-archived"
			class="inline-flex min-h-touch min-w-touch flex-row items-center gap-1.5 text-body-md font-semibold text-foreground underline underline-offset-3 transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{m.till_series_archived({ count: archived.length }, options)}
			<Ionicon
				name="chevron-down"
				class={[
					'icon-md shrink-0 transition-transform duration-standard ease-standard',
					series.archivedOpen && 'rotate-180'
				]}
			/>
		</button>
	</div>
	{#if series.archivedOpen}
		<ul id={archivedId} data-testid="till-series-archived-list" class="mt-2 flex flex-col">
			{#each archived as entry (entry.id)}
				{#snippet restore()}
					{#if !readOnly}
						<!-- D-W61-5E: underlined, no window — it destroys nothing. -->
						<TextButton
							label={m.till_series_restore({}, options)}
							tone="foreground"
							underline
							textClass="text-body-sm underline-offset-3"
							disabled={series.restoring !== null}
							onclick={() => void series.restore(entry.id, entry.code)}
							data-testid={`till-series-restore-${entry.id}`}
							class="shrink-0"
						/>
					{/if}
				{/snippet}
				<Row
					code={entry.code}
					description={entry.description}
					line={tillSeriesArchivedLine(entry, locale)}
					archived
					action={restore}
					testId={`till-series-archived-${entry.id}`}
				/>
			{/each}
		</ul>
	{/if}
{/if}

<p
	data-testid="till-series-foot"
	class="mt-4 border-t border-line pt-4 text-body-sm text-muted-foreground"
>
	{m.till_series_foot({}, options)}
</p>

{#if !readOnly && choices.length > 0}
	<ChoiceDialog
		bind:open={() => series.startAsked, (next) => series.askStart(next)}
		title={m.till_series_start_title({}, options)}
		wrapTitle
		lead={m.till_series_start_lead({}, options)}
		value={series.startChoice ?? start?.id ?? null}
		options={choices}
		closeLabel={m.booking_close({}, options)}
		closeOnPick={false}
		disabled={series.starting}
		onPick={(id) => void series.start(id)}
		testId="till-series-start-dialog"
	/>
{/if}
