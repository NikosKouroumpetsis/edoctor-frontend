<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { ChipGroup } from '$shared/ui/molecules/chip-group';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Chip } from '$shared/ui/primitives/chip';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import {
		TILL_EXPORT_KINDS,
		tillExportDoneLine,
		tillExportFailureNote,
		tillExportHeading,
		tillExportPending,
		tillExportPeriodTitle,
		tillExportRows,
		tillExportSendRows,
		tillExportSummaryLine,
		type TillExportKind
	} from '$modules/till/lib/export';
	import { tillLicenceNote } from '$modules/till/lib/licence';
	import { TillReportsOffice } from '$modules/till/ui/reports';
	import Sheets from '../components/sheets.svelte';
	import { useTillExport } from '../hooks';
	import type { TillExportProps } from '../types';

	let { locale, links, address, places }: TillExportProps = $props();

	const options = $derived({ locale });
	const page = useTillExport({
		locale: () => locale,
		address: () => address,
		places: () => places
	});
	// 🔴 D-W64-97 (`docs.js` `expPage` `ro`): an ended licence — everything as an active one, the note on top.
	const expired = $derived(page.readOnly ? tillLicenceNote(page.endsAt, locale, 'export') : null);
	const failed = $derived(page.failure ? tillExportFailureNote(page.failure, locale) : null);
	const rows = $derived(
		page.summary
			? tillExportRows(page.periods, page.summary, page.sends, page.office, page.today, locale)
			: []
	);
	const preview = $derived(page.preview);
	const pending = $derived(preview ? tillExportPending(preview, locale) : null);
	const sendRows = $derived(tillExportSendRows(page.sends, page.today, locale));
	const title = $derived(tillExportPeriodTitle(page.period, locale));
	const kindLabel = (kind: TillExportKind) =>
		kind === 'month'
			? m.till_export_month({}, options)
			: kind === 'quarter'
				? m.till_export_quarter({}, options)
				: m.till_export_year({}, options);

	// 🔴 D-W64-96 (D-W64-86's way): «‹» goes back the step it came from (137, or the line of 136), else to 137 in place.
	const steps = useHistorySteps('tillExport');
	function onBack(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.reports);
	}
	// 🔴 D-W64-96: «Θέλουν προσοχή» opens 135 one step on — its «‹» comes back here.
	const attentionSteps = useHistorySteps('tillAttention');
	function onAttention(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		attentionSteps.open(links.attention, 1);
	}
	// 🔴 D-W64-96 (`docs.js` `z-xgo`): after a send the page shows its note on top.
	async function send() {
		if ((await page.send()) === 'done') window.scrollTo({ top: 0 });
	}
	const linkClass =
		'inline-flex min-h-touch min-w-touch items-center justify-center rounded-md px-4.5 text-body-md font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50';
</script>

<svelte:head>
	<title>{m.till_export_title({}, options)} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet section(heading: string, testId: string, body: Snippet, first = false)}
	<section data-testid={testId} class={first ? 'mt-5' : 'mt-section'}>
		<h2 class="text-title-sm font-semibold text-foreground">{heading}</h2>
		{@render body()}
	</section>
{/snippet}

<!-- 🔴 Wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» (D-W64-91 … 97; `review/wave6/docs.js` `expPage`, `docs.css` `.z-x*`,
     `138-export/shots/w-1440-full.png`, `w-768.png`, `w-1920.png`, `w-mweb.png`, `m-*.png`): «‹», the title and its line, an
     ended licence's note, «Δεν παραδόθηκε: {περίοδος}», «Στάλθηκε στον λογιστή»; «Περίοδος» — «Μήνας · Τρίμηνο · Έτος», «Ιατρείο»
     with more than one office, the periods as rows of ONE choice (U-112) with «Παλαιότεροι μήνες»; «Τι θα πάρει» — what
     waits with «Θέλουν προσοχή», the period, its counts and the three parts of the PDF (no «Δείγμα του PDF», D-W64-96), or
     «Καμία απόδειξη»; «Λογιστής» — the address ONLY masked with «Αλλαγή» (or «Προσθήκη»), «Κάθε μήνα αυτόματα»; «Αποστολή
     στον λογιστή» and «Λήψη PDF»; «Αποστολές». 96's one column (720 from 744; below it the application's, the capsule under
     it, U-81.2); from 1128 the period on the left and the rest on the right (1120). -->
