<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		readStaffRoleChoice,
		STAFF_EMAIL_MAX_LENGTH,
		STAFF_NAME_MAX_LENGTH,
		staffRoleOptions
	} from '$modules/backoffice/lib/team';
	import { useStaffInvite } from '../hooks';
	import type { StaffInviteProps } from '../types';

	let { locale, links }: StaffInviteProps = $props();

	const options = $derived({ locale });
	const uid = $props.id();
	const steps = useHistorySteps('backofficeTeam');
	const leave = () => steps.leave(links.list);
	const invite = useStaffInvite({
		locale: () => locale,
		// The invitation takes the form's place, with the same steps behind it: «back» never opens the form again.
		onSent: (invitationId) => {
			// The screen's address, already resolved (a module knows no route).
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(links.invitation(invitationId), {
				replace: true,
				reset: false,
				state: page.state,
				persistState: true
			});
		}
	});
	let form = $state<HTMLDivElement | null>(null);

	async function send() {
		if (await invite.send()) return;
		await tick();
		form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
	}
	/** Enter in a field sends, as in every form; the button that is seen is the bar's. */
	function sendOnEnter(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.isComposing) return;
		event.preventDefault();
		void send();
	}
	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		leave();
	}
</script>

<!-- 🔴 Wave 7.1 · screen 142 «Νέο μέλος» (`prototype/7.1/shots/d-new.png`): a page of its own (U-102) — below 744 over the
     tabs with «Άκυρο · Αποστολή πρόσκλησης» at the bottom, from 950 beside the list. The name, the surname, the address,
     the role with what it does. The words stay whatever the server answers. -->
<StepScreen
	placement="menu"
	besideList
	backHref={links.list}
	onBack={back}
	backLabel={m.backoffice_team_back({}, options)}
	backIcon="chevron-back"
	title={m.backoffice_team_new({}, options)}
	subtitle={m.backoffice_invite_lead({}, options)}
	cancelLabel={m.backoffice_team_cancel({}, options)}
	onCancel={leave}
	saveLabel={m.backoffice_invite_send({}, options)}
	saveLoading={invite.sending}
	onSave={() => void send()}
	testId="backoffice-invite"
	backTestId="backoffice-invite-back"
	cancelTestId="backoffice-invite-cancel"
	saveTestId="backoffice-invite-send"
>
	<div bind:this={form} class="flex flex-col gap-3">
		<TextField
			label={m.backoffice_invite_first_name({}, options)}
			value={invite.fields.firstName}
			onChangeText={(next) => invite.type('firstName', next)}
			error={invite.errors.firstName}
			size="lg"
			autocomplete="off"
			maxlength={STAFF_NAME_MAX_LENGTH}
			onkeydown={sendOnEnter}
			data-testid="backoffice-invite-first-name"
		/>
		<TextField
			label={m.backoffice_invite_last_name({}, options)}
			value={invite.fields.lastName}
			onChangeText={(next) => invite.type('lastName', next)}
			error={invite.errors.lastName}
			size="lg"
			autocomplete="off"
			maxlength={STAFF_NAME_MAX_LENGTH}
			onkeydown={sendOnEnter}
			data-testid="backoffice-invite-last-name"
		/>
		<TextField
			label={m.backoffice_invite_email({}, options)}
			type="email"
			inputmode="email"
			value={invite.fields.email}
			onChangeText={(next) => invite.type('email', next)}
			error={invite.errors.email}
			size="lg"
			autocomplete="off"
			autocapitalize="off"
			spellcheck={false}
			maxlength={STAFF_EMAIL_MAX_LENGTH}
			onkeydown={sendOnEnter}
			data-testid="backoffice-invite-email"
		/>
		<h3 id={`${uid}-role`} class="mt-2 text-body-md font-semibold text-foreground">
			{m.backoffice_member_role({}, options)}
		</h3>
		<RadioRows
			labelledby={`${uid}-role`}
			value={invite.role}
			options={staffRoleOptions(locale)}
			onChange={(value) => (invite.role = readStaffRoleChoice(value) ?? invite.role)}
			testId="backoffice-invite-role"
		/>
		{#if invite.failure}
			<InlineNotice variant="danger" message={invite.failure} testId="backoffice-invite-failure" />
		{/if}
	</div>
</StepScreen>
