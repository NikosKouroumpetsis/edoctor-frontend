<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { browser } from '$app/env';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { readServerNow } from '$shared/lib/server-clock';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { staffSmsPackagesQuery } from '$modules/backoffice/api/packages';
	import { staffPartState } from '$modules/backoffice/lib/licenses';
	import { buildStaffSmsBalance } from '$modules/backoffice/lib/packages';
	import type { PackagesSummaryProps } from '../types';

	let { doctorId, locale, links }: PackagesSummaryProps = $props();

	const options = $derived({ locale });
	const titleId = $props.id();
	const query = createQuery(() => ({ ...staffSmsPackagesQuery(doctorId), enabled: browser }));
	// Every field the page needs is READ every time (the library tells a result only what it saw read).
	const read = $derived({
		data: query.data,
		error: query.error,
		isError: query.isError,
		updatedAt: query.dataUpdatedAt
	});
	const state = $derived(staffPartState(read));
	const balance = $derived.by(() => {
		const { data, updatedAt } = read;
		return buildStaffSmsBalance(data ?? [], updatedAt >= 0 ? readServerNow() : 0, locale);
	});

	const steps = useHistorySteps('backofficeDoctorPart');
	const open = (href: string) => (event: MouseEvent) => {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(href, steps.depth + 1);
	};
</script>

<!-- «SMS» on a doctor's card (screen 146): the units left and until when, «Νέο πακέτο», and the packages with their lines
     (148). A read of its own, so the card stands without it. Every word a text node (U-65.6). -->
<section aria-labelledby={titleId} data-testid="backoffice-packages-summary" data-state={state}>
	<h3 id={titleId} class="text-body-md font-semibold text-foreground">
		{m.backoffice_packages_title({}, options)}
	</h3>
	{#if state === 'ready'}
		<div
			class="flex min-h-control-xl flex-row items-center justify-between gap-4 border-b border-line py-2.5"
		>
			<div class="grid min-w-0 gap-0.5">
				<p data-testid="backoffice-packages-summary-title" class="text-body-md text-foreground">
					{balance.title}
				</p>
				<p class="text-label-lg font-normal text-muted-foreground">{balance.line}</p>
			</div>
			<TextButton
				label={m.backoffice_packages_new({}, options)}
				tone="foreground"
				underline
				textClass="text-body-sm underline-offset-3"
				href={links.newPackage}
				onclick={open(links.newPackage)}
				data-testid="backoffice-packages-summary-new"
				class="shrink-0"
			/>
		</div>
		<TextButton
			label={m.backoffice_packages_open({}, options)}
			tone="foreground"
			underline
			textClass="text-body-sm underline-offset-3"
			href={links.packages}
			onclick={open(links.packages)}
			data-testid="backoffice-packages-summary-all"
			class="mt-1"
		/>
	{:else if state === 'loading'}
		<div
			aria-busy="true"
			aria-label={m.backoffice_packages_title({}, options)}
			data-testid="backoffice-packages-summary-loading"
			class="mt-3 grid"
		>
			<Skeleton class="h-row w-full rounded-md" />
		</div>
	{:else if state === 'denied'}
		<p class="mt-1 text-body-sm text-muted-foreground">
			{m.backoffice_part_denied_title({}, options)}
		</p>
	{:else}
		<div class="mt-2">
			<InlineNotice
				variant="danger"
				message={m.backoffice_part_failed_body({}, options)}
				actionLabel={m.backoffice_part_retry({}, options)}
				onAction={() => void query.refetch()}
				testId="backoffice-packages-summary-failed"
				actionTestId="backoffice-packages-summary-retry"
			/>
		</div>
	{/if}
</section>
