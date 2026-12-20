<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { RoundLink } from '$shared/ui/molecules/round-link';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { TillItemDetailFacts } from '$modules/till/api/items';
	import { tillProviderBlockNotice } from '$modules/till/lib/attention';
	import { tillSalePayEntry } from '$modules/till/lib/sale-pay';
	import { TillItemForm } from '$modules/till/ui/items';
	import Add from '../components/add.svelte';
	import Bar from '../components/bar.svelte';
	import Cancel from '../components/cancel.svelte';
	import CustomerNew from '../components/customer-new.svelte';
	import Customer from '../components/customer.svelte';
	import Head from '../components/head.svelte';
	import ItemDialog from '../components/item-dialog.svelte';
	import Line from '../components/line.svelte';
	import Lines from '../components/lines.svelte';
	import Missing from '../components/missing.svelte';
	import Note from '../components/note.svelte';
	import Pay from '../components/pay.svelte';
	import SeriesSheet from '../components/series-sheet.svelte';
	import Taxes from '../components/taxes.svelte';
	import Total from '../components/total.svelte';
	import { useTillSale, useTillSaleAppointmentItem, useTillSaleSeries } from '../hooks';
	import type { TillSaleProps } from '../types';

	let {
		locale,
		cartId,
		links,
		places,
		offline,
		page = 'cart',
		tab = 'items',
		lineNumber = null,
		customerTab = 'private',
		patients = null
	}: TillSaleProps = $props();

	const options = $derived({ locale });
	const sale = useTillSale({
		locale: () => locale,
		cartId: () => cartId,
		places: () => places,
		links: () => links
	});
	const series = useTillSaleSeries({
		sale: () => sale,
		locale: () => locale,
		shown: () => page === 'cart'
	});
	// 🔴 D-W62-GA (screen 117): a service of the appointment without an item — its box, its window, 105's «Νέο είδος».
	const appointmentItem = useTillSaleAppointmentItem({ sale: () => sale, locale: () => locale });
	const embed = $derived({
		backHref: links.cart,
		onLeave: () => appointmentItem.leaveNew(),
		onCreated: (item: TillItemDetailFacts) => appointmentItem.created(item)
	});
	const title = $derived(m.till_setup_new_receipt({}, options));
	const pageTitle = $derived(
		page === 'add'
			? m.payments_sale_add_title({}, options)
			: page === 'line'
				? m.payments_sale_line_eyebrow({}, options)
				: page === 'customer'
					? m.till_sale_customer({}, options)
					: page === 'customer-new'
						? m.till_setup_customer_new_title({}, options)
						: page === 'pay'
							? m.payments_payment_title({}, options)
							: title
	);
	// 🔴 D-W62-B7 · EC: 107's «Πληρωμή» opens 112 when nothing locks it.
	const entry = $derived(sale.cart ? tillSalePayEntry(sale.cart, offline, locale) : null);
	const payHref = $derived(entry?.opens ? links.pay : null);
</script>

<svelte:head>
	<title>{pageTitle} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet toProvider()}
	<Button
		tone="outline"
		hover={false}
		radius="full"
		label={m.till_provider_connect({}, options)}
		href={links.provider}
		data-testid="till-sale-provider-connect"
	/>
{/snippet}

