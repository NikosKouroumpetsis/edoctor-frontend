<script lang="ts">
	import PlusIcon from '~icons/lucide/plus';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TILL_CUSTOMERS_SEARCH_MAX_LENGTH } from '$modules/till/config';
	import { TillSaleChoiceRows } from '$modules/till/ui/sale';
	import { useTillFixOther, type TillFixFlow } from '../hooks';

	let { locale, fix }: { locale: SupportedLocale; fix: TillFixFlow } = $props();

	const options = $derived({ locale });
	const page = $derived(fix.page);
	const back = $derived(fix.back);
	// 🔴 D-W64-51: «Αλλαγή πελάτη» is an invoice's alone — the businesses are read only while the server offers it.
	const offered = $derived(
		fix.issued?.document.rejection?.corrections.includes('counterpart') ?? false
	);
	const other = useTillFixOther({
		locale: () => locale,
		chosen: () => fix.issued?.document.customer.traderId ?? null,
		enabled: () => offered && page !== null
	});
	const search = $derived(m.payments_sale_customer_business_search({}, options));

	function choose(traderId: string) {
		void fix.chooseOther(traderId, other.nameOf(traderId));
	}
</script>

{#snippet plus()}
	<PlusIcon class="icon-sm" />
{/snippet}

<svelte:head>
	<title>{`${m.till_fix_customer_other({}, options)} | ${m.brand_name({}, options)}`}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- 🔴 Wave 6.4 · screen 134 «Άλλος πελάτης» (D-W64-51, U-102: a page, never a window; 111's «Επιχείρηση», `docs.js`
     `z-fxother`): «‹» back to 134, «{είδος} · {αριθμός}», «Άλλος πελάτης», «Νέος πελάτης με ΑΦΜ» (111's flow), the doctor's
     businesses searched on the server, the invoice's own one chosen — a press is the correction (ONE write with the
     business's id alone, D-W64-52), then 131. Every word a text node (U-65.6). -->
<main
	data-testid="till-fix-other"
	data-view={fix.view}
	class="px-gutter-sm pt-5 pb-section tablet:pt-section tablet:pb-section-lg laptop:px-0 laptop:pt-0"
>
	<div class="mx-auto w-full max-w-form">
		<IconButton
			icon="chevron-back"
			appearance="tint"
			surface="soft"
			size="sm"
			iconSize="md"
			aria-label={m.till_fix_back_fix({}, options)}
			href={back.href}
			onclick={(event: MouseEvent) => back.onPress(event)}
			data-testid="till-fix-other-back"
			class="mb-2"
		/>
		{#if fix.view === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => fix.retry()}
				testId="till-fix-other-error"
			/>
		{:else if fix.view === 'loading' || !page}
			<div data-testid="till-fix-other-loading" aria-busy="true" class="mt-5 grid gap-4">
				<Skeleton class="h-placeholder-xl w-full rounded-lg" />
			</div>
		{:else}
			<p
				data-testid="till-fix-other-eyebrow"
				class="text-label-lg font-semibold text-muted-foreground"
			>
				{page.eyebrow}
			</p>
			<h1 class="mt-1 text-heading-lg text-foreground">{m.till_fix_customer_other({}, options)}</h1>
			<p data-testid="till-fix-other-lead" class="mt-2 text-body-md text-muted-foreground">
				{page.foot}
			</p>
			<div class="mt-5">
				<Button
					tone="outline"
					radius="full"
					hover={false}
					leading={plus}
					label={m.payments_sale_customer_new_customer({}, options)}
					href={fix.newHref}
					onclick={(event: MouseEvent) => fix.openNew(event)}
					textClass="text-body-md"
					data-testid="till-fix-other-new"
				/>
			</div>
			<div class="mt-5">
				<SearchField
					shape="pill"
					value={other.typed}
					onChangeText={(next) => other.search(next)}
					onClear={() => other.search('')}
					placeholder={search}
					aria-label={search}
					maxlength={TILL_CUSTOMERS_SEARCH_MAX_LENGTH}
					autocomplete="off"
					autocapitalize="none"
					spellcheck={false}
					testId="till-fix-other-search"
					clearTestId="till-fix-other-search-clear"
				/>
			</div>
			{#if other.state === 'failed'}
				<div class="mt-5">
					<InlineNotice
						variant="danger"
						message={m.doctor_dashboard_load_error({}, options)}
						actionLabel={m.doctor_dashboard_retry({}, options)}
						onAction={() => other.retry()}
						testId="till-fix-other-businesses-error"
					/>
				</div>
			{:else if other.state === 'loading'}
				<div data-testid="till-fix-other-businesses-loading" aria-busy="true" class="mt-6">
					<Skeleton class="h-placeholder-xl w-full rounded-lg" />
				</div>
			{:else if other.rows.length === 0}
				{#if other.words}
					<p data-testid="till-fix-other-none" class="mt-6 text-body-md text-muted-foreground">
						{m.payments_sale_customer_no_businesses({ text: other.words }, options)}
					</p>
				{/if}
			{:else}
				<section data-testid="till-fix-other-businesses" class="mt-6">
					<h2 class="text-body-lg font-semibold text-foreground">
						{m.payments_sale_customer_customers({}, options)}
						<span class="ms-1 font-normal text-muted-foreground tabular-nums">{other.total}</span>
					</h2>
					<div class="mt-2">
						<TillSaleChoiceRows
							label={m.payments_sale_customer_customers({}, options)}
							rows={other.rows}
							disabled={fix.busy}
							onChoose={choose}
							testId="till-fix-other-rows"
							rowTestIdPrefix="till-fix-other-business"
						/>
					</div>
				</section>
			{/if}
		{/if}
	</div>
</main>
