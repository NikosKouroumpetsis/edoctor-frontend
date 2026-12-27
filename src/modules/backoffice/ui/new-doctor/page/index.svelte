<script lang="ts">
	import { goto } from '$app/navigation';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		STAFF_REGISTRATION_IDENTIFIER_MAX,
		staffRegistrationStateWords
	} from '$modules/backoffice/lib/registrations';
	import { useNewDoctor } from '../hooks';
	import type { NewDoctorProps } from '../types';

	let { locale, links, readIdentifier }: NewDoctorProps = $props();

	const options = $derived({ locale });
	const steps = useHistorySteps('backofficeDoctor');
	const leave = () => steps.leave(links.list, 1);
	const doctor = useNewDoctor({
		locale: () => locale,
		readIdentifier: (typed) => readIdentifier(typed),
		// The sign-up takes this page's place: «back» never comes to a start that was already made.
		onStarted: (doctorId) => {
			// The screen's address, already resolved (a module knows no route).
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(links.registration(doctorId), { replace: true });
		}
	});
	const found = $derived(doctor.found);

	function findOnEnter(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.isComposing) return;
		event.preventDefault();
		void doctor.find();
	}
	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		leave();
	}
</script>

<!-- Wave 7.2 · screen 150, its start (`api-contract.md` §Η.4), a page of its own as «Νέο μέλος»: the whole email or mobile of
     an account, and what it is — nobody's, an account without a doctor's sign-up («Έναρξη εγγραφής»), one left in the middle
     («Συνέχεια εγγραφής»), a doctor already («Άνοιγμα καρτέλας»). -->
<StepScreen
	placement="menu"
	besideList
	backHref={links.list}
	onBack={back}
	backLabel={m.backoffice_new_doctor_back({}, options)}
	backIcon="chevron-back"
	title={m.backoffice_new_doctor_action({}, options)}
	subtitle={m.backoffice_new_doctor_lead({}, options)}
	cancelLabel={m.backoffice_team_cancel({}, options)}
	onCancel={leave}
	saveLabel={m.backoffice_new_doctor_find({}, options)}
	saveLoading={doctor.looking}
	onSave={() => void doctor.find()}
	testId="backoffice-new-doctor"
	backTestId="backoffice-new-doctor-back"
	cancelTestId="backoffice-new-doctor-cancel"
	saveTestId="backoffice-new-doctor-find"
>
	<div class="flex flex-col gap-4">
		<TextField
			label={m.backoffice_new_doctor_field({}, options)}
			value={doctor.typed}
			onChangeText={(next) => doctor.type(next)}
			error={doctor.error ?? undefined}
			size="lg"
			inputmode="email"
			autocomplete="off"
			autocapitalize="off"
			spellcheck={false}
			maxlength={STAFF_REGISTRATION_IDENTIFIER_MAX}
			onkeydown={findOnEnter}
			data-testid="backoffice-new-doctor-identifier"
		/>
		{#if found}
			<section
				role="status"
				data-testid="backoffice-new-doctor-found"
				data-state={found.state}
				class="flex flex-col items-start gap-1 rounded-md border border-line p-4"
			>
				<h2 class="text-body-lg font-semibold wrap-anywhere text-foreground">
					{found.name ?? m.backoffice_new_doctor_unnamed({}, options)}
				</h2>
				<p class="text-body-md text-muted-foreground">
					{staffRegistrationStateWords(found.state, locale)}
				</p>
				{#if found.state === 'no-doctor'}
					<p class="text-body-md text-muted-foreground">
						{m.backoffice_new_doctor_start_note({}, options)}
					</p>
					<Button
						label={m.backoffice_registration_start({}, options)}
						tone="contrast"
						bordered={false}
						hover={false}
						loading={doctor.starting}
						onclick={() => void doctor.start()}
						data-testid="backoffice-new-doctor-start"
						class="mt-3"
					/>
				{:else if found.doctorId}
					<Button
						label={found.state === 'completed'
							? m.backoffice_new_doctor_open({}, options)
							: m.backoffice_registration_action({}, options)}
						tone="contrast"
						bordered={false}
						hover={false}
						href={found.state === 'completed'
							? links.doctor(found.doctorId)
							: links.registration(found.doctorId)}
						data-testid="backoffice-new-doctor-open"
						class="mt-3"
					/>
				{/if}
			</section>
		{/if}
		{#if doctor.failure}
			<InlineNotice
				variant="danger"
				role="alert"
				message={doctor.failure}
				testId="backoffice-new-doctor-failure"
			/>
		{/if}
	</div>
</StepScreen>
