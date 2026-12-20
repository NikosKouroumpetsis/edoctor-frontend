<script lang="ts">
	import { page } from '$app/state';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import TillSaleDone, { type TillDocumentBack } from '$modules/till/ui/done';
	import type { TillDocumentPageLinks } from '../types';

	let {
		locale,
		documentId,
		links,
		offices,
		back,
		onGone
	}: {
		locale: SupportedLocale;
		documentId: string;
		links: TillDocumentPageLinks;
		offices: readonly TillOfficePlace[];
		/** The page's «‹» below 1128 (its address and its press): the list of 130, or 139's list for one. */
		back: TillDocumentBack;
		/** A document not the doctor's (403 / 404): where the page goes. */
		onGone: () => void;
	} = $props();

	// 🔴 D-W64-38 (U-102, D-W51-73): «Έκδοση πιστωτικού» opens 132 one step on, so its «‹» comes back to this 131.
	const creditSteps = useHistorySteps('tillCredit');
	function openCredit(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		creditSteps.open(links.credit(documentId), 1);
	}
	// 🔴 D-W64-34: the credit note 132 just issued in cash says so — the navigation's memory, of this document alone.
	const creditIssued = $derived(page.state.tillCreditIssued?.documentId === documentId);
	// 🔴 D-W64-5A (U-102, D-W51-73): «Διόρθωση» opens 134 one step on, so its «‹» comes back to this 131.
	const fixSteps = useHistorySteps('tillFix');
	function openFix(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		fixSteps.open(links.fix(documentId), 1);
	}
	// 🔴 D-W64-54: the correction 134 just sent says so — the navigation's memory, of this document alone.
	const fixed = $derived.by(() => {
		const memory = page.state.tillFixed;
		if (memory?.documentId !== documentId) return null;
		return { correction: memory.correction, registry: memory.registry, from: memory.from };
	});
</script>

<!-- 🔴 D-W64-2E (screen 131) · D-W64-A8 (screen 139): ONE document's page — 115's shared piece «later» with its «‹», its
     «Έκδοση πιστωτικού» (132) and «Διόρθωση» (134) one step on, and what they just did — beside the list of 130 or beside
     the list of one person alike. -->
{#key documentId}
	<TillSaleDone
		{locale}
		{documentId}
		links={{ till: links.till, cart: links.cart }}
		mode="later"
		documentLinks={links}
		{offices}
		{back}
		{onGone}
		{creditIssued}
		onOpenCredit={openCredit}
		{fixed}
		onOpenFix={openFix}
	/>
{/key}
