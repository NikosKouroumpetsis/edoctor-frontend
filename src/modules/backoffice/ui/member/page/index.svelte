<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { buildStaffDeviceRows } from '$modules/backoffice/lib/account';
	import { staffLongDay } from '$modules/backoffice/lib/format';
	import { staffPersonName, staffRoleLine } from '$modules/backoffice/lib/team';
	import DetailRow from '$modules/backoffice/ui/detail-row';
	import ReasonDialog from '$modules/backoffice/ui/reason-dialog';
	import RecentActions from '$modules/backoffice/ui/recent-actions';
	import { useStaffMember } from '../hooks';
	import type { StaffMemberProps } from '../types';

	let { locale, tenantUserId, links }: StaffMemberProps = $props();

	const options = $derived({ locale });
	const steps = useHistorySteps('backofficeTeam');
	const card = useStaffMember({
		locale: () => locale,
		tenantUserId: () => tenantUserId,
		onRemoved: () => steps.leave(links.list)
	});
	const member = $derived(card.member);
	const since = $derived(staffLongDay(member?.secondStepSince ?? null, card.now, locale));
	const devices = $derived(buildStaffDeviceRows(member?.sessions ?? [], card.now, locale));

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.list, 1);
	}
	function openRole(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(links.role, 1);
	}
	const WAIT_ROWS = [0, 1, 2];
</script>

{#snippet personGlyph()}
	<StateGlyph name="person-outline" />
{/snippet}
{#snippet lockGlyph()}
	<StateGlyph name="lock-closed-outline" />
{/snippet}
{#snippet errorGlyph()}
	<StateGlyph name="cloud-offline-outline" />
{/snippet}

<!-- 🔴 Wave 7.1 · screen 142's member (`prototype/7.1/shots/d-team.png`, `m-member.png`): below 950 a page of its own with
     «‹»; from 950 beside the list. The name and the address, then the role, the second step, the devices, the latest
     actions and «Αφαίρεση από την ομάδα», each with the one thing it does. 🔴 My own card has none of them and says why.
     Every word a text node (U-65.6). -->
<article
	data-testid="backoffice-member"
	data-state={card.state}
	data-me={member?.isMe || undefined}
	class="mx-auto w-full max-w-split-solo px-gutter-sm pt-3 pb-section-lg tablet:px-0 tablet:pt-section split:max-w-none split:p-0"
>
	<IconButton
		icon="chevron-back"
		appearance="tint"
		surface="soft"
		size="sm"
		iconSize="md"
		aria-label={m.backoffice_team_back({}, options)}
		href={links.list}
		onclick={back}
		data-testid="backoffice-member-back"
		class="mb-3 flex split:hidden"
	/>
	{#if card.state === 'ready' && member}
		<h1
			data-testid="backoffice-member-name"
			class="text-heading-md font-semibold wrap-anywhere text-foreground tablet:text-heading-lg"
		>
			{staffPersonName(member)}
		</h1>
		<p
			data-testid="backoffice-member-email"
			class="mt-1 mb-6 text-body-md wrap-anywhere text-muted-foreground"
		>
			{member.email}
		</p>
		<DetailRow
			title={m.backoffice_member_role({}, options)}
			lines={[staffRoleLine(member.role, locale)]}
			action={member.isMe
				? null
				: {
						label: m.backoffice_member_role_change({}, options),
						href: links.role,
						onclick: openRole
					}}
			testId="backoffice-member-role"
		/>
		<DetailRow
			title={m.backoffice_member_second_step({}, options)}
			lines={[
				since
					? m.backoffice_member_second_step_since({ date: since }, options)
					: m.backoffice_member_second_step_none({}, options)
			]}
			action={member.isMe || !since
				? null
				: {
						label: m.backoffice_member_second_step_reset({}, options),
						onclick: () => card.ask('reset')
					}}
			testId="backoffice-member-second-step"
		/>
		<DetailRow
			title={m.backoffice_member_devices({}, options)}
			lines={devices.length > 0
				? devices.map((device) => device.line)
				: [m.backoffice_member_devices_none({}, options)]}
			action={member.isMe || devices.length === 0
				? null
				: {
						label: m.backoffice_member_sign_out({}, options),
						disabled: card.pending !== null,
						onclick: () => void card.signOut()
					}}
			testId="backoffice-member-devices"
		/>
		<div class="border-t border-line py-5">
			<RecentActions actorId={member.tenantUserId} limit={3} />
		</div>
		<div class="border-t border-line py-5">
			{#if member.isMe}
				<p data-testid="backoffice-member-self" class="text-body-sm text-muted-foreground">
					{m.backoffice_member_self({}, options)}
				</p>
			{:else}
				<TextButton
					label={m.backoffice_member_remove({}, options)}
					tone="danger"
					underline
					textClass="text-body-sm underline-offset-3"
					onclick={() => card.ask('remove')}
					data-testid="backoffice-member-remove"
					class="-my-3.5"
				/>
			{/if}
		</div>
	{:else if card.state === 'missing'}
		<EmptyState
			titleAs="h1"
			title={m.backoffice_member_missing({}, options)}
			actionLabel={m.backoffice_member_missing_action({}, options)}
			actionHref={links.list}
			icon={personGlyph}
			class="pt-section-lg"
			testId="backoffice-member-missing"
		/>
	{:else if card.state === 'denied'}
		<EmptyState
			titleAs="h1"
			title={m.backoffice_team_denied_title({}, options)}
			description={m.backoffice_team_denied_body({}, options)}
			icon={lockGlyph}
			class="pt-section-lg"
			testId="backoffice-member-denied"
		/>
	{:else if card.state === 'failed'}
		<EmptyState
			titleAs="h1"
			title={m.backoffice_member_failed({}, options)}
			description={m.backoffice_team_failed_body({}, options)}
			actionLabel={m.backoffice_team_retry({}, options)}
			onActionPress={() => card.retry()}
			icon={errorGlyph}
			class="pt-section-lg"
			testId="backoffice-member-failed"
		/>
	{:else}
		<div
			data-testid="backoffice-member-loading"
			aria-busy="true"
			aria-label={m.backoffice_team_choose_title({}, options)}
			class="grid gap-3"
		>
			<Skeleton class="h-control-md w-1/2 rounded-md" />
			{#each WAIT_ROWS as row (row)}
				<Skeleton class="h-row-lg w-full rounded-md" />
			{/each}
		</div>
	{/if}
</article>

<ReasonDialog
	bind:open={() => card.question === 'reset', (next) => !next && card.dismiss()}
	{locale}
	title={m.backoffice_member_reset_title({}, options)}
	body={m.backoffice_member_reset_body({}, options)}
	confirmLabel={m.backoffice_member_second_step_reset({}, options)}
	reasonLabel={m.backoffice_member_reason({}, options)}
	pending={card.pending === 'reset'}
	failure={card.failure}
	onConfirm={(reason) => void card.reset(reason)}
	testId="backoffice-member-reset-dialog"
/>
<ReasonDialog
	bind:open={() => card.question === 'remove', (next) => !next && card.dismiss()}
	{locale}
	title={m.backoffice_member_remove_title({}, options)}
	body={member?.keepsAccount
		? m.backoffice_member_remove_body_keeps({}, options)
		: m.backoffice_member_remove_body({}, options)}
	confirmLabel={m.backoffice_member_remove_confirm({}, options)}
	reasonLabel={m.backoffice_member_reason({}, options)}
	pending={card.pending === 'remove'}
	failure={card.failure}
	onConfirm={(reason) => void card.remove(reason)}
	testId="backoffice-member-remove-dialog"
/>
