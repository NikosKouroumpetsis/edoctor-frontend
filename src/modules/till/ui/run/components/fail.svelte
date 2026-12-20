<script lang="ts">
	import { cn } from '$shared/lib/utils';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { Button } from '$shared/ui/primitives/button';
	import { RunningLine } from '$shared/ui/primitives/running-line';
	import type { TillSaleFailButton, TillSaleFailPage } from '$modules/till/lib/sale-fail';

	let {
		page,
		busy = false,
		links,
		onPick,
		onDeclare,
		onAsk,
		onAgain,
		onLater,
		onContinue,
		onCash
	}: {
		page: TillSaleFailPage;
		/** A statement or a checkout on its way: its button busy, presses refused. */
		busy?: boolean;
		links: { till: string; cart: string; pay: string; fromPay: string | null };
		onPick?: (value: string) => void;
		onDeclare?: () => void;
		onAsk?: () => void;
		onAgain?: () => void;
		onLater?: () => void;
		onContinue?: () => void;
		/** 🔴 D-W64-44 (screen 133): «Μετρητά αντί για κάρτα · {ποσό}». */
		onCash?: () => void;
	} = $props();

	type FailButton = {
		label: string;
		tone: 'contrast' | 'outline';
		href?: string;
		onPress?: () => void;
		loading?: boolean;
		testId: string;
	};

	/** 🔴 D-W62-D6 · D7 · D9 · DB · U-282 (`sale.js` `failBody`): what each button of the page does, by the prototype's names. */
	function buttonOf({ action, label, tone }: TillSaleFailButton): FailButton {
		const testId = `till-sale-fail-${action}`;
		switch (action) {
			// 🔴 D-W62-EC: «Δοκιμάστε ξανά» always calls (the gate is gone); missing anything, its hook opens 112.
			case 'again':
				return { label, tone, onPress: onAgain, loading: busy, testId };
			case 'cash':
				return { label, tone, onPress: onCash, loading: busy, testId };
			case 'other':
				return { label, tone, href: links.pay, testId };
			case 'to-cart':
				return { label, tone, href: links.cart, testId };
			case 'declare':
				return { label, tone, onPress: onDeclare, loading: busy, testId };
			case 'ask':
				return { label, tone, onPress: onAsk, testId };
			case 'later':
				return { label, tone, onPress: onLater, testId };
			case 'to-pay':
				return { label, tone, href: links.fromPay ?? links.pay, testId };
			case 'to-till':
				return { label, tone, href: links.till, testId };
			default:
				return { label, tone, onPress: onContinue, loading: busy, testId };
		}
	}

	const primary = $derived(page.primary.map(buttonOf));
	const back = $derived(page.back ? buttonOf(page.back) : null);
	const shownId = 'till-sale-fail-shown-title';
	const noticeBefore = $derived(page.notice?.at === 'before');
	const backAfterNotice = $derived(
		page.notice !== null && (page.notice.at === 'after' || page.primary.length === 0)
	);
</script>

{#snippet press(button: FailButton, className: string)}
	<Button
		label={button.label}
		tone={button.tone}
		radius="full"
		hover={false}
		textClass="text-body-lg"
		href={button.href}
		loading={button.loading}
		onclick={() => button.onPress?.()}
		data-testid={button.testId}
		class={cn('w-full', className)}
	/>
{/snippet}

{#snippet box(notice: NonNullable<TillSaleFailPage['notice']>, className: string)}
	<NoticeCard
		tone="neutral"
		title={notice.title}
		lines={[notice.line]}
		testId="till-sale-fail-notice"
		class={className}
	/>
{/snippet}

<!-- Screen 114 «Η πληρωμή δεν ολοκληρώθηκε» (D-W62-D4 … DB, `sale.js` `failPage`, `sale.css` `.q-fail`): 113's ONE column of
     560 in the middle at every width and its card WITHOUT the steps (the line runs only while a device's answer is awaited);
     the title and its sentence of the case, NO red for the case (the title says it); «Τι έδειξε το τερματικό;» as rows; the
     buttons of the whole width, the way back a framed button (U-282); no «‹», no «×». Every word a text node. -->
<main
	data-testid="till-sale-fail"
	data-kind={page.kind}
	class="px-gutter-sm pt-5 pb-section tablet:pt-section tablet:pb-section-lg"
>
	<div class="mx-auto w-full max-w-form">
		{#if page.eyebrow}
			<p
				data-testid="till-sale-fail-eyebrow"
				class="text-label-lg font-semibold text-muted-foreground"
			>
				{page.eyebrow}
				{#if page.number}<b
						data-testid="till-sale-fail-number"
						class="font-bold text-foreground tabular-nums">{page.number}</b
					>{/if}
			</p>
		{/if}
		<h1 data-testid="till-sale-fail-title" class="mt-1 text-heading-lg text-foreground">
			{page.title}
		</h1>
		<p data-testid="till-sale-fail-lead" class="mt-1 text-body-md text-muted-foreground">
			{page.lead}
		</p>
		<!-- The case said politely when it changes (a device that answered, the provider's word). -->
		<p data-testid="till-sale-fail-announce" aria-live="polite" class="sr-only">{page.title}</p>

		<section
			data-testid="till-sale-fail-card"
			aria-busy={page.line}
			class="mt-6 overflow-hidden rounded-xl border border-line"
		>
			<div class="grid gap-0.5 px-5 pt-5 pb-4">
				<b
					data-testid="till-sale-fail-amount"
					class="text-display-xs font-semibold text-foreground tabular-nums">{page.amount}</b
				>
				{#if page.where}
					<span data-testid="till-sale-fail-where" class="text-body-sm font-medium text-foreground"
						>{page.where}</span
					>
				{/if}
				<span data-testid="till-sale-fail-summary" class="text-body-sm text-muted-foreground"
					>{page.summary}</span
				>
			</div>
			{#if page.line}
				<RunningLine state="running" class="w-full" testId="till-sale-fail-line" />
			{/if}
		</section>

		{#if page.choice}
			<section data-testid="till-sale-fail-shown" class="mt-6">
				<h2 id={shownId} class="text-body-lg font-semibold text-foreground">
					{page.choice.title}
				</h2>
				<div class="mt-3">
					<RadioRows
						labelledby={shownId}
						value={page.choice.value}
						options={page.choice.options}
						frame="always"
						notePlace="under"
						onChange={(value) => onPick?.(value)}
						testId="till-sale-fail-picks"
					/>
				</div>
				{#if page.choice.error}
					<p
						data-testid="till-sale-fail-choose"
						role="alert"
						class="mt-2 text-body-sm font-medium text-danger-text"
					>
						{page.choice.error}
					</p>
				{/if}
			</section>
		{/if}

		{#if page.notice && noticeBefore}{@render box(page.notice, 'mt-4')}{/if}
		{#if primary.length > 0}
			<div
				data-testid="till-sale-fail-actions"
				class={cn('grid grid-cols-1 gap-3', page.choice || noticeBefore ? 'mt-5' : 'mt-6')}
			>
				{#each primary as button (button.testId)}{@render press(button, '')}{/each}
			</div>
		{/if}
		{#if page.status}
			<p
				data-testid="till-sale-fail-status"
				aria-live="polite"
				class="mt-4 text-body-sm text-muted-foreground"
			>
				{page.status}
			</p>
		{/if}
		{#if page.notice && !noticeBefore}{@render box(page.notice, 'mt-4')}{/if}
		{#if back}{@render press(back, backAfterNotice ? 'mt-5' : 'mt-3')}{/if}
	</div>
</main>
