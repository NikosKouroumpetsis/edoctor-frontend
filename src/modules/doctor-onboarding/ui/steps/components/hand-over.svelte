<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import { buildDoctorHandOver } from '$modules/doctor-onboarding/lib/content';
	import { useHandOver } from '../hooks/use-hand-over.svelte';
	import type { DoctorOnboardingStepController } from '../hooks/use-step.svelte';
	import type { DoctorOnboardingContext } from '../types';
	import Frame from './frame.svelte';

	let {
		controller,
		context,
		testId
	}: {
		controller: DoctorOnboardingStepController;
		context: DoctorOnboardingContext;
		testId: string;
	} = $props();

	const options = $derived({ locale: context.locale });
	const progress = $derived(controller.progress);
	const waits = $derived(progress?.state === 'IN_PROGRESS');
	const content = $derived(
		buildDoctorHandOver(
			progress ?? { state: 'IN_PROGRESS' },
			controller.stillMissing,
			context.locale
		)
	);
	const handOver = useHandOver(() => context.locale);
</script>

{#snippet footer()}
	<div class="flex flex-col gap-2 laptop:flex-row-reverse laptop:justify-start laptop:gap-3">
		<Button
			label={m.backoffice_setup_back({}, options)}
			href={context.behalf?.cardHref}
			tone="accent"
			radius="full"
			hover={false}
			textClass="text-body-lg"
			data-testid="doctor-onboarding-to-card"
			class="w-full laptop:w-auto laptop:px-cta-inline"
		/>
		{#if waits}
			<Button
				label={m.backoffice_registration_send({}, options)}
				tone="outline"
				radius="full"
				hover={false}
				textClass="text-body-lg"
				loading={handOver.sending}
				onclick={() => void handOver.send()}
				data-testid="doctor-onboarding-send"
				class="w-full laptop:w-auto laptop:px-cta-inline"
			/>
		{/if}
	</div>
{/snippet}

<!-- Wave 7.2 · screen 150 (`api-contract.md` §Η.3, §Η.4), the look of «Λάβαμε την αίτησή σας»: where the sign-up the team
     filled in stands — «Ολοκληρώθηκε», or «Περιμένει τον γιατρό» with what only the doctor does, the email that may leave
     again, and the steps open for a change until then. What comes next is given on the doctor's card. -->
<Frame {controller} {context} title={content.title} heading={false} {footer} {testId}>
	<div class="flex flex-col" data-testid="doctor-onboarding-hand-over" data-state={progress?.state}>
		<span
			aria-hidden="true"
			class="mb-4 flex size-control-md items-center justify-center rounded-full bg-foreground text-card"
		>
			<Ionicon name={waits ? 'time-outline' : 'checkmark'} class="icon-md" />
		</span>
		<h1 class="mb-2 text-heading-lg font-semibold text-foreground tablet:text-heading-xl">
			{content.title}
		</h1>
		{#each content.lines as line (line)}
			<p class="mb-2 text-body-lg text-muted-foreground">{line}</p>
		{/each}
		{#if handOver.sent && waits}
			<p role="status" class="text-body-md text-success-text">
				{m.backoffice_registration_sent({}, options)}
			</p>
		{/if}
		{#if handOver.failure}
			<InlineNotice
				variant="danger"
				role="alert"
				message={handOver.failure}
				testId="doctor-onboarding-hand-over-error"
			/>
		{/if}
		<h2 class="mt-4 mb-2 text-body-lg font-semibold text-foreground">{content.nextTitle}</h2>
		<p class="text-body-md text-foreground">{content.next}</p>
		{#if waits}
			<button
				type="button"
				onclick={() => controller.open('basic')}
				data-testid="doctor-onboarding-review"
				class="mt-3 flex min-h-touch min-w-touch items-center self-start text-body-md font-semibold text-foreground underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				{m.backoffice_registration_review({}, options)}
			</button>
		{/if}
	</div>
</Frame>
