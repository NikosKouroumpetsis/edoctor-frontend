<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { RoundLink } from '$shared/ui/molecules/round-link';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import type { TillItemDetailFacts } from '$modules/till/api/items';
	import { tillSaleSeriesLine } from '$modules/till/lib/sale';
	import { TillItemForm } from '$modules/till/ui/items';
	import { useTillSaleAdd, type TillSale } from '../hooks';
	import type { TillSaleAddTab, TillSaleLinks } from '../types';
	import AddBar from './add-bar.svelte';
	import Amount from './amount.svelte';
	import Catalogue from './catalogue.svelte';
	import Receipt from './receipt.svelte';
	import Sheets from './sheets.svelte';

	let {
		sale,
		locale,
		tab,
		links
	}: { sale: TillSale; locale: SupportedLocale; tab: TillSaleAddTab; links: TillSaleLinks } =
		$props();

	const options = $derived({ locale });
	const add = useTillSaleAdd({
		sale: () => sale,
		locale: () => locale,
		tab: () => tab,
		links: () => links
	});
	const tabs = $derived([
		{ value: 'items', label: m.payments_sale_lines_title({}, options) },
		{ value: 'amount', label: m.payments_sale_lines_amount({}, options) }
	]);
	const seriesLine = $derived(tillSaleSeriesLine(sale.cart?.series ?? null, locale));
	const embed = $derived({
		backHref: add.creating === 'amount' ? links.amount : links.add,
		onLeave: () => add.leaveNew(),
		onCreated: (item: TillItemDetailFacts) => void add.created(item)
	});
</script>

{#if add.creating}
	<TillItemForm {locale} itemId={null} readOnly={false} tillOnly={add.tillOnly} {embed} />
{:else}
	<main
		data-testid="till-sale-add"
		data-tab={tab}
		data-view={sale.view === 'ready' ? add.view : sale.view}
		class="px-gutter-sm pt-3 pb-page-bar tablet:pt-section tablet:pb-section-lg"
	>
		<div class="mx-auto w-full tablet:max-w-form split:w-fit split:max-w-none">
			<div class="tablet:hidden">
				<RoundLink
					href={links.cart}
					label={m.payments_sale_add_back({}, options)}
					icon="chevron-back"
					testId="till-sale-add-back"
				/>
			</div>
			<h1 class="mt-2 text-heading-lg text-foreground tablet:mt-0">
				{m.payments_sale_add_title({}, options)}
			</h1>
			{#if seriesLine}
				<p data-testid="till-sale-add-series" class="mt-1 text-body-md text-muted-foreground">
					{seriesLine}
				</p>
			{/if}
			<PillTabs
				variant="solid"
				{tabs}
				value={tab}
				onChange={(next) => add.openTab(next)}
				aria-label={m.payments_sale_add_tabs({}, options)}
				testId="till-sale-add-tabs"
				testIdPrefix="till-sale-add-tab"
				class="mt-5"
			/>

			{#if sale.view === 'failed'}
				<div class="mt-5">
					<InlineNotice
						variant="danger"
						message={m.doctor_dashboard_load_error({}, options)}
						actionLabel={m.doctor_dashboard_retry({}, options)}
						onAction={() => sale.retry()}
						testId="till-sale-add-load-error"
					/>
				</div>
			{:else if sale.view === 'loading' || !sale.cart}
				<div data-testid="till-sale-add-loading" aria-busy="true" class="mt-5 grid gap-4">
					<Skeleton class="h-placeholder-xl w-full rounded-lg" />
					<Skeleton class="h-control-md w-1/2 rounded-md" />
				</div>
			{:else}
				{@const cart = sale.cart}
				<div
					data-testid="till-sale-add-columns"
					class="mt-5 flex flex-col gap-6 split:grid split:grid-checkout split:items-start"
				>
					<div class="min-w-0 split:col-start-1 split:row-start-1">
						{#if tab === 'amount'}
							<Amount {add} {locale} />
						{:else}
							<Catalogue {add} {cart} {locale} />
						{/if}
					</div>
					<div
						class="hidden tablet:block split:sticky split:top-card-sticky-top split:col-start-2 split:row-start-1"
					>
						<Receipt {cart} {locale} doneHref={links.cart} />
					</div>
				</div>
				<AddBar {add} {cart} {locale} {tab} doneHref={links.cart} />
			{/if}
		</div>
	</main>
	{#if sale.cart}
		<Sheets {add} cart={sale.cart} {locale} seriesHref={links.series} />
	{/if}
{/if}