{#if page === 'add'}
	<Add {sale} {locale} {tab} {links} />
{:else if page === 'customer'}
	<Customer {sale} {locale} tab={customerTab} {links} {patients} />
{:else if page === 'customer-new'}
	<CustomerNew {sale} {locale} {links} />
{:else if page === 'pay'}
	<Pay {sale} {locale} {links} {offline} />
{:else if page === 'line' && lineNumber !== null}
	{#key lineNumber}
		<Line {sale} {locale} {lineNumber} {links} />
	{/key}
{:else if appointmentItem.creating}
	<!-- 🔴 D-W62-79 · GA: a doctor with no item of a service makes one — 105's form over 107, no address of its own. -->
	<TillItemForm
		{locale}
		itemId={null}
		readOnly={false}
		tillOnly={appointmentItem.tillOnly}
		{embed}
	/>
{:else}
	<main
		data-testid="till-sale"
		data-view={sale.view}
		class="px-gutter-sm pt-3 pb-page-bar tablet:pt-section tablet:pb-section-lg"
	>
		<div class="mx-auto w-full tablet:max-w-form split:w-fit split:max-w-none">
			<RoundLink
				href={links.till}
				label={m.booking_close({}, options)}
				icon="close"
				testId="till-sale-close"
			/>
			<h1 class="mt-2 text-heading-lg text-foreground">{title}</h1>
			<p data-testid="till-sale-day" class="mt-1 text-body-md text-muted-foreground">
				{sale.headLine}
			</p>

			{#if sale.view === 'failed'}
				<div class="mt-5">
					<InlineNotice
						variant="danger"
						message={m.doctor_dashboard_load_error({}, options)}
						actionLabel={m.doctor_dashboard_retry({}, options)}
						onAction={() => sale.retry()}
						testId="till-sale-load-error"
					/>
				</div>
			{:else if sale.view === 'loading' || !sale.cart}
				<div data-testid="till-sale-loading" aria-busy="true" class="mt-5 grid gap-4">
					<Skeleton class="h-placeholder-xl w-full rounded-lg" />
					<Skeleton class="h-control-md w-1/2 rounded-md" />
				</div>
			{:else}
				{@const cart = sale.cart}
				{#if sale.providerBlock}
					<!-- 🔴 w64-w6c (D-W64-6H): a blocked account — «Ο πάροχος δεν δέχεται αποδείξεις», its true reason since when
					     and «Η απόδειξη μένει ανοιχτή και πληρώνεται μόλις λυθεί.» (`lib/attention`, ONE place). -->
					{@const blockNotice = tillProviderBlockNotice(
						sale.providerBlock,
						'sale',
						sale.now,
						locale
					)}
					<NoticeCard
						tone="warm"
						title={blockNotice.title}
						lines={[blockNotice.line]}
						action={toProvider}
						testId="till-sale-provider"
						class="mt-5"
					/>
				{:else if sale.providerNeedsCheck}
					<NoticeCard
						tone="warm"
						title={m.till_home_provider_title({}, options)}
						lines={[m.payments_sale_notice_provider({}, options)]}
						action={toProvider}
						testId="till-sale-provider"
						class="mt-5"
					/>
				{/if}
				{#if offline}
					<NoticeCard
						tone="neutral"
						title={m.till_home_offline_title({}, options)}
						lines={[m.payments_sale_notice_offline({}, options)]}
						testId="till-sale-offline"
						class="mt-5"
					/>
				{/if}
				<div
					data-testid="till-sale-columns"
					class="mt-5 flex flex-col gap-6 split:grid split:grid-checkout split:items-start"
				>
					<div data-testid="till-sale-receipt" class="min-w-0 split:col-start-1 split:row-start-1">
						<Head {cart} {locale} {links} day={sale.day} onChangeSeries={() => series.show()} />
						<Lines
							lines={cart.lines}
							{locale}
							addHref={links.add}
							amountHref={links.amount}
							lineHref={links.line}
							onPress={(lineId, delta) => sale.press(lineId, delta)}
						/>
						<Missing item={appointmentItem} {locale} />
						<Taxes sheet={series} {locale} />
						<Note {sale} {locale} />
						<div class="mt-6">
							<TextButton
								label={m.payments_sale_cancel_action({}, options)}
								tone="accent"
								underline
								textClass="text-body-md underline-offset-3"
								aria-haspopup="dialog"
								onclick={() => sale.askCancel()}
								data-testid="till-sale-cancel"
							/>
						</div>
					</div>
					<div class="split:sticky split:top-card-sticky-top split:col-start-2 split:row-start-1">
						<Total {cart} {locale} {payHref} reason={entry?.reason ?? null} />
					</div>
				</div>
				<Bar {cart} {locale} {payHref} reason={entry?.short ?? null} />
			{/if}
		</div>
		<Cancel {sale} {locale} />
		<SeriesSheet sheet={series} {locale} />
		<ItemDialog item={appointmentItem} {locale} />
	</main>
{/if}
