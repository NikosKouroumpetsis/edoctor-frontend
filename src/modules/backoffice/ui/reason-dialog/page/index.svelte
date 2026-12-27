<script lang="ts">
	import { tick } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoteField } from '$shared/ui/molecules/note-field';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { isStaffReason, STAFF_REASON_MAX_LENGTH } from '$modules/backoffice/lib/team';
	import type { ReasonDialogProps } from '../types';

	let {
		open = $bindable(false),
		locale,
		title,
		body,
		confirmLabel,
		reasonLabel = null,
		pending = false,
		failure = null,
		onConfirm,
		testId
	}: ReasonDialogProps = $props();

	const options = $derived({ locale });
	let reason = $state('');
	let missing = $state(false);
	let root = $state<HTMLDivElement | null>(null);

	// Another question starts with an empty field: the words of the last one are never sent with this one.
	$effect(() => {
		if (open) return;
		reason = '';
		missing = false;
	});

	function type(next: string) {
		reason = next.slice(0, STAFF_REASON_MAX_LENGTH);
		if (missing && isStaffReason(reason)) missing = false;
	}

	async function confirm() {
		if (pending) return;
		if (reasonLabel !== null && !isStaffReason(reason)) {
			missing = true;
			await tick();
			root?.querySelector('textarea')?.focus();
			return;
		}
		onConfirm(reason.trim());
	}

	function dismiss() {
		if (!pending) open = false;
	}
</script>

<!-- A question of the team before something that cannot be taken back (`prototype/7.1/src/bo.js` `D`, `shots/d-remove.png`)
     on the kit's `ActionDialog`: a window from 744, the sheet from below under it. With `reasonLabel` the reason is asked
     for and kept in the history (3 to 500). A press that did not go through leaves the window and the words as they are.
     Every word a text node (U-65.6). -->
<ActionDialog
	bind:open
	{title}
	wrapTitle
	closeLabel={m.common_close({}, options)}
	onDismiss={dismiss}
	{testId}
>
	<div bind:this={root}>
		<p class="mb-4 text-body-md text-muted-foreground">{body}</p>
		{#if reasonLabel !== null}
			<NoteField
				label={reasonLabel}
				labelAs="h3"
				labelLook="section"
				placeholder=""
				value={reason}
				counter={m.backoffice_team_reason_counter(
					{ count: reason.length, limit: STAFF_REASON_MAX_LENGTH },
					options
				)}
				error={missing ? m.backoffice_team_reason_required({}, options) : null}
				maxLength={STAFF_REASON_MAX_LENGTH}
				height="short"
				onInput={type}
				testId={`${testId}-reason`}
			/>
		{/if}
		{#if failure}
			<div class="mt-3">
				<InlineNotice variant="danger" message={failure} testId={`${testId}-failure`} />
			</div>
		{/if}
	</div>
	{#snippet footer()}
		<Button
			tone="outline"
			hover={false}
			label={m.backoffice_member_dialog_back({}, options)}
			disabled={pending}
			textClass="text-body-lg"
			class="flex-1"
			onclick={dismiss}
			data-testid={`${testId}-back`}
		/>
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={confirmLabel}
			loading={pending}
			textClass="text-body-lg"
			class="flex-1"
			onclick={() => void confirm()}
			data-testid={`${testId}-confirm`}
		/>
	{/snippet}
</ActionDialog>
