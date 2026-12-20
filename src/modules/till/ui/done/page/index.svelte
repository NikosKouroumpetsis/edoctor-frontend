<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { portal } from '$shared/lib/headless';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import TillNewReceiptAsk, { useTillNewReceipt } from '$modules/till/ui/new-receipt';
	import Receipt from '$modules/till/ui/receipt';
	import Again from '../components/again.svelte';
	import Document from '../components/document.svelte';
	import View from '../components/view.svelte';
	import { useTillSaleDone } from '../hooks';
	import type { TillDocumentLinks, TillSaleDoneProps } from '../types';

	let {
		locale,
		documentId,
		links,
		mode = 'issued',
		documentLinks,
		offices = [],
		back = null,
		onGone,
		creditIssued = false,
		onOpenCredit,
		fixed = null,
		onOpenFix
	}: TillSaleDoneProps = $props();

	const options = $derived({ locale });
	const later = $derived(mode === 'later');
	const done = useTillSaleDone({
		locale: () => locale,
		documentId: () => documentId,
		links: () => links,
		mode: () => mode,
		offices: () => offices,
		onGone: () => onGone?.(),
		creditIssued: () => creditIssued,
		fixed: () => fixed
	});
	// 🔴 D-W64-2G: 115's «Εκδόθηκε», 131's the document's number.
	const title = $derived(
		later
			? (done.documentPage?.title ?? m.till_documents_pill({}, options))
			: (done.page?.title ?? m.payments_sale_done_title({}, options))
	);
	// 🔴 D-W63-6A (`study/w63-print-web.md` §4): while it prints, the page's title is the receipt's — «Απόδειξη {σειρά}
	// {αριθμός}», the name «Αποθήκευση ως PDF» gives the file — derived from the sheet being printed, never written by hand.
	const heading = $derived(
		done.sheet
			? m.payments_sale_done_print_title({ number: done.sheet.title.number }, options)
			: `${title} | ${m.brand_name({}, options)}`
	);
	// 🔴 D-W62-EA · ED · EI: «Νέα απόδειξη» = 96's ONE action (and its question «Υπάρχει ανοιχτή απόδειξη»), in this office.
	const fresh = useTillNewReceipt({
		locale: () => locale,
		links: () => ({ cart: links.cart, till: links.till }),
		announce: true
	});
	function startNew() {
		if (done.issued) void fresh.start(done.issued.officeId);
	}
	// 🔴 w64-w5b (D-W64-5A, U-102): 115's «Διόρθωση» opens 134 one step on — its «‹» comes back to 115.
	const fixSteps = useHistorySteps('tillFix');
	const fixHref = $derived(links.fix ? links.fix(documentId) : null);
	function openFix(event: MouseEvent) {
		if (!isPlainClick(event) || !fixHref) return;
		event.preventDefault();
		fixSteps.open(fixHref, 1);
	}
	// 🔴 D-W64-2H: a 131 without its links leads nowhere (none is drawn).
	const NO_LINKS: TillDocumentLinks = {
		document: () => '',
		credit: () => '',
		payment: () => '',
		refund: () => '',
		fix: () => '',
		customer: () => '',
		patient: null,
		appointment: null
	};
</script>

<svelte:head>
	<title>{heading}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if later}
	<!-- 🔴 D-W64-21 … 2L (screen 131): the same read, «Στείλτε ξανά» and browser's print — the page of any document. -->
	<Document
		{locale}
		view={done.view}
		page={done.documentPage}
		links={documentLinks ?? NO_LINKS}
		{back}
		printing={done.printing}
		downloading={done.downloading}
		onSendAgain={() => done.openAgain()}
		onPrint={() => done.print()}
		onDownload={() => void done.download()}
		{onOpenCredit}
		{onOpenFix}
		busy={done.busy}
		onRetryDelivery={() => void done.retryDelivery()}
		onReprint={() => void done.reprint()}
		onPrintHere={() => done.printHere()}
		onRetry={() => done.retry()}
	/>
{:else}
	<!-- 🔴 D-W62-E4 … E9: the page, its «Στείλτε ξανά» and the browser's print. -->
	<View
		{locale}
		view={done.view}
		page={done.page}
		{links}
		printing={done.printing}
		busy={done.busy}
		creating={fresh.busy}
		onPrint={() => done.print()}
		onRetryDelivery={() => void done.retryDelivery()}
		onReprint={() => void done.reprint()}
		onPrintHere={() => done.printHere()}
		onSendAgain={() => done.openAgain()}
		onNewReceipt={startNew}
		onRetry={() => done.retry()}
		{fixHref}
		onOpenFix={openFix}
	/>
	<TillNewReceiptAsk receipt={fresh} {locale} />
{/if}
<Again
	{locale}
	open={done.againOpen}
	state={done.againState}
	again={done.again}
	phone={done.draft.phone}
	email={done.draft.email}
	busy={done.busy}
	onChoose={(way) => done.choose(way)}
	onTypePhone={(raw) => done.typePhone(raw)}
	onTypeEmail={(raw) => done.typeEmail(raw)}
	onSend={() => void done.send()}
	onClose={() => done.closeAgain()}
	onRetry={() => done.retryAgain()}
/>
<!-- 🔴 D-W62-E9: the receipt for the printer ALONE, only while a press prints it — moved to the page's body, never seen on the
     screen (`hidden print:block`); while it stands there the printer gets nothing else (`layout.css`, `[data-print-sheet]`:
     the doctor's frame, this page, toasts and windows stay off the paper). It leaves with the print. -->
{#if done.sheet}
	<div
		use:portal
		data-print-sheet=""
		data-testid="till-sale-done-print-sheet"
		class="hidden print:block"
	>
		<Receipt sheet={done.sheet} />
	</div>
{/if}
