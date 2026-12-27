<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { m } from '$paraglide/messages.js';
	import { breakpoints } from '$shared/design/tokens';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { cn } from '$shared/lib/utils';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { ErrorState } from '$shared/ui/molecules/error-state';
	import { PersonRows } from '$shared/ui/molecules/person-rows';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { SplitView } from '$shared/ui/templates/split-view';
	import { useStaffTeam } from '../hooks';
	import type { StaffTeamProps } from '../types';

	let { locale, address, links, pane }: StaffTeamProps = $props();

	const options = $derived({ locale });
	const team = useStaffTeam({ locale: () => locale });
	const title = $derived(m.backoffice_team_title({}, options));
	const uid = $props.id();
	const WAIT_ROWS = [0, 1, 2, 3];

	const denied = $derived(team.view === 'denied');
	const open = $derived(!denied && address.view !== 'list');
	// 🔴 U-139.1: a refusal or a failure has nothing to stand beside it, so it is one column in the middle.
	const solo = $derived(denied || (team.view === 'failed' && !open));
	const memberId = $derived(
		address.view === 'member' || address.view === 'role' ? address.tenantUserId : null
	);
	const invitationId = $derived(address.view === 'invitation' ? address.invitationId : null);
	const memberRows = $derived(team.members.map((row) => ({ ...row, href: links.member(row.id) })));
	const invitationRows = $derived(
		team.invitations.map((row) => ({ ...row, href: links.invitation(row.id) }))
	);

	// Below 950 a row opens in the list's place, one step on, so its «‹» comes back to the same scroll; from 950 it opens
	// beside the list. A new tab keeps the link's own way.
	const wide = new MediaQuery(`(min-width: ${breakpoints.split}px)`, false);
	const steps = useHistorySteps('backofficeTeam');
	function openAt(href: string, event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		if (!wide.current) {
			steps.open(href, 1);
			return;
		}
		// The screen's address, already resolved (a module knows no route).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, { reset: false });
	}

	// What opens on the right starts at its top (from 950 the column scrolls on its own).
	let paneBox = $state<HTMLDivElement | null>(null);
	const opened = $derived(`${address.view}/${memberId ?? invitationId ?? ''}`);
	$effect(() => {
		void opened;
		untrack(() => paneBox?.scrollTo?.({ top: 0 }));
	});
</script>

<svelte:head>
	<title>{title} | {m.brand_name({}, options)}</title>
</svelte:head>

{#snippet add()}
	<Ionicon name="add" class="icon-md" />
{/snippet}
{#snippet peopleGlyph()}
	<StateGlyph name="people-outline" />
{/snippet}
{#snippet lockGlyph()}
	<StateGlyph name="lock-closed-outline" />
{/snippet}
{#snippet errorGlyph()}
	<StateGlyph name="cloud-offline-outline" />
{/snippet}

<!-- 🔴 Wave 7.1 · screen 142 «Ομάδα» (`prototype/7.1/shots/d-team.png`, `t-team.png`, `m-team.png`; the doctor's
     «Πελατολόγιο» and «Μηνύματα»): the list at the left and what it opened in the middle of the rest from 950, each
     scrolling on its own; below 950 one of the two. The address says what is open, so a reload, «back» and a copied link
     agree. Only an admin reads it; the refusal itself is the server's. -->
<SplitView
	list={column}
	{open}
	{solo}
	centred
	bind:paneRef={paneBox}
	data-testid="backoffice-team-split"
>
	{#if open}
		{@render pane?.()}
	{:else if !solo}
		<EmptyState
			titleAs="h2"
			title={m.backoffice_team_choose_title({}, options)}
			description={m.backoffice_team_choose_body({}, options)}
			icon={peopleGlyph}
			class="pt-section-lg"
			testId="backoffice-team-choose"
		/>
	{/if}
</SplitView>

{#snippet count(label: string, amount: number)}
	{label}<span class="ms-1.5 font-normal text-muted-foreground">{amount}</span>
{/snippet}

{#snippet column()}
	<main
		data-testid="backoffice-team"
		data-view={team.view}
		class={cn(
			'mx-auto flex w-full max-w-content flex-col px-gutter-sm pt-3 pb-section tablet:pt-section split:max-w-none split:pb-pane-inset-lg',
			!solo && 'laptop:pl-pane-inset'
		)}
	>
		{#if denied}
			<EmptyState
				titleAs="h1"
				title={m.backoffice_team_denied_title({}, options)}
				description={m.backoffice_team_denied_body({}, options)}
				icon={lockGlyph}
				class="pt-section-lg"
				testId="backoffice-team-denied"
			/>
		{:else}
			<IconButton
				icon="chevron-back"
				appearance="tint"
				surface="soft"
				size="sm"
				iconSize="md"
				aria-label={m.backoffice_team_back({}, options)}
				href={links.menu}
				data-testid="backoffice-team-back"
				class="mb-2 tablet:hidden"
			/>
			<h1 class="text-heading-md font-semibold text-foreground tablet:text-heading-lg">{title}</h1>
			<div class="mt-4">
				<Button
					tone="contrast"
					bordered={false}
					radius="full"
					hover={false}
					leading={add}
					label={m.backoffice_team_new({}, options)}
					href={links.create}
					onclick={(event: MouseEvent) => openAt(links.create, event)}
					aria-current={address.view === 'new' ? 'page' : undefined}
					textClass="text-body-md"
					data-testid="backoffice-team-new"
				/>
			</div>
			{#if team.view === 'loading'}
				<div
					data-testid="backoffice-team-loading"
					aria-busy="true"
					aria-label={title}
					class="mt-6 grid gap-3"
				>
					{#each WAIT_ROWS as row (row)}
						<Skeleton class="h-row-lg w-full rounded-md" />
					{/each}
				</div>
			{:else if team.view === 'failed'}
				<ErrorState
					titleAs="h2"
					title={m.backoffice_team_failed_title({}, options)}
					description={m.backoffice_team_failed_body({}, options)}
					actionLabel={m.backoffice_team_retry({}, options)}
					onActionPress={() => team.retry()}
					icon={errorGlyph}
					testId="backoffice-team-failed"
				/>
			{:else}
				<h2 id={`${uid}-members`} class="mt-6 text-body-md font-semibold text-foreground">
					{@render count(m.backoffice_team_members({}, options), team.members.length)}
				</h2>
				<PersonRows
					rows={memberRows}
					look="lines"
					fillFrom="split"
					selectedId={memberId}
					onSelect={(id, event) => openAt(links.member(id), event)}
					labelledby={`${uid}-members`}
					testId="backoffice-team-members"
				/>
				{#if team.alone}
					<p class="mt-4 text-body-sm text-muted-foreground" data-testid="backoffice-team-alone">
						{m.backoffice_team_alone({}, options)}
					</p>
				{/if}
				{#if invitationRows.length > 0}
					<h2
						id={`${uid}-invitations`}
						class="mt-section text-body-md font-semibold text-foreground"
					>
						{@render count(m.backoffice_team_invitations({}, options), invitationRows.length)}
					</h2>
					<PersonRows
						rows={invitationRows}
						look="lines"
						fillFrom="split"
						selectedId={invitationId}
						onSelect={(id, event) => openAt(links.invitation(id), event)}
						labelledby={`${uid}-invitations`}
						testId="backoffice-team-invitations"
					/>
				{/if}
			{/if}
		{/if}
	</main>
{/snippet}
