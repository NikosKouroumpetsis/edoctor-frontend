<script lang="ts">
	import ShieldCheckIcon from '~icons/lucide/shield-check';
	import ShieldXIcon from '~icons/lucide/shield-x';
	import { m } from '$paraglide/messages.js';
	import { ApiError } from '$shared/lib/http';
	import { readServerNow } from '$shared/lib/server-clock';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { SelectableCards } from '$shared/ui/molecules/selectable-cards';
	import { TextField } from '$shared/ui/molecules/text-field';
	import {
		readDoctorOnboardingFailure,
		type DoctorOnboardingProgress
	} from '$modules/doctor-onboarding/api/progress';
	import { doctorTermsVersionQuery } from '$modules/doctor-onboarding/api/terms';
	import {
		DOCTOR_ONBOARDING_LIABILITY_COMPANY_MAX_LENGTH,
		DOCTOR_ONBOARDING_TERMS
	} from '$modules/doctor-onboarding/config';
	import {
		toDoctorInsuranceInput,
		toDoctorLiabilityInput
	} from '$modules/doctor-onboarding/lib/payload';
	import {
		isValidLiabilityCompany,
		isValidPolicyExpiry,
		policyExpiryProblem,
		policyExpiryToday
	} from '$modules/doctor-onboarding/lib/validation';
	import { readDoctorLiabilityValues } from '$modules/doctor-onboarding/lib/values';
	import { handOverLabel } from '$modules/doctor-onboarding/lib/content';
	import DoctorsPart from '../components/doctors-part.svelte';
	import Frame from '../components/frame.svelte';
	import TermsAccept from '../components/terms-accept.svelte';
	import { useHandOver } from '../hooks/use-hand-over.svelte';
	import { useDoctorOnboardingStep } from '../hooks/use-step.svelte';
	import type { DoctorOnboardingContext } from '../types';

	let props: DoctorOnboardingContext = $props();

	// Wave 7.2 · screen 150: the team's walk ends here, with the sign-up sent to the doctor.
	const handOver = useHandOver(() => props.locale);
	// While «Ολοκλήρωση» runs, the finished sign-up its answer brings is this page's own, not one to send away.
	let finishing = $state(false);
	const controller = useDoctorOnboardingStep(() => props, 'terms', {
		states: () => (handOver.sent || finishing ? ['IN_PROGRESS', 'COMPLETED'] : ['IN_PROGRESS'])
	});
	// Filled in by the team (§Η.3): the acceptance is the doctor's last word, and the sign-up ends with it.
	const ready = $derived(controller.walk === 'ready');
	const draft = controller.draft;
	const options = $derived({ locale: props.locale });
	const values = $derived(readDoctorLiabilityValues(draft.edits, controller.progress));
	const insured = $derived(values.liabilityInsurance === true);
	// Whether anything is typed in the expiry's boxes: an empty value with it is a day left half or wrong, never «none»
	// (review w3-w3 R1 MINOR-4). «Επόμενο» then says so under the field and writes nothing.
	let expiryTyped = $state(false);
	let expiryUnfinished = $state(false);
	// The version's read and its writes (a refused version read again, once) are one chain: «Επόμενο» spins and
	// «Αποθήκευση και έξοδος» stays locked through all of it, the gap between the two writes included (w3-w6 R1 NIT-1).
	let committing = $state(false);
	const expiryHalf = $derived(insured && expiryTyped && values.liabilityInsuranceExpiresAt === '');
	// 🔴 D-W53-108.9: the end not before today (the calendar opens there) nor past ten years from it — the server's rule,
	// said under the field before a write, and its two 422s in the same words after one (a clock that differs).
	const today = $derived(policyExpiryToday(readServerNow()));
	let refusedExpiry = $state<{ day: string; problem: 'past' | 'too-far' } | null>(null);
	const expiryProblem = $derived(
		insured
			? (policyExpiryProblem(values.liabilityInsuranceExpiresAt, readServerNow()) ??
					(refusedExpiry?.day === values.liabilityInsuranceExpiresAt
						? refusedExpiry.problem
						: null))
			: null
	);
	const expiryError = $derived(
		expiryProblem === 'past'
			? m.doctor_liability_expiry_past({}, options)
			: expiryProblem === 'too-far'
				? m.doctor_liability_expiry_too_far({}, options)
				: expiryUnfinished && expiryHalf
					? m.date_of_birth_field_error_invalid({}, options)
					: undefined
	);

	/** 🔴 D-W53-108.9: a 422 of the end is the field's to say, never the frame's. */
	function expiryRefused(error: unknown): boolean {
		const reason = readDoctorOnboardingFailure(error);
		if (reason !== 'expiry-past' && reason !== 'expiry-too-far') return false;
		refusedExpiry = {
			day: values.liabilityInsuranceExpiresAt,
			problem: reason === 'expiry-past' ? 'past' : 'too-far'
		};
		return true;
	}
	// 🔴 U-183.5 · D-W51-12: an «Επεξεργασία» of a completed registration changes the insurance alone — the doctors' terms
	// accepted then are not asked, shown or written again.
	const editing = $derived(controller.editing);
	const behalf = $derived(Boolean(props.behalf));
	const doctorsPart = $derived(controller.stillMissing);
	const complete = $derived(
		values.liabilityInsurance !== null &&
			(editing || behalf || values.termsAccepted) &&
			(!insured ||
				(isValidLiabilityCompany(values.liabilityCompany) &&
					isValidPolicyExpiry(values.liabilityInsuranceExpiresAt) &&
					expiryProblem === null))
	);
	const insuranceHeading = $props.id();
	const termsHref = $derived(props.href(`/legal/${DOCTOR_ONBOARDING_TERMS.slug}`));

	/**
	 * One write of `liability` at the version `refresh` reads (the terms' page, at submit time); `stale` says the server
	 * refused that version (a `400`) and nothing else was said, so the one retry may read it again.
	 */
	async function saveAt(
		refresh: boolean
	): Promise<{ stale: boolean; answer: DoctorOnboardingProgress | null }> {
		const version = await controller.client
			.fetchQuery(doctorTermsVersionQuery(props.locale, refresh))
			.catch(() => null);
		const input = toDoctorLiabilityInput(values, version);
		if (!input) {
			controller.saveError = m.doctor_onboarding_frame_save_error({}, options);
			return { stale: false, answer: null };
		}
		let stale = false;
		const answer = await controller.save([{ kind: 'liability', input }], (error) => {
			if (expiryRefused(error)) return true;
			stale = !refresh && error instanceof ApiError && error.status === 400;
			return stale;
		});
		return { stale, answer };
	}

	/**
	 * 🔴 Ε2 (D-W3-01, BLOCKER 2): «Επόμενο» writes the insurance answer AND the acceptance of the doctors' terms — only
	 * those, at the version in force; a version that moved on is read again once. Then the edits go.
	 */
	async function commit(): Promise<boolean> {
		if (!complete || committing) return false;
		if (expiryHalf) {
			expiryUnfinished = true;
			return false;
		}
		committing = true;
		try {
			if (editing || behalf) {
				const insurance = toDoctorInsuranceInput(values);
				const saved = insurance
					? await controller.save([{ kind: 'insurance', input: insurance }], expiryRefused)
					: null;
				if (saved) draft.clear('liability');
				return Boolean(saved);
			}
			const first = await saveAt(false);
			const { answer } = first.stale ? await saveAt(true) : first;
			if (answer) {
				draft.clear('liability');
				draft.clear('terms');
			}
			return Boolean(answer);
		} finally {
			committing = false;
		}
	}

	async function next() {
		if (ready) {
			if (finishing) return;
			finishing = true;
			finishing = (await commit()) && (await controller.complete({}));
			return;
		}
		if (!(await commit())) return;
		if (!behalf) return controller.goNext();
		if (await handOver.send()) controller.replace('done');
	}
