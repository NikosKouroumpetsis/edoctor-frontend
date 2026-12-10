<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import Fail from '../components/fail.svelte';
	import View from '../components/view.svelte';
	import { useTillSaleFail, useTillSaleRun } from '../hooks';
	import type { TillSaleRunProps } from '../types';

	let { locale, cartId, attemptId, from = null, links }: TillSaleRunProps = $props();

	const options = $derived({ locale });
	const run = useTillSaleRun({
		locale: () => locale,
		cartId: () => cartId,
		attemptId: () => attemptId,
		links: () => links
	});
	const fail = useTillSaleFail({
		reader: () => run,
		locale: () => locale,
		cartId: () => cartId,
		attemptId: () => attemptId,
		from: () => from,
		links: () => links
	});
	// 🔴 D-W62-D4 · DD: the SAME address — the payment's outcome draws 114, else 113 (refreshing it is the same page).
	const failed = $derived(run.view === 'ready' && run.route === 'fail' && !fail.waiting);
	// The other ends leave for 112 at once (D-W62-DD): the wait stays drawn until they do.
	const drawn = $derived(run.route === null || run.route === 'run' || run.route === 'done');
	const title = $derived(
		(failed ? fail.page?.title : run.page?.title) ?? m.payments_payment_title({}, options)
	);
</script>

<svelte:head>
	<title>{title} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if failed && fail.page}
	<Fail
		page={fail.page}
		busy={fail.busy}
		{links}
		onPick={(value) => fail.choose(value)}
		onDeclare={() => void fail.declare()}
		onAsk={() => void fail.ask()}
		onAgain={() => void fail.tryAgain()}
		onLater={() => fail.later()}
		onContinue={() => void fail.resume()}
	/>
{:else}
	<View
		{locale}
		view={drawn ? run.view : 'loading'}
		page={drawn ? run.page : null}
		offline={run.offline}
		busy={run.busy}
		{links}
		onCancel={() => void run.cancel()}
		onKeepWaiting={() => run.keepWaiting()}
		onRetry={() => run.retry()}
	/>
{/if}
