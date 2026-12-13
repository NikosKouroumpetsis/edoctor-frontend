<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { portal } from '$shared/lib/headless';
	import TillNewReceiptAsk, { useTillNewReceipt } from '$modules/till/ui/new-receipt';
	import Receipt from '$modules/till/ui/receipt';
	import Again from '../components/again.svelte';
	import View from '../components/view.svelte';
	import { useTillSaleDone } from '../hooks';
	import type { TillSaleDoneProps } from '../types';

	let { locale, documentId, links }: TillSaleDoneProps = $props();

	const options = $derived({ locale });
	const done = useTillSaleDone({
		locale: () => locale,
		documentId: () => documentId,
		links: () => links
	});
	const title = $derived(done.page?.title ?? m.payments_sale_done_title({}, options));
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
</script>

<svelte:head>
	<title>{heading}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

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
/>
<TillNewReceiptAsk receipt={fresh} {locale} />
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
