<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { TillSaleFailView, TillSaleRunPageView } from '$modules/till/ui/run';
	import { useTillRefund } from '../hooks';
	import type { TillRefundLinks } from '../types';

	let {
		locale,
		documentId,
		attemptId,
		links
	}: {
		locale: SupportedLocale;
		documentId: string;
		attemptId: string;
		links: TillRefundLinks;
	} = $props();

	const options = $derived({ locale });
	const refund = useTillRefund({
		locale: () => locale,
		documentId: () => documentId,
		attemptId: () => attemptId,
		links: () => links
	});
	// «Πίσω στην απόδειξη» is the original's 131; 113's «Πίσω στο ταμείο» stays «Ταμείο».
	const ways = $derived({ till: links.till, cart: refund.back, pay: refund.back, fromPay: null });
	const title = $derived(
		refund.failPage?.title ?? refund.page?.title ?? m.till_refund_page_title({}, options)
	);
</script>

<svelte:head>
	<title>{title} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- 🔴 Wave 6.4 · screen 133 «Επιστροφή σε εξέλιξη» (D-W64-48; `docs.js` `rfBody`, `133-refund/shots/w-1440*.png`,
     `w-mweb.png`): 113 «Κάρτα σε εξέλιξη» and 114 «Δεν ολοκληρώθηκε» of the payment — the same pieces, the refund's words:
     the run (sent, open, not opened yet, at the terminal, «Επιστράφηκε») or «Δεν έγινε» (the bank said no, «Άκυρο», out of
     time, not known) with «Δοκιμάστε ξανά», «Μετρητά αντί για κάρτα · {ποσό}», «Πίσω στην απόδειξη». No «‹»: while it runs
     the only way out is «Ακύρωση» before anything opened. -->
<div
	data-testid="till-refund"
	data-view={refund.view}
	data-state={refund.page?.state}
	data-kind={refund.failPage?.kind}
>
	{#if refund.failPage}
		<TillSaleFailView
			page={refund.failPage}
			busy={refund.busy}
			links={ways}
			onPick={(value) => refund.choose(value)}
			onDeclare={() => void refund.declare()}
			onAsk={() => void refund.ask()}
			onAgain={() => void refund.tryAgain()}
			onCash={() => void refund.cash()}
			onLater={() => refund.later()}
		/>
	{:else}
		<TillSaleRunPageView
			{locale}
			view={refund.view}
			page={refund.page}
			offline={refund.offline}
			busy={refund.busy}
			links={ways}
			onCancel={() => void refund.cancel()}
			onKeepWaiting={() => refund.keepWaiting()}
			onRetry={() => refund.retry()}
			onCash={() => void refund.cash()}
		/>
	{/if}
</div>
