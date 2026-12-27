<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { browser } from '$app/env';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { readServerNow } from '$shared/lib/server-clock';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { STAFF_LICENSE_CATEGORIES, staffLicensesQuery } from '$modules/backoffice/api/licenses';
	import {
		staffLicenseLabel,
		staffLicenseRuns,
		staffLicenseSummary,
		staffPartState
	} from '$modules/backoffice/lib/licenses';
	import type { LicensesSummaryProps } from '../types';

	let { doctorId, locale, links }: LicensesSummaryProps = $props();

	const options = $derived({ locale });
	const titleId = $props.id();
	const query = createQuery(() => ({ ...staffLicensesQuery(doctorId), enabled: browser }));
	// Every field the page needs is READ every time (the library tells a result only what it saw read).
	const read = $derived({
		data: query.data,
		error: query.error,
		isError: query.isError,
		updatedAt: query.dataUpdatedAt
	});
	const state = $derived(staffPartState(read));
	const rows = $derived.by(() => {
		const { data, updatedAt } = read;
		if (!data) return [];
		const now = updatedAt >= 0 ? readServerNow() : 0;
		return STAFF_LICENSE_CATEGORIES.map((category) => {
			const license = staffLicenseLabel(category, locale);
			const runs = staffLicenseRuns(data[category]);
			return {
				key: category,
				license,
				...staffLicenseSummary(data[category], now, locale),
				href: links.newLicense(category === 'MARKETPLACE' ? 'marketplace' : 'payments'),
				action: runs
					? m.backoffice_licenses_renew({}, options)
					: m.backoffice_licenses_new({}, options),
				name: runs
					? m.backoffice_licenses_renew_label({ license }, options)
					: m.backoffice_licenses_new_label({ license }, options)
			};
		});
	});

	const steps = useHistorySteps('backofficeDoctorPart');
	const open = (href: string) => (event: MouseEvent) => {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(href, steps.depth + 1);
	};
</script>

<!-- «Άδειες» on a doctor's card (screen 146): the two licences in a line each — until when, its state, «Ανανέωση» or «Νέα
     άδεια» — and «Όλες οι άδειες» with their history (147). A read of its own, so the card stands without it. Every word a
     text node (U-65.6). -->
<section aria-labelledby={titleId} data-testid="backoffice-licenses-summary" data-state={state}>
	<h3 id={titleId} class="text-body-md font-semibold text-foreground">
		{m.backoffice_licenses_title({}, options)}
	</h3>
	{#if state === 'ready'}
		<ul>
			{#each rows as row (row.key)}
				<li
					data-testid={`backoffice-licenses-summary-${row.key.toLowerCase()}`}
					class="flex min-h-control-xl flex-row items-center justify-between gap-4 border-b border-line py-2.5"
				>
					<div class="grid min-w-0 gap-0.5">
						<div class="flex flex-row flex-wrap items-center gap-x-2 gap-y-1">
							<p class="text-body-md text-foreground">{row.license}</p>
							{#if row.pill}
								<StatusPill pill={row.pill} class="self-auto" />
							{/if}
						</div>
						<p class="text-label-lg font-normal text-muted-foreground">{row.line}</p>
					</div>
					<TextButton
						label={row.action}
						aria-label={row.name}
						tone="foreground"
						underline
						textClass="text-body-sm underline-offset-3"
						href={row.href}
						onclick={open(row.href)}
						data-testid={`backoffice-licenses-summary-${row.key.toLowerCase()}-new`}
						class="shrink-0"
					/>
				</li>
			{/each}
		</ul>
		<TextButton
			label={m.backoffice_licenses_all({}, options)}
			tone="foreground"
			underline
			textClass="text-body-sm underline-offset-3"
			href={links.licenses}
			onclick={open(links.licenses)}
			data-testid="backoffice-licenses-summary-all"
			class="mt-1"
		/>
	{:else if state === 'loading'}
		<div
			aria-busy="true"
			aria-label={m.backoffice_licenses_title({}, options)}
			data-testid="backoffice-licenses-summary-loading"
			class="mt-3 grid gap-3"
		>
			<Skeleton class="h-row w-full rounded-md" />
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
				testId="backoffice-licenses-summary-failed"
				actionTestId="backoffice-licenses-summary-retry"
			/>
		</div>
	{/if}
</section>