<main
	data-testid="till-export"
	data-view={page.view}
	data-kind={page.kind}
	aria-busy={page.view === 'loading' || undefined}
	class="mx-auto flex w-full max-w-content flex-col px-gutter-sm pt-2 pb-section tablet:max-w-document-wide laptop:max-w-listing"
>
	<IconButton
		icon="chevron-back"
		appearance="tint"
		surface="soft"
		size="sm"
		iconSize="md"
		aria-label={m.till_export_back({}, options)}
		href={links.reports}
		onclick={onBack}
		data-testid="till-export-back"
		class="self-start"
	/>
	<h1 data-testid="till-export-title" class="mt-3 text-heading-lg text-foreground">
		{m.till_export_title({}, options)}
	</h1>
	<p data-testid="till-export-lead" class="mt-1 text-body-md text-muted-foreground">
		{m.till_export_lead({}, options)}
	</p>
	{#if expired}
		<NoticeCard
			tone="warm"
			title={expired.title}
			lines={expired.lines}
			testId="till-export-expired"
			class="mt-4"
		/>
	{/if}

	{#if page.view === 'failed'}
		<!-- Never a count or an amount we do not know (137's way). -->
		<EmptyState
			titleAs="h2"
			title={m.till_export_error_title({}, options)}
			description={m.till_reports_error_body({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onActionPress={() => page.retry()}
			testId="till-export-error"
			actionTestId="till-export-retry"
			class="pt-section"
		/>
	{:else if page.view === 'loading'}
		<div data-testid="till-export-loading" aria-hidden="true" class="mt-5 grid gap-4">
			<Skeleton class="h-4 w-1/4 rounded-md" />
			<Skeleton class="h-control-md w-1/2 rounded-md" />
			<Skeleton class="h-placeholder-xl w-full rounded-lg" />
		</div>
	{:else}
		{#if failed}
			<!-- 🔴 D-W64-96 (`docs.js` `expPage` `failed`): the send that did not reach the accountant, until it is sent again. -->
			<NoticeCard
				tone="warm"
				title={failed.title}
				lines={[failed.line]}
				testId="till-export-failed"
				class="mt-4"
			/>
		{/if}
		{#if page.done}
			<!-- 🔴 D-W64-96 (`docs.js` `expPage` `done`): the send just made, until another period is chosen. -->
			<NoticeCard
				tone="done"
				role="status"
				title={m.till_export_done_title({}, options)}
				lines={[tillExportDoneLine(page.done, page.today, locale)]}
				testId="till-export-done"
				class="mt-4"
			/>
		{/if}

		<div class="laptop:grid laptop:grid-cols-2 laptop:items-start laptop:gap-x-section-lg">
			<div>
				{#snippet periodBody()}
					<!-- 🔴 D-W64-96 (`docs.js` `.z-rchips`): the three kinds, ONE chosen (filled dark, 137's chips). -->
					<ChipGroup type="single" aria-label={m.till_export_period({}, options)} class="mt-3">
						{#each TILL_EXPORT_KINDS as kind (kind)}
							<Chip
								label={kindLabel(kind)}
								selected={page.kind === kind}
								variant="contrast"
								size="tab"
								hover={false}
								onclick={() => page.chooseKind(kind)}
								data-testid={`till-export-kind-${kind}`}
							/>
						{/each}
					</ChipGroup>
					{#if page.many && page.offices}
						<TillReportsOffice
							offices={page.offices}
							chosen={page.office}
							{locale}
							onPick={(id) => page.pickOffice(id)}
							testId="till-export-office"
						/>
					{/if}
					<!-- 🔴 D-W64-96 · U-112 (`docs.js` `expRows`, `.z-xlist`): the periods as rows of ONE choice, framed — the period
					     over «{ν} αποδείξεις · {ποσό} · έως σήμερα · Στάλθηκε στις …»; the arrows move the choice. -->
					<div class="mt-3">
						<RadioRows
							label={m.till_export_period({}, options)}
							value={page.period.key}
							options={rows.map((row) => ({ value: row.key, label: row.label, note: row.note }))}
							onChange={(key) => page.pick(key)}
							frame="always"
							notePlace="under"
							testId="till-export-periods"
						/>
					</div>
					{#if page.kind === 'month'}
						<div class="mt-1 flex flex-row justify-center">
							<button
								type="button"
								aria-expanded={page.more}
								data-testid="till-export-more"
								class={linkClass}
								onclick={() => page.toggleMore()}
							>
								{page.more ? m.till_export_fewer({}, options) : m.till_export_older({}, options)}
							</button>
						</div>
					{/if}
				{/snippet}
				{@render section(m.till_export_period({}, options), 'till-export-period', periodBody, true)}
			</div>

			<div>
				{#snippet whatBody()}
					{#if pending}
						<!-- 🔴 D-W64-96 (`docs.js` `expPage` `pend`): what still waits in the period, with 135. -->
						<NoticeCard
							tone="warm"
							title={pending.title}
							lines={[pending.line]}
							testId="till-export-pending"
							class="mt-3"
						>
							{#snippet action()}
								<Button
									tone="outline"
									hover={false}
									label={m.till_home_attention({}, options)}
									href={links.attention}
									onclick={onAttention}
									class="mt-2.5 self-start"
									data-testid="till-export-attention"
								/>
							{/snippet}
						</NoticeCard>
					{/if}
					{#if page.what === 'loading'}
						<div data-testid="till-export-what-loading" aria-hidden="true" class="mt-3 grid gap-3">
							<Skeleton class="h-4 w-2/3 rounded-md" />
							<Skeleton class="h-placeholder-xl w-full rounded-lg" />
						</div>
					{:else if page.what === 'empty'}
						<EmptyState
							titleAs="h3"
							title={m.till_export_none({}, options)}
							description={m.till_export_none_body({ period: title }, options)}
							testId="till-export-empty"
							class="pt-6"
						/>
					{:else if preview}
						<!-- 🔴 D-W64-95 (`docs.js` `.z-xwhat`): the period with its counts, and the three parts of the PDF. -->
						<div
							data-testid="till-export-card"
							class="mt-3 rounded-lg border border-line-2 bg-card p-4"
						>
							<p
								data-testid="till-export-heading"
								class="text-body-md font-semibold text-foreground"
							>
								{tillExportHeading(page.period, locale)}
							</p>
							<p
								data-testid="till-export-summary"
								class="mt-0.5 text-body-sm text-muted-foreground"
							>
								{tillExportSummaryLine(preview, locale)}
							</p>
							<ul
								data-testid="till-export-parts"
								class="mt-3 grid list-disc gap-1.5 ps-4.5 text-body-sm text-muted-foreground"
							>
								<li>
									<b class="font-semibold text-foreground"
										>{m.till_export_part_summary_title({}, options)}</b
									>
									{m.till_export_part_summary({}, options)}
								</li>
								<li>
									<b class="font-semibold text-foreground"
										>{m.till_export_part_documents_title({}, options)}</b
									>
									{m.till_export_part_documents({}, options)}
								</li>
								<li>
									<b class="font-semibold text-foreground"
										>{m.till_export_part_gaps_title({}, options)}</b
									>
									{m.till_export_part_gaps({}, options)}
								</li>
							</ul>
						</div>
					{/if}
				{/snippet}
				{@render section(m.till_export_what({}, options), 'till-export-what', whatBody, true)}

				{#snippet accountantBody()}
					<!-- 🔴 D-W64-92 · U-169 (`docs.js` `.z-xacc`, 93's row): the address ONLY masked, its line, «Αλλαγή»; none yet
					     «Δεν έχετε δώσει email λογιστή» with «Προσθήκη». -->
					<div data-testid="till-export-accountant-row" class="border-b border-line py-4">
						<p
							data-testid="till-export-accountant-email"
							class="text-body-md font-semibold break-all text-foreground"
						>
							{page.email ?? m.till_export_no_accountant({}, options)}
						</p>
						<p class="mt-0.5 text-body-sm text-muted-foreground">
							{page.email
								? m.till_export_accountant_line({}, options)
								: m.till_export_no_accountant_line({}, options)}
						</p>
						<TextButton
							label={page.email
								? m.profile_account_settings_change({}, options)
								: m.till_export_add({}, options)}
							underline
							tone="foreground"
							textClass="text-body-sm underline-offset-3"
							aria-haspopup="dialog"
							data-testid={page.email ? 'till-export-change' : 'till-export-add'}
							class="-mt-2 -mb-3.5"
							onclick={() => page.openEmail()}
						/>
					</div>
					{#if page.email}
						<!-- 🔴 D-W64-94 (`docs.js` `.z-xauto`, 93's `.w-ntsw`): «Κάθε μήνα αυτόματα», written at once. -->
						<SwitchCard
							look="row"
							title={m.till_export_auto({}, options)}
							line={m.till_export_auto_line({}, options)}
							checked={page.auto}
							onChange={() => void page.toggleAuto()}
							testId="till-export-auto"
						/>
					{/if}
				{/snippet}
				{@render section(
					m.till_export_accountant({}, options),
					'till-export-accountant',
					accountantBody
				)}

				{#if page.what === 'ready'}
					<!-- 🔴 D-W64-93 · D-W64-91 (`docs.js` `.z-xacts`): «Αποστολή στον λογιστή» (or «Ξανά …» once this period went
					     out) and «Λήψη PDF» («Ετοιμάζεται το PDF…» on its way); none for a period without a receipt. -->
					<div data-testid="till-export-actions" class="mt-6 grid grid-cols-1 gap-3 pt-1">
						<Button
							tone="contrast"
							bordered={false}
							hover={false}
							label={page.sentBefore && !page.done
								? m.till_export_send_again({}, options)
								: m.till_export_send({}, options)}
							textClass="text-body-lg"
							class="w-full"
							aria-haspopup="dialog"
							disabled={page.downloading}
							onclick={() => page.askSend()}
							data-testid="till-export-send"
						/>
						<Button
							tone="outline"
							hover={false}
							label={page.downloading
								? m.till_export_preparing({}, options)
								: m.till_document_pdf({}, options)}
							textClass="text-body-lg"
							class="w-full"
							disabled={page.downloading}
							aria-busy={page.downloading || undefined}
							onclick={() => void page.download()}
							data-testid="till-export-download"
						/>
					</div>
				{/if}

				{#if sendRows.length > 0}
					{#snippet sendsBody()}
						<!-- 🔴 D-W64-93 (`docs.js` `expPage` `hist`): the newest first — the period over «{πότε} · αυτόματα / από
						     εσάς», «Στάλθηκε» or «Δεν παραδόθηκε». -->
						<ul data-testid="till-export-sends-rows" class="mt-2">
							{#each sendRows as row (row.id)}
								<li
									data-testid="till-export-send-row"
									data-failed={row.failed || undefined}
									class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-t border-line py-2.5 first:border-t-0"
								>
									<span class="min-w-0 text-body-md text-foreground">
										{row.title}
										<small class="block text-label-md font-normal text-muted-foreground"
											>{row.line}</small
										>
									</span>
									{#if row.failed}
										<StatusPill
											pill={{ label: m.till_export_sends_failed({}, options), tone: 'refused' }}
										/>
									{:else}
										<span class="text-label-lg text-muted-foreground"
											>{m.till_export_sends_sent({}, options)}</span
										>
									{/if}
								</li>
							{/each}
						</ul>
					{/snippet}
					{@render section(m.till_export_sends({}, options), 'till-export-sends', sendsBody)}
				{/if}
			</div>
		</div>
	{/if}
</main>

<Sheets {page} {locale} onSend={send} />
