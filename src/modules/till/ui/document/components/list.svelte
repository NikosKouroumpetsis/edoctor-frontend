<script lang="ts">
	import { useHistorySteps } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import type { TillReportAddress } from '$modules/till/lib/reports';
	import TillDocuments from '$modules/till/ui/documents';

	let {
		locale,
		offices,
		documentHref,
		selected,
		reportsHref
	}: {
		locale: SupportedLocale;
		offices: readonly TillOfficePlace[];
		documentHref: (documentId: string) => string;
		/** The document whose row is open (131's, or the one 132 credits). */
		selected: string;
		/** 🔴 D-W64-8C (w64-w8b Ε2): «Αναφορές» of the period's total — 137's address of a period (the screen's). */
		reportsHref: (address: TillReportAddress) => string;
	} = $props();

	// 🔴 D-W64-8C: the same band, the same button — 137 one step on from the page beside the list, so its «‹» comes back here.
	const reportSteps = useHistorySteps('tillReports');
	const onReports = (href: string) => reportSteps.open(href, 1);
</script>

<!-- 🔴 D-W64-2E · D-W64-38 (`131-doc/shots/w-1440-full.png`, `132-credit/shots/w-1440.png`): the list of 130 at the left
     from 1128 — its search, period and filters as they were, the open document's row ringed; beside 131 and beside 132
     alike. Rewritten by w64-w3e F6: 96's pills over both columns (`TillDocumentFrame`), the list starts with its search
     (`docs.css:11`, 24 over it, and the search's own 4). -->
<div
	data-testid="till-document-list"
	class="flex w-full flex-col px-gutter-sm pt-5 pb-pane-inset-lg laptop:pl-pane-inset"
>
	<TillDocuments {locale} {offices} {documentHref} {selected} inPlace {reportsHref} {onReports} />
</div>
