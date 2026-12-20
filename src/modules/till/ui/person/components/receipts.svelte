<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { browser } from '$app/environment';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { readServerNow } from '$shared/lib/server-clock';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { StatusRow } from '$shared/ui/molecules/status-row';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { tillPersonDocumentsQuery } from '$modules/till/api/documents';
	import { TILL_PERSON_CARD_ROWS } from '$modules/till/config';
	import {
		tillPersonAllText,
		tillPersonDocumentOfList,
		tillPersonDocumentRow,
		tillPersonTotalsText
	} from '$modules/till/lib/person';
	import type { TillPersonReceiptsProps } from '../types';

	let { locale, person, links }: TillPersonReceiptsProps = $props();

	const options = $derived({ locale });
	const now = readServerNow();
	// 🔴 D-W64-A6: ONE read — the three latest with the money of all of them (the list's own, `limit=3`).
	const read = createQuery(() => ({ ...tillPersonDocumentsQuery(person), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (66's gotcha).
	const facts = $derived({ data: read.data, isError: read.isError });
	const page = $derived(facts.data ?? null);
	const rows = $derived(
		(page?.items ?? [])
			.slice(0, TILL_PERSON_CARD_ROWS)
			.map((document) => tillPersonDocumentRow(tillPersonDocumentOfList(document), now, locale))
	);
	// 🔴 D-W64-A4 · D-W64-AF: the line and the «(ν)» are the server's (`summary`, its `count` the list's `total`) — never the rows'.
	const totals = $derived(tillPersonTotalsText(page?.summary ?? null, 'patient', locale));
	const all = $derived(tillPersonAllText(page?.summary?.count ?? null, 'patient', locale));

	// 🔴 D-W64-A8 (`docs.js` `toDocs`): a receipt (131) and «Όλες …» (the list for one) open one step on, so «‹» comes back
	// to this card.
	const steps = useHistorySteps('tillPerson');
	const open = (href: string) => (event: MouseEvent) => {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(href, 1);
	};
	const WAIT_ROWS = [0, 1];
</script>

<!-- 🔴 Wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» (D-W64-A6; `docs.js` `ptDocs`, `139-person/shots/
     w-1440-pt-full.png`): 73's «Αποδείξεις», after «Προηγούμενα ραντεβού» — «5 αποδείξεις · 260,00 €» (credit notes apart),
     the three latest (each ONE link to its 131: «ΑΠΥ-Α 117 · Πέμπτη 12 Νοεμβρίου», «60,00 € · Κάρτα», its state) and «Όλες
     οι αποδείξεις (5)»; none yet «Καμία ακόμη.»; a read that failed, the error line with «Ξανά» (never «Καμία ακόμη»). The
     screen draws it only with both licences (D-W64-A9). Every word of the server a text node (U-65.6). -->
<section data-testid="till-person-receipts" class="mt-section">
	<h2 class="mb-1 text-label-lg font-semibold text-muted-foreground">
		{m.payments_person_section_receipts({}, options)}
	</h2>
	{#if page}
		{#if rows.length > 0}
			{#if totals}
				<p
					data-testid="till-person-receipts-totals"
					class="mb-2 text-body-sm text-muted-foreground"
				>
					{totals}
				</p>
			{/if}
			<div class="flex flex-col border-t border-line">
				{#each rows as row (row.id)}
					<StatusRow
						title={row.title}
						subtitle={row.subtitle}
						pill={row.pill}
						href={links.document(row.id)}
						onclick={open(links.document(row.id))}
						testId={`till-person-receipts-row-${row.id}`}
					/>
				{/each}
			</div>
			{#if all}
				<Button
					tone="outline"
					hover={false}
					href={links.list}
					onclick={open(links.list)}
					label={all}
					textClass="text-body-md"
					class="mt-4 w-full"
					data-testid="till-person-receipts-all"
				/>
			{/if}
		{:else}
			<p data-testid="till-person-receipts-none" class="mt-1 text-body-sm text-muted-foreground">
				{m.payments_person_none({}, options)}
			</p>
		{/if}
	{:else if facts.isError}
		<InlineNotice
			variant="danger"
			message={m.payments_person_failed({}, options)}
			actionLabel={m.payments_person_retry({}, options)}
			onAction={() => void read.refetch()}
			testId="till-person-receipts-error"
			actionTestId="till-person-receipts-retry"
		/>
	{:else}
		<div
			data-testid="till-person-receipts-loading"
			aria-busy="true"
			aria-label={m.payments_person_section_receipts({}, options)}
			class="grid gap-3"
		>
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{/if}
</section>
