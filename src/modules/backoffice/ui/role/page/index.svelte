<script lang="ts">
	import { tick } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoteField } from '$shared/ui/molecules/note-field';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { FieldMessage } from '$shared/ui/primitives/field-message';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		readStaffRoleChoice,
		STAFF_REASON_MAX_LENGTH,
		staffPersonName,
		staffRoleOptions
	} from '$modules/backoffice/lib/team';
	import { useStaffRoleChange } from '../hooks';
	import type { StaffRoleProps } from '../types';

	let { locale, tenantUserId, links }: StaffRoleProps = $props();

	const options = $derived({ locale });
	const steps = useHistorySteps('backofficeTeam');
	const leave = () => steps.leave(links.member);
	const change = useStaffRoleChange({
		locale: () => locale,
		tenantUserId: () => tenantUserId,
		onSaved: leave
	});
	const member = $derived(change.member);
	const title = $derived(m.backoffice_member_role({}, options));
	const WAIT_ROWS = [0, 1, 2];
	let form = $state<HTMLDivElement | null>(null);

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		leave();
	}
	async function save() {
		await change.save();
		if (!change.reasonError || change.roleError) return;
		await tick();
		form?.querySelector('textarea')?.focus();
	}
	const frame = $derived({
		placement: 'menu' as const,
		besideList: true,
		backHref: links.member,
		onBack: back,
		backLabel: m.backoffice_team_back({}, options),
		backIcon: 'chevron-back' as const,
		onCancel: leave,
		backTestId: 'backoffice-role-back',
		testId: 'backoffice-role'
	});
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

<!-- 🔴 Wave 7.1 · screen 142 «Ρόλος» (`prototype/7.1/src/bo.js` `team` `role`): a page of its own (U-102) opened from the
     member — the three roles with what each does, the member's own chosen, and why it changes (the history keeps it).
     🔴 My own role is never mine to change: the page says so and has no form. -->
{#if change.view === 'form' && member}
	<StepScreen
		{...frame}
		{title}
		subtitle={m.backoffice_role_lead({ name: staffPersonName(member) }, options)}
		cancelLabel={m.backoffice_team_cancel({}, options)}
		saveLabel={m.backoffice_role_save({}, options)}
		saveLoading={change.saving}
		onSave={() => void save()}
		cancelTestId="backoffice-role-cancel"
		saveTestId="backoffice-role-save"
	>
		<div bind:this={form} class="flex flex-col gap-6">
			<div>
				<RadioRows
					label={title}
					value={change.role}
					options={staffRoleOptions(locale)}
					onChange={(value) => {
						const next = readStaffRoleChoice(value);
						if (next) change.choose(next);
					}}
					testId="backoffice-role-options"
				/>
				{#if change.roleError}
					<FieldMessage error={change.roleError} data-testid="backoffice-role-same" />
				{/if}
			</div>
			<NoteField
				label={m.backoffice_role_reason({}, options)}
				labelAs="h3"
				placeholder=""
				value={change.reason}
				counter={m.backoffice_team_reason_counter(
					{ count: change.reason.length, limit: STAFF_REASON_MAX_LENGTH },
					options
				)}
				error={change.reasonError}
				maxLength={STAFF_REASON_MAX_LENGTH}
				height="short"
				onInput={(next) => change.type(next)}
				testId="backoffice-role-reason"
			/>
			{#if change.failure}
				<InlineNotice variant="danger" message={change.failure} testId="backoffice-role-failure" />
			{/if}
		</div>
	</StepScreen>
{:else}
	<StepScreen {...frame} {title} cancelLabel={null} saveLabel={null} bar={false}>
		{#if change.view === 'self'}
			<p data-testid="backoffice-role-self" class="text-body-md text-muted-foreground">
				{m.backoffice_member_self({}, options)}
			</p>
		{:else if change.view === 'missing'}
			<EmptyState
				titleAs="h3"
				title={m.backoffice_member_missing({}, options)}
				actionLabel={m.backoffice_member_missing_action({}, options)}
				actionHref={links.list}
				icon={personGlyph}
				testId="backoffice-role-missing"
			/>
		{:else if change.view === 'denied'}
			<EmptyState
				titleAs="h3"
				title={m.backoffice_team_denied_title({}, options)}
				description={m.backoffice_team_denied_body({}, options)}
				icon={lockGlyph}
				testId="backoffice-role-denied"
			/>
		{:else if change.view === 'failed'}
			<EmptyState
				titleAs="h3"
				title={m.backoffice_member_failed({}, options)}
				description={m.backoffice_team_failed_body({}, options)}
				actionLabel={m.backoffice_team_retry({}, options)}
				onActionPress={() => change.retry()}
				icon={errorGlyph}
				testId="backoffice-role-failed"
			/>
		{:else}
			<div data-testid="backoffice-role-loading" aria-busy="true" class="grid gap-3">
				{#each WAIT_ROWS as row (row)}
					<Skeleton class="h-row-lg w-full rounded-md" />
				{/each}
			</div>
		{/if}
	</StepScreen>
{/if}
