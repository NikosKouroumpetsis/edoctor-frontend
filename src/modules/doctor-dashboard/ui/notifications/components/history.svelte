<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { useDoctorSmsHistory } from '../hooks';
	import type { DoctorNotificationsLinks } from '../types';

	let { locale, links }: { locale: SupportedLocale; links: DoctorNotificationsLinks } = $props();

	const options = $derived({ locale });
	const titleId = useId(undefined, 'doctor-sms-history-title');
	const history = useDoctorSmsHistory({ locale: () => locale });
	const WAIT_ROWS = [0, 1, 2, 3, 4];
</script>

<!-- 🔴 Wave 5.3 · screen 93 «Ιστορικό SMS» (U-239.1, D-W53-104.4; `64-switch/sw.js:842-851` `ntLedgerPage`, `sw.css:973-980`,
     `93-sms/shots/m-ledger.png`, `w-ledger-1440.png`): below 950 a page of its own with «‹» to «Ειδοποιήσεις και SMS», over
     the tabs below 744; from 950 the right column, no «‹» (U-217: back by the list on the left). The title and its line;
     the months of Athens, newest first, each line 64 high with a line under it — what was sent, when and to whom (as the
     server hides it), its pill and its units («χωρίς χρέωση»), or «Πακέτο από το eDoctor» with «+N μονάδες» in the green
     of a done state («Ανακλήθηκε» under it when taken back); «Εμφάνιση παλαιότερων» while older pages remain. Every word
     a text node. -->
<section
	aria-labelledby={titleId}
	data-testid="doctor-sms-history"
	data-state={history.state}
	class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
>
	<div class="mx-auto w-full max-w-form split:max-w-none">
		<IconButton
			icon="chevron-back"
			appearance="tint"
			surface="soft"
			size="sm"
			iconSize="md"
			aria-label={m.doctor_my_profile_back({}, options)}
			href={links.hub}
			data-testid="doctor-sms-history-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{m.doctor_sms_history_title({}, options)}
		</h2>
		<p data-testid="doctor-sms-history-lead" class="text-body-md text-muted-foreground">
			{m.doctor_sms_history_lead({}, options)}
		</p>

		{#if history.state === 'failed'}
			<div class="mt-5">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => history.retry()}
					testId="doctor-sms-history-error"
					actionTestId="doctor-sms-history-retry"
				/>
			</div>
		{:else if history.state !== 'ready'}
			<div
				data-testid="doctor-sms-history-wait"
				aria-busy="true"
				aria-label={m.doctor_sms_history_title({}, options)}
				class="mt-6 grid gap-3"
			>
				<Skeleton class="h-control-xs w-1/3 rounded-md" />
				{#each WAIT_ROWS as row (row)}
					<div aria-hidden="true"><Skeleton class="h-control-xl w-full rounded-md" /></div>
				{/each}
			</div>
		{:else}
			{#if history.empty}
				<p data-testid="doctor-sms-history-empty" class="mt-6 text-body-md text-muted-foreground">
					{m.doctor_sms_history_empty({}, options)}
				</p>
			{/if}
			{#each history.months as month (month.key)}
				{@const monthId = `doctor-sms-history-month-${month.key}`}
				<section aria-labelledby={monthId} data-testid={monthId}>
					<h3 id={monthId} class="mt-6 mb-2 text-body-md font-semibold text-muted-foreground">
						{month.title}
					</h3>
					<ul>
						{#each month.rows as row (`${row.kind}:${row.id}`)}
							<li
								data-testid={`doctor-sms-history-${row.kind}-${row.id}`}
								data-kind={row.kind}
								class="flex min-h-control-xl flex-row items-center justify-between gap-3 border-b border-line py-2.5"
							>
								<span class="grid min-w-0 gap-0.5">
									<span class="text-body-md font-semibold text-foreground">{row.title}</span>
									<span data-slot="sms-history-meta" class="text-label-lg text-muted-foreground"
										>{row.meta}</span
									>
								</span>
								{#if row.kind === 'sms'}
									<span class="grid shrink-0 justify-items-end gap-1">
										<StatusPill pill={row.status} class="self-auto" />
										<span data-slot="sms-history-units" class="text-label-md text-muted-foreground"
											>{row.units}</span
										>
									</span>
								{:else}
									<span class="grid shrink-0 justify-items-end gap-1">
										<span
											data-slot="sms-history-units"
											class="text-body-sm font-semibold text-success-text">{row.units}</span
										>
										{#if row.revoked}
											<span
												data-slot="sms-history-revoked"
												class="text-label-md text-muted-foreground">{row.revoked}</span
											>
										{/if}
									</span>
								{/if}
							</li>
						{/each}
					</ul>
				</section>
			{/each}
			{#if history.hasMore}
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_sms_history_more({}, options)}
					loading={history.fetchingMore}
					onclick={() => void history.more()}
					data-testid="doctor-sms-history-more"
					class="mt-5"
				/>
			{/if}
		{/if}
	</div>
</section>
