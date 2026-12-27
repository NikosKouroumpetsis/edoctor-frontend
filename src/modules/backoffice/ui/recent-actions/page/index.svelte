<script lang="ts">
	import type { Pathname } from '$app/types';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '$paraglide/messages.js';
	import { localizeHref } from '$paraglide/runtime';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { getPageLocale } from '$shared/preferences/i18n/page-locale';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { ListRow } from '$shared/ui/molecules/list-row';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { StaffHistoryEntry } from '$modules/backoffice/api/history';
	import {
		staffHistoryActorName,
		staffHistoryMoment,
		staffHistorySubject,
		staffHistoryTitle
	} from '$modules/backoffice/lib/history';
	import { historyEntryPath } from '$modules/backoffice/lib/paths';
	import Changes from '../components/changes.svelte';
	import { useRecentActions } from '../hooks';
	import type { RecentActionsProps } from '../types';

	let { doctorId, actorId, limit }: RecentActionsProps = $props();

	const locale = $derived(getPageLocale(page.url));
	const options = $derived({ locale });
	const actions = useRecentActions({
		doctorId: () => doctorId,
		actorId: () => actorId,
		limit: () => limit
	});
	const titleId = $props.id();
	const WAIT_ROWS = [0, 1, 2];

	/** Of a doctor who did it, of a member whom it was about; and when. */
	const lineOf = (entry: StaffHistoryEntry) =>
		[
			actorId && !doctorId
				? staffHistorySubject(entry, locale)
				: staffHistoryActorName(entry, locale),
			staffHistoryMoment(entry.at, actions.now, locale)
		]
			.filter(Boolean)
			.join(' · ');
	const hrefOf = (entry: StaffHistoryEntry) =>
		resolve(localizeHref(historyEntryPath(entry.id), { locale }) as Pathname);

	// A line opens its page of «Ιστορικό» one step on, so its «‹» comes back here; a new tab keeps the link.
	const steps = useHistorySteps('backofficeHistory');
	function open(entry: StaffHistoryEntry, event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(hrefOf(entry), 1);
	}
	// The support has no page of «Ιστορικό»: the line opens in its place, one at a time.
	let openId = $state<string | null>(null);
	const hasBody = (entry: StaffHistoryEntry) =>
		entry.changes.length > 0 || entry.unnamedChanges || entry.reason !== null;
</script>

{#snippet actionBody(entry: StaffHistoryEntry)}
	<div class="pb-4">
		{#if entry.changes.length > 0 || entry.unnamedChanges}
			<Changes {entry} {locale} />
		{/if}
		{#if entry.reason}
			<p class="mt-2 text-body-sm font-semibold text-foreground">
				{m.backoffice_history_why({}, options)}
			</p>
			<p class="text-body-sm wrap-anywhere whitespace-pre-line text-muted-foreground">
				{entry.reason}
			</p>
		{/if}
	</div>
{/snippet}

<!-- «Τελευταίες ενέργειες» of a doctor's card and of a member's (`prototype/7.1/src/bo.js` `team`, `shots/m-member.png`):
     what was done, by whom (a member's: about whom) and when, newest first, the older ones on request. Whoever reads the
     whole history goes to the action's page; the support, which does not, opens the line in its place. Draws nothing for
     whoever may not read it. Every word a text node (U-65.6). -->
{#if actions.allowed}
	<section aria-labelledby={titleId} data-testid="recent-actions" data-view={actions.view}>
		<h3 id={titleId} class="text-body-md font-semibold text-foreground">
			{m.backoffice_history_recent_title({}, options)}
		</h3>
		{#if actions.view === 'loading'}
			<div aria-busy="true" class="mt-3 grid gap-3" data-testid="recent-actions-loading">
				{#each WAIT_ROWS as wait (wait)}
					<Skeleton class="h-row w-full rounded-md" />
				{/each}
			</div>
		{:else if actions.view === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.backoffice_history_recent_failed({}, options)}
				actionLabel={m.backoffice_history_retry({}, options)}
				onAction={() => actions.retry()}
				testId="recent-actions-failed"
				actionTestId="recent-actions-retry"
			/>
		{:else if actions.view === 'denied'}
			<p class="mt-1 text-body-sm text-muted-foreground" data-testid="recent-actions-denied">
				{m.backoffice_history_denied_title({}, options)}
			</p>
		{:else if actions.view === 'empty'}
			<p class="mt-1 text-body-sm text-muted-foreground" data-testid="recent-actions-empty">
				{m.backoffice_history_recent_none({}, options)}
			</p>
		{:else}
			<ul data-testid="recent-actions-list" class="mt-1">
				{#each actions.entries as entry (entry.id)}
					<li data-id={entry.id} class="border-t border-line first:border-t-0">
						{#if actions.opensPage}
							<ListRow
								title={staffHistoryTitle(entry, locale)}
								subtitle={lineOf(entry)}
								href={hrefOf(entry)}
								onclick={(event) => open(entry, event)}
							/>
						{:else if hasBody(entry)}
							<ListRow
								title={staffHistoryTitle(entry, locale)}
								subtitle={lineOf(entry)}
								expanded={openId === entry.id}
								onToggle={() => (openId = openId === entry.id ? null : entry.id)}
							>
								{#snippet body()}{@render actionBody(entry)}{/snippet}
							</ListRow>
						{:else}
							<ListRow title={staffHistoryTitle(entry, locale)} subtitle={lineOf(entry)} />
						{/if}
					</li>
				{/each}
			</ul>
			{#if actions.moreFailed}
				<InlineNotice
					variant="danger"
					message={m.backoffice_history_more_failed({}, options)}
					actionLabel={m.backoffice_history_retry({}, options)}
					onAction={() => actions.loadMore()}
					testId="recent-actions-more-failed"
				/>
			{:else if actions.hasMore}
				<TextButton
					label={m.backoffice_history_recent_more({}, options)}
					tone="foreground"
					underline
					textClass="text-body-sm"
					disabled={actions.loadingMore}
					onclick={() => actions.loadMore()}
					data-testid="recent-actions-more"
				/>
			{/if}
		{/if}
	</section>
{/if}
