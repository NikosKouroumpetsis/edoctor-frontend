<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { tillAttentionGroupTitle, tillAttentionLead } from '$modules/till/lib/attention';
	import { tillLicenceNote } from '$modules/till/lib/licence';
	import Entry from '../components/entry.svelte';
	import { useTillAttention, useTillAttentionActions } from '../hooks';
	import type { TillAttentionProps } from '../types';

	let { locale, links, places }: TillAttentionProps = $props();

	const options = $derived({ locale });
	const attention = useTillAttention({ places: () => places });
	const actions = useTillAttentionActions({ locale: () => locale, links: () => links });
	const context = $derived({ now: attention.now, many: attention.many, locale });
	const lead = $derived(
		attention.view === 'list' ? tillAttentionLead(attention.total, attention.many, locale) : null
	);
	// 🔴 D-W64-67 (`docs.js` `attnPage` `.z-ro`): an ended licence — what it means here, on top.
	const expired = $derived(
		attention.readOnly ? tillLicenceNote(attention.endsAt, locale, 'attention') : null
	);

	// 🔴 D-W64-6A (D-W64-5A's way): «‹» goes back the step it came from (96, later 136), else to 96 in place.
	const steps = useHistorySteps('tillAttention');
	function onBack(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.till);
	}
</script>

<svelte:head>
	<title>{m.till_home_attention({}, options)} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet checkGlyph()}
	<StateGlyph name="checkmark" />
{/snippet}

<!-- 🔴 Wave 6.4 · screen 135 «Θέλουν προσοχή» (D-W64-61 … 6D; `review/wave6/docs.js` `attnPage`, `135-attention/shots/
     w-1440-full.png`, `w-1440-provider.png`, `w-768.png`, `w-1920.png`, `w-mweb.png`, `m-expired.png`, `m-empty.png`): 96's
     one column in the middle (720 from 744; below it the application's, the capsule under it, U-81.2) — «‹», «Θέλουν
     προσοχή» and «{ν} πράγματα σας περιμένουν, [από όλα τα ιατρεία,] το πιο επείγον πρώτο.»; an ended licence's notice; then
     the groups in their order, each with its title and count (none for «Για ενημέρωση»), each document ONCE with its ONE
     button (D-W64-67); «Όλα εντάξει» when nothing waits (D-W64-6B). Reads only, but «Αποστολή τώρα». -->
<main
	data-testid="till-attention"
	data-view={attention.view}
	aria-busy={attention.view === 'loading' || undefined}
	class="mx-auto flex w-full max-w-content flex-col px-gutter-sm pt-2 pb-section tablet:max-w-document-wide"
>
	<IconButton
		icon="chevron-back"
		appearance="tint"
		surface="soft"
		size="sm"
		iconSize="md"
		aria-label={m.payments_sale_run_back_to_till({}, options)}
		href={links.till}
		onclick={onBack}
		data-testid="till-attention-back"
		class="self-start"
	/>
	<h1 data-testid="till-attention-title" class="mt-3 text-heading-lg text-foreground">
		{m.till_home_attention({}, options)}
	</h1>
	{#if lead}
		<p data-testid="till-attention-lead" class="mt-2 text-body-md text-muted-foreground">{lead}</p>
	{/if}
	{#if expired}
		<NoticeCard
			tone="warm"
			title={expired.title}
			lines={expired.lines}
			testId="till-attention-expired"
			class="mt-4"
		/>
	{/if}

	{#if attention.view === 'failed'}
		<div class="mt-5">
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => attention.retry()}
				testId="till-attention-error"
			/>
		</div>
	{:else if attention.view === 'loading'}
		<div data-testid="till-attention-loading" aria-hidden="true" class="mt-5 grid gap-4">
			<Skeleton class="h-placeholder-xl w-full rounded-lg" />
			<Skeleton class="h-control-md w-1/2 rounded-md" />
		</div>
	{:else if attention.view === 'empty'}
		<EmptyState
			titleAs="h2"
			title={m.till_attention_empty_title({}, options)}
			description={m.till_attention_empty_body({}, options)}
			icon={checkGlyph}
			class="pt-section"
			testId="till-attention-empty"
		/>
	{:else}
		{#each attention.groups as group (group.id)}
			<section
				aria-labelledby={`till-attention-group-${group.id}-title`}
				data-testid={`till-attention-group-${group.id}`}
				class="mt-6"
			>
				<div class="flex flex-row items-center gap-2">
					<h2
						id={`till-attention-group-${group.id}-title`}
						class="text-title-sm font-semibold text-foreground"
					>
						{tillAttentionGroupTitle(group.id, locale)}
					</h2>
					{#if group.counted}
						<span
							data-testid={`till-attention-group-${group.id}-count`}
							class="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-chip px-2 text-label-lg text-foreground"
							>{group.entries.length}</span
						>
					{/if}
				</div>
				<ul class="mt-3 grid grid-cols-1 gap-3">
					{#each group.entries as entry (entry.key)}
						<Entry
							{entry}
							provider={attention.provider}
							{context}
							place="page"
							{links}
							{actions}
							{locale}
							testIdPrefix="till-attention"
						/>
					{/each}
				</ul>
			</section>
		{/each}
	{/if}
</main>
