<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { DOCTOR_ONBOARDING_EMAIL_MAX_LENGTH } from '$modules/doctor-onboarding/config';
	import { isValidContactEmail } from '$modules/doctor-onboarding/lib/validation';
	import { readDoctorContactEmail } from '$modules/doctor-onboarding/lib/values';
	import Frame from '../components/frame.svelte';
	import { useEmailCode } from '../hooks/use-email-code.svelte';
	import { useDoctorOnboardingStep } from '../hooks/use-step.svelte';
	import type { DoctorOnboardingContext } from '../types';

	let props: DoctorOnboardingContext = $props();

	const controller = useDoctorOnboardingStep(() => props, 'email');
	const draft = controller.draft;
	const options = $derived({ locale: props.locale });
	const email = $derived(readDoctorContactEmail(draft.edits));
	// 🔴 U-169 · D-W51-12: the address on file only as the server hides it — shown as the current one, never pre-filled.
	const current = $derived(controller.progress?.contactEmail.notificationEmailMasked ?? null);
	const valid = $derived(isValidContactEmail(email));
	// Wave 7.2 · screen 150: the team writes the address and goes on; the one on file may stay as it is, for the team and for
	// the doctor who only confirms what the team wrote.
	const stays = $derived(
		(Boolean(props.behalf) || controller.walk === 'ready') &&
			current !== null &&
			email.trim() === ''
	);
	let touched = $state(false);
	let failure = $state<string | null>(null);

	const code = useEmailCode(controller, () => props.locale);

	/**
	 * «Συνέχεια» (record §6.4): the address is written (it answers the progress), the code is sent to it, and the code's
	 * screen opens as one more page. A refusal keeps the address and says so. 🔴 D-W51-12: the typed address stays in this
	 * tab's draft — the server answers only its mask — until the code's screen has verified it.
	 */
	async function next() {
		if (stays && props.behalf) return controller.goNext();
		if ((!valid && !stays) || code.sending) return;
		failure = null;
		if (!stays) {
			const answer = await controller.save([
				{ kind: 'notification-email', notificationEmail: email.trim() }
			]);
			if (!answer) return;
			if (props.behalf) {
				draft.clear('contactEmail');
				controller.goNext(answer);
				return;
			}
		}
		const refused = await code.send();
		if (refused === null) controller.open('email-code');
		else failure = refused || null;
	}
</script>

<!-- 34 · «Ποιο email να χρησιμοποιούμε;» (record §6.4: only when the account has no contact email): the address, «Θα σας
     στείλουμε έναν κωδικό επιβεβαίωσης.», «Συνέχεια». 🔴 U-65.6: at most 254, shown back only as text. -->
<Frame
	{controller}
	context={props}
	title={m.doctor_onboarding_contact_email_title({}, options)}
	subtitle={props.behalf
		? m.backoffice_registration_email_subtitle({}, options)
		: m.doctor_onboarding_contact_email_subtitle({}, options)}
	next={{
		label: m.doctor_onboarding_frame_continue({}, options),
		disabled: !valid && !stays,
		loading: code.sending,
		onClick: () => void next()
	}}
	testId="doctor-onboarding-email"
>
	<div class="flex flex-col gap-3">
		{#if current}
			<p class="text-body-sm text-muted-foreground" data-testid="doctor-onboarding-email-current">
				{m.doctor_onboarding_contact_email_current({ email: current }, options)}
			</p>
		{/if}
		<TextField
			label={m.doctor_onboarding_contact_email_label({}, options)}
			value={email}
			type="email"
			size="lg"
			inputmode="email"
			autocomplete="email"
			maxlength={DOCTOR_ONBOARDING_EMAIL_MAX_LENGTH}
			error={touched && email.trim() !== '' && !valid
				? m.doctor_onboarding_contact_email_invalid({}, options)
				: undefined}
			helperText={props.behalf ? undefined : m.doctor_onboarding_contact_email_helper({}, options)}
			onChangeText={(notificationEmail) => draft.update('contactEmail', { notificationEmail })}
			onblur={() => (touched = true)}
			data-testid="doctor-onboarding-email-field"
		/>
		{#if failure}
			<p
				role="alert"
				class="text-label-lg font-medium text-danger-text"
				data-testid="doctor-onboarding-email-error"
			>
				{failure}
			</p>
		{/if}
	</div>
</Frame>
