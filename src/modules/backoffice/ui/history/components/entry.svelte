<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import type { StaffHistoryEntry } from '$modules/backoffice/api/history';
	import {
		staffHistoryActor,
		staffHistoryMoment,
		staffHistorySubject,
		staffHistoryTarget,
		staffHistoryTitle
	} from '$modules/backoffice/lib/history';
	import { ActionChanges } from '$modules/backoffice/ui/recent-actions';
	import type { HistoryEntryState, HistoryLinks, HistoryProps } from '../types';

	let {
		entry,
		view,
		now,
		locale,
		links,
		listHref,
		onRetry
	}: {
		entry: StaffHistoryEntry | null;
		view: HistoryEntryState;
		now: number;
		locale: HistoryProps['locale'];
		links: HistoryLinks;
		/** The list as it was left (its kind and its words). */
		listHref: string;
		onRetry: () => void;
	} = $props();

	const options = $derived({ locale });
	const subject = $derived(entry ? staffHistorySubject(entry, locale) : null);
	const target = $derived.by(() => {
		const leads = entry ? staffHistoryTarget(entry) : null;
		if (leads?.kind === 'doctor') {
			return {
				href: links.doctor(leads.doctorId),
				label: m.backoffice_history_open_doctor({}, options)
			};
		}
		return leads && links.team
			? { href: links.team, label: m.backoffice_history_open_team({}, options) }
			: null;
	});

	// «‹» goes back where the action was opened from (the list below 950, a doctor's or a member's card); opened from a link,
	// to the list in place. From 950 the list stands beside it: «‹» shows there only when something else opened it.
	const steps = useHistorySteps('backofficeHistory');
	const opened = $derived(steps.depth > 0);
	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(listHref, 1);
	}
</script>

{#snippet fact(id: string, label: string, value: string)}
	<section data-testid={`history-entry-${id}`} class="border-t border-line py-5">
		<h2 class="text-body-md font-semibold text-foreground">{label}</h2>
		<p class="mt-0.5 text-body-sm wrap-anywhere whitespace-pre-line text-muted-foreground">
			{value}
		</p>
	</section>
{/snippet}

<!-- Screen 143, one action (`prototype/7.1/src/bo.js` `history` `pane`; `shots/d-history.png`, `m-history.png`): what was
     done and about whom, «Ποιος», «Πότε», «Τι άλλαξε» (before and after), «Γιατί», and the way to the doctor or the team.
     Below 950 a page of its own with «‹»; from there beside the list, in the middle of its column (U-167). Every word a
     text node (U-65.6). -->
<article
	data-testid="history-entry"
	data-state={view}
	class="mx-auto w-full max-w-split-solo px-gutter-sm pt-3 pb-section-lg tablet:px-0 tablet:pt-section split:max-w-none split:pt-0 split:pb-0"
>
	<IconButton
		icon="chevron-back"
		appearance="tint"
		surface="soft"
		size="sm"
		iconSize="md"
		aria-label={m.backoffice_history_back({}, options)}
		href={listHref}
		onclick={back}
		data-testid="history-entry-back"
		class={opened ? 'mb-3 flex' : 'mb-3 flex split:hidden'}
	/>

	{#if view === 'ready' && entry}
		<h1 class="text-heading-md font-semibold wrap-anywhere text-foreground tablet:text-heading-lg">
			{staffHistoryTitle(entry, locale)}
		</h1>
		{#if subject}
			<p
				data-testid="history-entry-subject"
				class="mt-1 text-body-md wrap-anywhere text-muted-foreground"
			>
				{subject}
			</p>
		{/if}
		<div class="mt-5">
			{@render fact('who', m.backoffice_history_who({}, options), staffHistoryActor(entry, locale))}
			{@render fact(
				'when',
				m.backoffice_history_when({}, options),
				staffHistoryMoment(entry.at, now, locale)
			)}
			{#if entry.changes.length > 0 || entry.unnamedChanges}
				<section data-testid="history-entry-changes" class="border-t border-line py-5">
					<h2 class="mb-1 text-body-md font-semibold text-foreground">
						{m.backoffice_history_changes({}, options)}
					</h2>
					<ActionChanges {entry} {locale} />
				</section>
			{/if}
			{#if entry.reason}
				{@render fact('why', m.backoffice_history_why({}, options), entry.reason)}
			{/if}
			{#if target}
				<div class="border-t border-line pt-5">
					<Button
						tone="outline"
						radius="full"
						hover={false}
						href={target.href}
						label={target.label}
						textClass="text-body-md"
						data-testid="history-entry-open"
					/>
				</div>
			{/if}
		</div>
	{:else if view === 'missing'}
		<EmptyState
			titleAs="h1"
			title={m.backoffice_history_entry_missing_title({}, options)}
			description={m.backoffice_history_entry_missing_body({}, options)}
			actionLabel={m.backoffice_history_none_clear({}, options)}
			actionHref={links.at(null, { kind: null, q: '' })}
			class="pt-section"
			testId="history-entry-missing"
		/>
	{:else if view === 'failed'}
		<EmptyState
			titleAs="h1"
			title={m.backoffice_history_entry_failed_title({}, options)}
			description={m.backoffice_history_failed_body({}, options)}
			actionLabel={m.backoffice_history_retry({}, options)}
			onActionPress={onRetry}
			class="pt-section"
			testId="history-entry-failed"
			actionTestId="history-entry-retry"
		/>
	{:else}
		<div
			aria-busy="true"
			aria-label={m.backoffice_history_choose_title({}, options)}
			role="status"
			data-testid="history-entry-loading"
			class="grid gap-3"
		>
			<Skeleton class="h-control-md w-2/3 rounded-sm" />
			<Skeleton class="h-row w-full rounded-md" />
			<Skeleton class="h-row w-full rounded-md" />
			<Skeleton class="h-placeholder-lg w-full rounded-md" />
		</div>
	{/if}
</article>
