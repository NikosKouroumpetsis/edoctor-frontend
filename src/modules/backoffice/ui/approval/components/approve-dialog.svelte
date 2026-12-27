<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { BulletList } from '$shared/ui/molecules/bullet-list';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoteField } from '$shared/ui/molecules/note-field';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { isStaffReason, STAFF_REASON_MAX_LENGTH } from '$modules/backoffice/lib/team';

	let {
		open,
		locale,
		happens,
		warnings,
		pending,
		failure,
		onConfirm,
		onDismiss
	}: {
		open: boolean;
		locale: SupportedLocale;
		/** What the approval does at once. */
		happens: string[];
		/** What will not work until what is missing is filled in; none when nothing is. */
		warnings: string[];
		pending: boolean;
		failure: string | null;
		onConfirm: (note: string) => void;
		onDismiss: () => void;
	} = $props();

	const options = $derived({ locale });
	let note = $state('');
	let short = $state(false);

	// Another doctor's approval starts with an empty note.
	$effect(() => {
		if (open) return;
		note = '';
		short = false;
	});

	function type(next: string) {
		note = next.slice(0, STAFF_REASON_MAX_LENGTH);
		if (short && (isStaffReason(note) || !note.trim())) short = false;
	}

	// The note is kept in the history, with the bounds of a reason: none at all, or one that says something.
	function confirm() {
		if (note.trim() && !isStaffReason(note)) {
			short = true;
			return;
		}
		onConfirm(note);
	}
</script>

<!-- «Έγκριση γιατρού;»: what follows, a clear warning when something is still missing (the server approves all the same),
     and a note the team may leave. A press that did not go through leaves the window and the note. Every word a text node
     (U-65.6). -->
<ActionDialog
	{open}
	title={m.backoffice_approval_dialog_title({}, options)}
	closeLabel={m.common_close({}, options)}
	{onDismiss}
	testId="doctor-approve"
>
	<div data-testid="doctor-approve-happens">
		<BulletList items={happens} class="mt-0 text-body-md" />
	</div>
	{#if warnings.length > 0}
		<NoticeCard
			tone="warm"
			icon="alert-circle-outline"
			title={m.backoffice_approval_dialog_missing_title({}, options)}
			lines={warnings}
			testId="doctor-approve-warning"
			class="mt-4"
		/>
	{/if}
	<div class="mt-5">
		<NoteField
			label={m.backoffice_approval_dialog_note({}, options)}
			labelAs="h3"
			labelLook="section"
			placeholder={m.backoffice_approval_dialog_note_placeholder({}, options)}
			value={note}
			counter={m.backoffice_team_reason_counter(
				{ count: note.length, limit: STAFF_REASON_MAX_LENGTH },
				options
			)}
			error={short ? m.backoffice_approval_dialog_note_short({}, options) : null}
			maxLength={STAFF_REASON_MAX_LENGTH}
			height="short"
			onInput={type}
			testId="doctor-approve-note"
		/>
	</div>
	{#if failure}
		<div class="mt-3">
			<InlineNotice variant="danger" message={failure} testId="doctor-approve-failure" />
		</div>
	{/if}
	{#snippet footer()}
		<Button
			tone="outline"
			hover={false}
			label={m.backoffice_member_dialog_back({}, options)}
			disabled={pending}
			textClass="text-body-lg"
			class="flex-1"
			onclick={onDismiss}
			data-testid="doctor-approve-back"
		/>
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={m.backoffice_approval_approve({}, options)}
			loading={pending}
			textClass="text-body-lg"
			class="flex-1"
			onclick={confirm}
			data-testid="doctor-approve-confirm"
		/>
	{/snippet}
</ActionDialog>
