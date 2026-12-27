<script lang="ts">
	import { tick } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { getSessionOptional } from '$shared/state/session';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import {
		buildStaffApprovalOutcome,
		buildStaffDoctorMissing,
		isStaffDoctorApproved,
		staffApprovalLines
	} from '$modules/backoffice/lib/doctors';
	import { canRevoke } from '$modules/backoffice/lib/rights';
	import DetailRow from '$modules/backoffice/ui/detail-row';
	import ReasonDialog from '$modules/backoffice/ui/reason-dialog';
	import ApproveDialog from '../components/approve-dialog.svelte';
	import Missing from '../components/missing.svelte';
	import { useApproval } from '../hooks';
	import type { ApprovalProps } from '../types';

	let { locale, card, onRetry }: ApprovalProps = $props();

	const options = $derived({ locale });
	const session = getSessionOptional();
	const mayWithdraw = $derived(canRevoke(session?.staff?.role));
	const approved = $derived(isStaffDoctorApproved(card));
	const waits = $derived(card.approval === 'waiting' || card.approval === 'withdrawn');
	const missing = $derived(buildStaffDoctorMissing(card, locale));
	const outcome = $derived(buildStaffApprovalOutcome(card, locale));

	let root = $state<HTMLDivElement | null>(null);
	const approval = useApproval({
		doctorId: () => card.doctorId,
		locale: () => locale,
		// The button that opened the window is gone: the keyboard goes on from this section, not from the page's top.
		onDone: () => void tick().then(() => root?.focus())
	});
</script>

<!-- Wave 7.2 · screen 146 «Έγκριση»: where it stands and who decided it, «Τι λείπει» in the team's words — for a doctor
     with an approval too, since that is why a profile does not show — and the one decision that can be taken: «Έγκριση»
     (every role), or «Ανάκληση έγκρισης» with its reason (admin and semi admin; for the support it does not exist). -->
<div bind:this={root} tabindex="-1" class="outline-none">
	<DetailRow
		title={m.backoffice_approval_title({}, options)}
		lines={staffApprovalLines(card, locale)}
		action={approved && mayWithdraw
			? {
					label: m.backoffice_approval_withdraw({}, options),
					onclick: () => approval.ask('withdraw')
				}
			: null}
		testId="doctor-approval"
	>
		{#if card.readiness === null}
			<div class="mt-4">
				<InlineNotice
					variant="muted"
					message={m.backoffice_approval_missing_unread({}, options)}
					actionLabel={m.backoffice_doctors_retry({}, options)}
					onAction={onRetry}
					testId="doctor-missing-unread"
				/>
			</div>
		{:else if missing.length > 0}
			<Missing title={m.backoffice_approval_missing_title({}, options)} groups={missing} />
		{:else if waits}
			<p data-testid="doctor-missing-nothing" class="mt-4 text-body-sm text-foreground">
				{m.backoffice_approval_missing_nothing({}, options)}
			</p>
		{/if}
		{#if waits}
			<Button
				tone="contrast"
				label={m.backoffice_approval_approve({}, options)}
				textClass="text-body-md"
				onclick={() => approval.ask('approve')}
				data-testid="doctor-approval-approve"
				class="mt-4"
			/>
		{/if}
	</DetailRow>
</div>

<ApproveDialog
	open={approval.question === 'approve'}
	{locale}
	happens={outcome.happens}
	warnings={outcome.warnings}
	pending={approval.pending}
	failure={approval.failure}
	onConfirm={(note) => approval.confirm(note)}
	onDismiss={() => approval.dismiss()}
/>
<ReasonDialog
	bind:open={
		() => approval.question === 'withdraw',
		(next) => {
			if (!next) approval.dismiss();
		}
	}
	{locale}
	title={m.backoffice_approval_withdraw_title({}, options)}
	body={m.backoffice_approval_withdraw_body({}, options)}
	confirmLabel={m.backoffice_approval_withdraw_confirm({}, options)}
	reasonLabel={m.backoffice_doctor_reason({}, options)}
	pending={approval.pending}
	failure={approval.failure}
	onConfirm={(reason) => approval.confirm(reason)}
	testId="doctor-withdraw"
/>
