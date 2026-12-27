<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { cn } from '$shared/lib/utils';
	import { Button } from '$shared/ui/primitives/button';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import DoctorPart, { PartRow, useDoctorName } from '$modules/backoffice/ui/doctor-part';
	import ReasonDialog from '$modules/backoffice/ui/reason-dialog';
	import Ledger from '../components/ledger.svelte';
	import { usePackages } from '../hooks';
	import type { PackagesProps } from '../types';

	let { doctorId, locale, links }: PackagesProps = $props();

	const options = $derived({ locale });
	const page = usePackages({ doctorId: () => doctorId, locale: () => locale });
	const doctor = useDoctorName(() => doctorId);
	const steps = useHistorySteps('backofficeDoctorPart');
	const listId = $props.id();

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.doctor, 1);
	}

	function openNew(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(links.newPackage, steps.depth + 1);
	}
</script>

<!-- Wave 7.2 · screen 148 «Πακέτα SMS»: the units the doctor has left, every package the team gave him — with «Ανάκληση» and
     its reason for whoever may — «Νέο πακέτο», and where the units went. Under the doctor's card, so «‹» leads there at every
     width. Every word a text node (U-65.6). -->
<StepScreen
	eyebrow={doctor.name}
	title={m.backoffice_packages_page_title({}, options)}
	backHref={links.doctor}
	onBack={back}
	backLabel={m.backoffice_part_back({}, options)}
	backIcon="chevron-back"
	placement="menu"
	cancelLabel={null}
	saveLabel={null}
	onCancel={() => {}}
	bar={false}
	testId="backoffice-packages"
	backTestId="backoffice-packages-back"
>
	{#if page.state === 'ready'}
		{@const balance = page.balance}
		<div
			data-testid="backoffice-packages-balance"
			data-zero={balance.remaining === 0 || undefined}
			class={cn(
				'flex flex-row flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3.5',
				balance.remaining === 0 ? 'border-warning/40 bg-warning/10' : 'border-line-2'
			)}
		>
			<div class="grid min-w-0 gap-0.5">
				<p class="text-body-lg font-semibold text-foreground">{balance.title}</p>
				<p class="text-label-lg font-normal text-muted-foreground">{balance.line}</p>
			</div>
			<Button
				tone="contrast"
				radius="full"
				bordered={false}
				hover={false}
				label={m.backoffice_packages_new({}, options)}
				textClass="text-body-md"
				href={links.newPackage}
				onclick={openNew}
				data-testid="backoffice-packages-new"
			/>
		</div>
		{#if page.rows.length > 0}
			<section aria-labelledby={listId} class="mt-6">
				<h3 id={listId} class="text-body-lg font-semibold text-foreground">
					{m.backoffice_packages_list({}, options)}
				</h3>
				<ul data-testid="backoffice-packages-list">
					{#each page.rows as row (row.id)}
						{#snippet actions()}
							<TextButton
								label={m.backoffice_part_revoke({}, options)}
								aria-label={m.backoffice_packages_revoke_label({ title: row.title }, options)}
								tone="danger"
								underline
								textClass="text-body-sm underline-offset-3"
								onclick={() => page.ask(row.id)}
								data-testid="backoffice-package-revoke-open"
							/>
						{/snippet}
						<li class="border-b border-line">
							<PartRow
								id={row.id}
								title={row.title}
								lines={[row.line, ...row.notes]}
								pill={row.pill}
								actions={page.mayRevoke && row.revocable ? actions : undefined}
								testId="backoffice-package"
							/>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
		<Ledger {doctorId} {locale} />
	{:else}
		<DoctorPart
			{locale}
			state={page.state}
			title={m.backoffice_packages_page_title({}, options)}
			onRetry={() => page.retry()}
			testId="backoffice-packages"
		/>
	{/if}
</StepScreen>
<ReasonDialog
	bind:open={() => page.asking, (next) => !next && page.dismiss()}
	{locale}
	title={m.backoffice_packages_revoke_title({}, options)}
	body={page.body}
	confirmLabel={m.backoffice_part_revoke({}, options)}
	reasonLabel={m.backoffice_part_reason_field({}, options)}
	pending={page.revoking}
	failure={page.failure}
	onConfirm={(reason) => page.revoke(reason)}
	testId="backoffice-packages-revoke"
/>
