<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { officePaymentWords } from '$shared/lib/office-form';
	import { PaymentPicker } from '$shared/ui/organisms/payment-picker';
	import { toDoctorPaymentOptionsInput } from '$modules/doctor-onboarding/lib/payload';
	import { readDoctorPaymentOptions } from '$modules/doctor-onboarding/lib/values';
	import Frame from '../components/frame.svelte';
	import { useDoctorOnboardingStep } from '../hooks/use-step.svelte';
	import type { DoctorOnboardingContext } from '../types';

	let props: DoctorOnboardingContext = $props();

	const controller = useDoctorOnboardingStep(() => props, 'payments');
	const draft = controller.draft;
	const options = $derived({ locale: props.locale });
	const chosen = $derived(readDoctorPaymentOptions(draft.edits, controller.progress));
	const complete = $derived(chosen.length > 0);

	/** «Επόμενο» (record §6.8): the office's `paymentOptions` group, only the five offered; then its edit goes. */
	async function commit(): Promise<boolean> {
		if (!complete) return false;
		const answer = await controller.save([
			{ kind: 'office', input: { paymentOptions: toDoctorPaymentOptionsInput(chosen) } }
		]);
		if (answer) draft.clear('office', ['paymentOptions']);
		return Boolean(answer);
	}

	async function next() {
		if (await commit()) controller.goNext();
	}
</script>

<!-- 38 · «Πώς μπορούν να πληρώσουν οι ασθενείς;» (record §6.8, U-111.2): the five ways as cards one under the other
     (U-110.2 / U-112.1), never an online one; with none chosen «Επόμενο» stays locked. No colour under the pointer.
     🔴 D-W53-39 (card w53-w2): the shared cards — the same ones «Πληρωμές» of «Το ιατρείο» shows. -->
<Frame
	{controller}
	context={props}
	title={m.doctor_onboarding_payments_title({}, options)}
	subtitle={m.doctor_onboarding_payments_subtitle({}, options)}
	next={{ disabled: !complete, onClick: () => void next() }}
	commit={complete ? commit : undefined}
	testId="doctor-onboarding-payments"
>
	<PaymentPicker
		labels={officePaymentWords(props.locale)}
		value={chosen}
		onChange={(next) =>
			draft.update('office', { paymentOptions: toDoctorPaymentOptionsInput(next) })}
		testId="doctor-onboarding-payment"
	/>
</Frame>