</script>

{#snippet yesIcon()}<ShieldCheckIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet noIcon()}<ShieldXIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}

<!-- 41 · «Ασφάλιση και όροι» (record §6.4, Ε2, U-102): «Ναι» / «Όχι» as two cards one under the other (U-110.2), the
     company and the expiry only with «Ναι» (both optional), then the doctors' terms — the only ones asked (D-W3-01) —
     whose link opens their page. «Επόμενο» opens for an answer and the accepted terms («Όχι» is allowed) — «Ολοκλήρωση
     εγγραφής» for the doctor of a sign-up the team filled in, whose last step it is (wave 7.2, §Η.3). 🔴 U-65.6:
     the company stops at the server's 120 and shows back as text; a day left half says so and locks; 🔴 D-W53-108.9 an end
     before today or past ten years from it says so under the field (the server's two 422s too) and locks. -->
<Frame
	{controller}
	context={props}
	title={m.doctor_onboarding_terms_title({}, options)}
	next={{
		label: behalf
			? handOverLabel(doctorsPart, props.locale)
			: ready
				? m.doctor_onboarding_access_submit({}, options)
				: undefined,
		disabled: !complete,
		loading: committing || finishing || handOver.sending,
		onClick: () => void next()
	}}
	commit={complete ? commit : undefined}
	testId="doctor-onboarding-terms"
>
	<section class="flex flex-col gap-3">
		<h2 id={insuranceHeading} class="text-body-lg font-semibold text-foreground">
			{m.doctor_onboarding_terms_insurance_question({}, options)}
		</h2>
		<SelectableCards
			labelledBy={insuranceHeading}
			hover={false}
			value={values.liabilityInsurance === null ? undefined : insured ? 'yes' : 'no'}
			onChange={(answer) => draft.update('liability', { liabilityInsurance: answer === 'yes' })}
			options={[
				{
					value: 'yes',
					title: m.common_yes({}, options),
					description: m.doctor_onboarding_terms_insurance_yes_hint({}, options),
					icon: yesIcon
				},
				{
					value: 'no',
					title: m.common_no({}, options),
					description: m.doctor_onboarding_terms_insurance_no_hint({}, options),
					icon: noIcon
				}
			]}
			testId="doctor-onboarding-insurance"
		/>
		{#if insured}
			<div class="mt-1 flex flex-col gap-4" data-testid="doctor-onboarding-insurance-details">
				<TextField
					label={m.doctor_onboarding_terms_insurer({}, options)}
					value={values.liabilityCompany}
					size="lg"
					autocomplete="organization"
					maxlength={DOCTOR_ONBOARDING_LIABILITY_COMPANY_MAX_LENGTH}
					invalid={!isValidLiabilityCompany(values.liabilityCompany)}
					onChangeText={(liabilityCompany) => draft.update('liability', { liabilityCompany })}
					data-testid="doctor-onboarding-insurer"
				/>
				<!-- 🔴 U-129.1: one date field, as the prototype's «Λήξη συμβολαίου» (`doctor.js:247`, `type="date"`). -->
				<DateOfBirthField
					variant="single"
					label={m.doctor_onboarding_terms_policy_expiry({}, options)}
					size="lg"
					allowFuture
					min={today}
					bind:typed={expiryTyped}
					error={expiryError}
					bind:value={
						() => values.liabilityInsuranceExpiresAt,
						(liabilityInsuranceExpiresAt: string) =>
							draft.update('liability', { liabilityInsuranceExpiresAt })
					}
				/>
			</div>
		{/if}
	</section>
	{#if behalf}
		<DoctorsPart locale={props.locale} missing={doctorsPart} failure={handOver.failure} />
	{:else if !editing}
		<section class="mt-section flex flex-col gap-3">
			<div class="flex flex-col gap-1">
				<h2 class="text-body-lg font-semibold text-foreground">
					{m.doctor_onboarding_terms_accept_title({}, options)}
				</h2>
				<p class="text-body-sm text-muted-foreground">
					{m.doctor_onboarding_terms_accept_hint({}, options)}
				</p>
			</div>
			<TermsAccept
				accepted={values.termsAccepted}
				label={m.doctor_onboarding_terms_accept(
					{ terms: m.doctor_onboarding_terms_accept_link({}, options) },
					options
				)}
				lead={m.doctor_onboarding_terms_accept({ terms: '' }, options).trimEnd()}
				linkLabel={m.doctor_onboarding_terms_accept_link({}, options)}
				href={termsHref}
				onChange={(accepted) => draft.update('terms', { accepted })}
			/>
		</section>
	{/if}
</Frame>
