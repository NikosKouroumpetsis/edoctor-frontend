<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { TillSaleCart } from '$modules/till/api/cart';
	import { tillSaleCustomerAction, tillSaleCustomerRow } from '$modules/till/lib/sale';
	import { tillSaleAppointmentLine } from '$modules/till/lib/sale-appointment';
	import type { TillSaleLinks } from '../types';
	import Change from './change.svelte';

	let {
		cart,
		locale,
		links,
		day,
		onChangeSeries
	}: {
		cart: TillSaleCart;
		locale: SupportedLocale;
		links: TillSaleLinks;
		/** The platform's today (`YYYY-MM-DD`): «Σήμερα» of the appointment's line. */
		day: string;
		onChangeSeries: () => void;
	} = $props();

	const options = $derived({ locale });
	const series = $derived(cart.series);
	const customer = $derived(
		tillSaleCustomerRow(cart.customer, series?.isInvoice ?? false, locale, cart.patient)
	);
	const action = $derived(tillSaleCustomerAction(cart, locale));
	const appointment = $derived(
		cart.appointment ? tillSaleAppointmentLine(cart.appointment, day, locale) : null
	);
</script>

<section
	data-testid="till-sale-head"
	class="rounded-md border border-line-2 px-4 tablet:rounded-lg tablet:px-5"
>
	<div
		data-testid="till-sale-document"
		data-series={series?.code}
		class="flex flex-row items-start justify-between gap-3 py-4"
	>
		<div class="min-w-0 flex-1">
			<p class="text-body-sm font-semibold text-foreground">{m.till_sale_document({}, options)}</p>
			<p class="mt-1 text-body-md text-foreground">
				{series ? series.name : m.till_home_setup_missing({}, options)}
			</p>
			{#if series}
				<p
					data-testid="till-sale-document-next"
					class="mt-1 text-label-lg font-normal text-muted-foreground"
				>
					{#if series.nextNumber !== null}
						{m.payments_sale_series_next({ code: series.code }, options)}
						<b class="text-body-md font-semibold text-foreground tabular-nums"
							>{series.nextNumber}</b
						>
					{:else}
						{series.code}
					{/if}
				</p>
			{/if}
		</div>
		<Change
			label={m.booking_summary_change({}, options)}
			aria-label={`${m.booking_summary_change({}, options)}, ${m.till_sale_document({}, options)}`}
			aria-haspopup="dialog"
			onclick={onChangeSeries}
			testId="till-sale-series-change"
		/>
	</div>
	<div
		data-testid="till-sale-customer"
		data-kind={cart.customer?.kind ?? (cart.patient ? 'patient' : 'private')}
		data-missing={customer.missing || undefined}
		class="flex flex-row items-start justify-between gap-3 border-t border-line py-4"
	>
		<div class="min-w-0 flex-1">
			<p class="text-body-sm font-semibold text-foreground">{m.till_sale_customer({}, options)}</p>
			<p
				data-testid="till-sale-customer-value"
				class="mt-1 text-body-md break-words text-foreground"
			>
				{customer.value}
			</p>
			{#if customer.line}
				<p
					data-testid="till-sale-customer-line"
					class="mt-1 text-label-lg font-normal text-muted-foreground"
				>
					{customer.line}
				</p>
			{/if}
			{#if customer.missing}
				<p
					data-testid="till-sale-customer-missing"
					class="mt-1 text-label-lg font-medium text-danger-text"
				>
					{m.payments_sale_customer_required({}, options)}
				</p>
			{/if}
		</div>
		<Change
			label={action.label}
			aria-label={`${action.label}, ${m.till_sale_customer({}, options)}`}
			href={action.tab === 'business' ? links.customerBusiness : links.customer}
			must={action.must}
			testId="till-sale-customer-change"
		/>
	</div>
	{#if appointment}
		<!-- 🔴 D-W62-G9 (`sale.js:1507` `apRow`, `117-appt/shots/w-cart-1440.png`): the appointment the receipt is cut for, its
		     hour and services — no «Αλλαγή» (another patient unlinks it: the server's pair, D-W62-A0, and the row goes). -->
		<div
			data-testid="till-sale-appointment"
			class="flex flex-row items-start gap-3 border-t border-line py-4"
		>
			<div class="min-w-0 flex-1">
				<p class="text-body-sm font-semibold text-foreground">
					{m.payments_sale_appointment({}, options)}
				</p>
				<p
					data-testid="till-sale-appointment-value"
					class="mt-1 text-body-md break-words text-foreground"
				>
					{appointment}
				</p>
				<p class="mt-1 text-label-lg font-normal text-muted-foreground">
					{m.payments_sale_appointment_note({}, options)}
				</p>
			</div>
		</div>
	{/if}
</section>
