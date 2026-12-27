<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import {
		isStaffInvitationOpen,
		staffInvitationLine,
		staffPersonName,
		staffRoleName
	} from '$modules/backoffice/lib/team';
	import DetailRow from '$modules/backoffice/ui/detail-row';
	import ReasonDialog from '$modules/backoffice/ui/reason-dialog';
	import { useStaffInvitation } from '../hooks';
	import type { StaffInvitationProps } from '../types';

	let { locale, invitationId, links }: StaffInvitationProps = $props();

	const options = $derived({ locale });
	const steps = useHistorySteps('backofficeTeam');
	const read = useStaffInvitation({
		locale: () => locale,
		invitationId: () => invitationId,
		onCancelled: () => steps.leave(links.list)
	});
	const invitation = $derived(read.invitation);
	const open = $derived(invitation ? isStaffInvitationOpen(invitation, read.now) : false);
	const WAIT_ROWS = [0, 1];

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.list, 1);
	}
</script>

{#snippet mailGlyph()}
	<StateGlyph name="mail-outline" />
{/snippet}
{#snippet lockGlyph()}
	<StateGlyph name="lock-closed-outline" />
{/snippet}
{#snippet errorGlyph()}
	<StateGlyph name="cloud-offline-outline" />
{/snippet}

<!-- 🔴 Wave 7.1 · screen 142, an invitation that waits (`prototype/7.1/src/bo.js` `team`): the name, the address and
     whether it still waits, the role it gives, when it was sent and until when it opens with «Αποστολή ξανά», and its
     cancellation behind a question. Every word a text node (U-65.6). -->
<article
	data-testid="backoffice-invitation"
	data-state={read.view}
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
		data-testid="backoffice-invitation-back"
		class="mb-3 flex split:hidden"
	/>
	{#if read.view === 'ready' && invitation}
		<h1 class="text-heading-md font-semibold wrap-anywhere text-foreground tablet:text-heading-lg">
			{staffPersonName(invitation)}
		</h1>
		<p class="mt-1 text-body-md wrap-anywhere text-muted-foreground">{invitation.email}</p>
		<div class="mt-3 mb-6">
			<StatusPill
				pill={open
					? { label: m.backoffice_invitation_pending({}, options), tone: 'warning' }
					: { label: m.backoffice_invitation_expired({}, options), tone: 'muted' }}
				testId="backoffice-invitation-state"
			/>
		</div>
		<DetailRow
			title={m.backoffice_member_role({}, options)}
			lines={[staffRoleName(invitation.role, locale)]}
			testId="backoffice-invitation-role"
		/>
		<DetailRow
			title={m.backoffice_invitation_title({}, options)}
			lines={[staffInvitationLine(invitation, read.now, locale)]}
			action={{
				label: m.backoffice_invitation_resend({}, options),
				disabled: read.pending !== null,
				onclick: () => void read.resend()
			}}
			testId="backoffice-invitation-sent"
		/>
		<div class="border-t border-line py-5">
			<TextButton
				label={m.backoffice_invitation_cancel({}, options)}
				tone="danger"
				underline
				textClass="text-body-sm underline-offset-3"
				disabled={read.pending !== null}
				onclick={() => read.ask()}
				data-testid="backoffice-invitation-cancel"
				class="-my-3.5"
			/>
		</div>
	{:else if read.view === 'missing'}
		<EmptyState
			titleAs="h1"
			title={m.backoffice_invitation_missing({}, options)}
			actionLabel={m.backoffice_member_missing_action({}, options)}
			actionHref={links.list}
			icon={mailGlyph}
			class="pt-section-lg"
			testId="backoffice-invitation-missing"
		/>
	{:else if read.view === 'denied'}
		<EmptyState
			titleAs="h1"
			title={m.backoffice_team_denied_title({}, options)}
			description={m.backoffice_team_denied_body({}, options)}
			icon={lockGlyph}
			class="pt-section-lg"
			testId="backoffice-invitation-denied"
		/>
	{:else if read.view === 'failed'}
		<EmptyState
			titleAs="h1"
			title={m.backoffice_team_failed_title({}, options)}
			description={m.backoffice_team_failed_body({}, options)}
			actionLabel={m.backoffice_team_retry({}, options)}
			onActionPress={() => read.retry()}
			icon={errorGlyph}
			class="pt-section-lg"
			testId="backoffice-invitation-failed"
		/>
	{:else}
		<div
			data-testid="backoffice-invitation-loading"
			aria-busy="true"
			aria-label={m.backoffice_invitation_title({}, options)}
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
	bind:open={() => read.asking, (next) => !next && read.dismiss()}
	{locale}
	title={m.backoffice_invitation_cancel_title({}, options)}
	body={m.backoffice_invitation_cancel_body({}, options)}
	confirmLabel={m.backoffice_invitation_cancel({}, options)}
	pending={read.pending === 'cancel'}
	failure={read.failure}
	onConfirm={() => void read.cancel()}
	testId="backoffice-invitation-cancel-dialog"
/>
