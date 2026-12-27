<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { PartRow } from '$modules/backoffice/ui/doctor-part';
	import { useLedger } from '../hooks';

	let { doctorId, locale }: { doctorId: string; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
	const titleId = $props.id();
	const ledger = useLedger({ doctorId: () => doctorId, locale: () => locale });
	const WAIT_ROWS = [0, 1, 2];
</script>

<!-- «Κινήσεις» of screen 148: each SMS the doctor's packages paid for (or could not), newest first — what it was, when, to
     whom as the server hides it, how it ended and why it did not leave, and what it cost. Every word a text node. -->
<section aria-labelledby={titleId} data-testid="backoffice-packages-ledger" class="mt-6">
	<h3 id={titleId} class="text-body-lg font-semibold text-foreground">
		{m.backoffice_packages_ledger({}, options)}
	</h3>
	{#if ledger.state === 'ready'}
		{#if ledger.rows.length === 0}
			<p
				data-testid="backoffice-packages-ledger-empty"
				class="mt-1 text-body-md text-muted-foreground"
			>
				{m.backoffice_packages_ledger_empty({}, options)}
			</p>
		{:else}
			<ul>
				{#each ledger.rows as row (row.id)}
					<li class="border-b border-line">
						<PartRow
							id={row.id}
							title={row.title}
							lines={[row.line, row.reason ?? '']}
							pill={row.pill}
							aside={row.units}
							testId="backoffice-packages-sms"
						/>
					</li>
				{/each}
			</ul>
		{/if}
		{#if ledger.moreFailed}
			<div class="mt-3">
				<InlineNotice
					variant="danger"
					message={m.backoffice_packages_ledger_failed({}, options)}
					testId="backoffice-packages-ledger-more-failed"
				/>
			</div>
		{/if}
		{#if ledger.hasMore}
			<Button
				tone="outline"
				hover={false}
				label={m.backoffice_packages_ledger_more({}, options)}
				loading={ledger.loadingMore}
				onclick={() => ledger.more()}
				data-testid="backoffice-packages-ledger-more"
				class="mt-5"
			/>
		{/if}
	{:else if ledger.state === 'loading'}
		<div
			aria-busy="true"
			aria-label={m.backoffice_packages_ledger({}, options)}
			data-testid="backoffice-packages-ledger-loading"
			class="mt-3 grid gap-3"
		>
			{#each WAIT_ROWS as row (row)}
				<Skeleton class="h-row w-full rounded-md" />
			{/each}
		</div>
	{:else}
		<div class="mt-2">
			<InlineNotice
				variant="danger"
				message={m.backoffice_packages_ledger_failed({}, options)}
				actionLabel={m.backoffice_part_retry({}, options)}
				onAction={() => ledger.retry()}
				testId="backoffice-packages-ledger-failed"
				actionTestId="backoffice-packages-ledger-retry"
			/>
		</div>
	{/if}
</section>
