<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { Button } from '$shared/ui/primitives/button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { STAFF_LICENSE_CATEGORIES } from '$modules/backoffice/api/licenses';
	import { staffLicenseRuns } from '$modules/backoffice/lib/licenses';
	import DoctorPart, { useDoctorName } from '$modules/backoffice/ui/doctor-part';
	import ReasonDialog from '$modules/backoffice/ui/reason-dialog';
	import Category from '../components/category.svelte';
	import { useLicenses } from '../hooks';
	import type { LicensesProps } from '../types';

	let { doctorId, locale, links }: LicensesProps = $props();

	const options = $derived({ locale });
	const page = useLicenses({ doctorId: () => doctorId, locale: () => locale });
	const doctor = useDoctorName(() => doctorId);
	const steps = useHistorySteps('backofficeDoctorPart');
	const open = (href: string) => steps.open(href, steps.depth + 1);
	const bothHref = $derived(links.newLicense('both'));
	/** Both run (or wait): the same word as each one's own link. */
	const bothRun = $derived.by(() => {
		const { licenses } = page;
		return (
			licenses !== null &&
			STAFF_LICENSE_CATEGORIES.every((category) => staffLicenseRuns(licenses[category]))
		);
	});

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.doctor, 1);
	}

	function openBoth(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		open(bothHref);
	}
</script>

<!-- Wave 7.2 · screen 147 «Άδειες» (owner 26/12 Ε1, Ε1β): both licences of a doctor, each with its own days, amount and
     history, «Ανανέωση» of one or of both together, and — for whoever may — «Αλλαγή λήξης» and «Ανάκληση» with its reason.
     Under the doctor's card, so «‹» leads there at every width. -->
<StepScreen
	eyebrow={doctor.name}
	title={m.backoffice_licenses_title({}, options)}
	subtitle={m.backoffice_licenses_lead({}, options)}
	backHref={links.doctor}
	onBack={back}
	backLabel={m.backoffice_part_back({}, options)}
	backIcon="chevron-back"
	placement="menu"
	cancelLabel={null}
	saveLabel={null}
	onCancel={() => {}}
	bar={false}
	testId="backoffice-licenses"
	backTestId="backoffice-licenses-back"
>
	{#if page.state === 'ready' && page.licenses}
		<Button
			tone="contrast"
			radius="full"
			bordered={false}
			hover={false}
			label={bothRun
				? m.backoffice_licenses_renew_both({}, options)
				: m.backoffice_licenses_both({}, options)}
			textClass="text-body-md"
			href={bothHref}
			onclick={openBoth}
			data-testid="backoffice-licenses-both"
			class="mb-6"
		/>
		{#each STAFF_LICENSE_CATEGORIES as category (category)}
			<Category
				{locale}
				facts={page.licenses[category]}
				now={page.now}
				{links}
				mayRevoke={page.mayRevoke}
				onOpen={open}
				onRevoke={(licenseId) => page.ask(licenseId)}
			/>
		{/each}
	{:else if page.state !== 'ready'}
		<DoctorPart
			{locale}
			state={page.state}
			title={m.backoffice_licenses_title({}, options)}
			onRetry={() => page.retry()}
			testId="backoffice-licenses"
		/>
	{/if}
</StepScreen>
<ReasonDialog
	bind:open={() => page.asking, (next) => !next && page.dismiss()}
	{locale}
	title={page.words.title}
	body={page.words.body}
	confirmLabel={m.backoffice_part_revoke({}, options)}
	reasonLabel={m.backoffice_part_reason_field({}, options)}
	pending={page.revoking}
	failure={page.failure}
	onConfirm={(reason) => page.revoke(reason)}
	testId="backoffice-licenses-revoke"
/>
