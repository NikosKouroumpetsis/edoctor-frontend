<script lang="ts">
	import PlusIcon from '~icons/lucide/plus';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { RoundLink } from '$shared/ui/molecules/round-link';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import {
		TILL_CUSTOMER_PATIENT_SEARCH_MAX_LENGTH,
		TILL_CUSTOMERS_SEARCH_MAX_LENGTH
	} from '$modules/till/config';
	import type { TillSaleChoiceRow, TillSaleCustomerTab } from '$modules/till/lib/sale-customer';
	import { useTillSaleCustomer, type TillSale } from '../hooks';
	import type { TillSaleLinks, TillSalePatients } from '../types';
	import ChoiceRows from './choice-rows.svelte';

	let {
		sale,
		locale,
		tab,
		links,
		patients
	}: {
		sale: TillSale;
		locale: SupportedLocale;
		tab: TillSaleCustomerTab;
		links: TillSaleLinks;
		patients: TillSalePatients | null;
	} = $props();

	const options = $derived({ locale });
	const page = useTillSaleCustomer({
		sale: () => sale,
		locale: () => locale,
		tab: () => tab,
		links: () => links,
		patients: () => patients
	});
	const tabs = $derived([
		{ value: 'private', label: m.payments_customer_type_citizen({}, options) },
		{ value: 'business', label: m.payments_customer_type_customer({}, options) }
	]);
	const patientSearch = $derived(m.payments_sale_customer_patient_search({}, options));
	const businessSearch = $derived(m.payments_sale_customer_business_search({}, options));
	const groups = $derived(page.patientGroups);
</script>

{#snippet plus()}
	<PlusIcon class="icon-sm" />
{/snippet}

{#snippet toSeries()}
	<Button
		tone="outline"
		hover={false}
		radius="full"
		label={m.till_settings_series({}, options)}
		href={links.series}
		textClass="text-body-sm"
		data-testid="till-sale-customer-no-series-action"
	/>
{/snippet}

{#snippet patientGroup(id: string, title: string, rows: TillSaleChoiceRow[])}
	{#if rows.length > 0}
		<section data-testid={`till-sale-customer-patients-${id}`} class="mt-6">
			<h2 class="text-body-lg font-semibold text-foreground">{title}</h2>
			<div class="mt-2">
				<ChoiceRows
					label={title}
					{rows}
					onChoose={(rowId) => page.choosePatient(rowId)}
					testId={`till-sale-customer-patients-${id}-rows`}
					rowTestIdPrefix="till-sale-customer-patient"
				/>
			</div>
		</section>
	{/if}
{/snippet}

<main
	data-testid="till-sale-customer"
	data-tab={tab}
	data-view={sale.view}
	class="px-gutter-sm pt-3 pb-page-bar tablet:pt-section tablet:pb-section-lg"
>
	<div class="mx-auto w-full tablet:max-w-form">
		<div class="tablet:hidden">
			<RoundLink
				href={links.cart}
				label={m.payments_sale_add_back({}, options)}
				icon="chevron-back"
				testId="till-sale-customer-back"
			/>
		</div>
		{#if page.eyebrow}
			<p
				data-testid="till-sale-customer-series"
				class="mt-3 text-label-lg font-semibold text-muted-foreground tablet:mt-0"
			>
				{page.eyebrow}
			</p>
		{/if}
		<h1 class="mt-1 text-heading-lg text-foreground">{m.till_sale_customer({}, options)}</h1>
		<PillTabs
			variant="solid"
			{tabs}
			value={tab}
			onChange={(next) => page.openTab(next)}
			aria-label={m.till_sale_customer({}, options)}
			testId="till-sale-customer-tabs"
			testIdPrefix="till-sale-customer-tab"
			class="mt-5"
		/>

		{#if sale.view === 'failed'}
			<div class="mt-5">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => sale.retry()}
					testId="till-sale-customer-load-error"
				/>
			</div>
		{:else if sale.view === 'loading' || !page.cart}
			<div data-testid="till-sale-customer-loading" aria-busy="true" class="mt-5 grid gap-4">
				<Skeleton class="h-control-md w-full rounded-md" />
				<Skeleton class="h-placeholder-xl w-full rounded-lg" />
			</div>
		{:else if tab === 'private'}
			<section data-testid="till-sale-customer-private" class="mt-5">
				<p data-testid="till-sale-customer-private-lead" class="text-body-md text-muted-foreground">
					{page.privateLead}
				</p>
				{#if page.patientOnInvoice}
					<p
						data-testid="till-sale-customer-private-required"
						class="mt-2 text-body-sm font-medium text-danger-text"
					>
						{m.payments_sale_customer_patient_invoice({}, options)}
					</p>
				{/if}
				<div class="mt-4">
					<ChoiceRows
						label={m.payments_sale_customer_none({}, options)}
						rows={[
							{
								id: 'none',
								name: m.payments_sale_customer_none({}, options),
								line: m.payments_sale_customer_none_line({}, options),
								chosen: page.noName
							}
						]}
						onChoose={() => page.chooseNone()}
						testId="till-sale-customer-none-rows"
						rowTestIdPrefix="till-sale-customer"
					/>
				</div>
				{#if patients}
					<div class="mt-5">
						<SearchField
							shape="pill"
							value={patients.typed}
							onChangeText={(next) => patients.search(next)}
							onClear={() => patients.search('')}
							placeholder={patientSearch}
							aria-label={patientSearch}
							maxlength={TILL_CUSTOMER_PATIENT_SEARCH_MAX_LENGTH}
							autocomplete="off"
							autocapitalize="none"
							spellcheck={false}
							testId="till-sale-customer-patient-search"
							clearTestId="till-sale-customer-patient-search-clear"
						/>
					</div>
					{#if patients.state === 'failed'}
						<div class="mt-5">
							<InlineNotice
								variant="danger"
								message={m.doctor_dashboard_load_error({}, options)}
								actionLabel={m.doctor_dashboard_retry({}, options)}
								onAction={() => patients.retry()}
								testId="till-sale-customer-patients-error"
							/>
						</div>
					{:else if patients.state === 'loading'}
						<div data-testid="till-sale-customer-patients-loading" aria-busy="true" class="mt-6">
							<Skeleton class="h-placeholder-xl w-full rounded-lg" />
						</div>
					{:else if groups.kind === 'none'}
						<p
							data-testid="till-sale-customer-patients-none"
							class="mt-6 text-body-md text-muted-foreground"
						>
							{m.payments_sale_customer_no_patients({ text: groups.words }, options)}
						</p>
					{:else if groups.kind === 'found'}
						{@render patientGroup(
							'found',
							m.doctor_appointments_patients_pills_patients({}, options),
							groups.rows
						)}
					{:else}
						{@render patientGroup(
							'today',
							m.payments_sale_customer_today({}, options),
							groups.today
						)}
						{@render patientGroup('mine', m.payments_sale_customer_mine({}, options), groups.mine)}
					{/if}
					<p
						data-testid="till-sale-customer-patients-foot"
						class="mt-4 text-label-lg font-normal text-muted-foreground"
					>
						{m.payments_sale_customer_patients_foot({}, options)}
					</p>
				{/if}
			</section>
		{:else}
			<section data-testid="till-sale-customer-business" class="mt-5">
				{#if page.businessLead}
					<p
						data-testid="till-sale-customer-business-lead"
						class="text-body-md text-muted-foreground"
					>
						{page.businessLead}
					</p>
				{/if}
				{#if page.noInvoiceSeries}
					<NoticeCard
						tone="neutral"
						title={m.payments_sale_customer_no_invoice_series({}, options)}
						lines={[]}
						action={toSeries}
						testId="till-sale-customer-no-series"
					/>
				{:else}
					<div class="mt-5">
						<Button
							tone="outline"
							radius="full"
							hover={false}
							leading={plus}
							label={m.payments_sale_customer_new_customer({}, options)}
							href={links.customerNew}
							textClass="text-body-md"
							data-testid="till-sale-customer-new"
						/>
					</div>
				{/if}
				<div class="mt-5">
					<SearchField
						shape="pill"
						value={page.businessTyped}
						onChangeText={(next) => page.searchBusinesses(next)}
						onClear={() => page.searchBusinesses('')}
						placeholder={businessSearch}
						aria-label={businessSearch}
						maxlength={TILL_CUSTOMERS_SEARCH_MAX_LENGTH}
						autocomplete="off"
						autocapitalize="none"
						spellcheck={false}
						testId="till-sale-customer-business-search"
						clearTestId="till-sale-customer-business-search-clear"
					/>
				</div>
				{#if page.businessState === 'failed'}
					<div class="mt-5">
						<InlineNotice
							variant="danger"
							message={m.doctor_dashboard_load_error({}, options)}
							actionLabel={m.doctor_dashboard_retry({}, options)}
							onAction={() => page.retryBusinesses()}
							testId="till-sale-customer-businesses-error"
						/>
					</div>
				{:else if page.businessState === 'loading'}
					<div data-testid="till-sale-customer-businesses-loading" aria-busy="true" class="mt-6">
						<Skeleton class="h-placeholder-xl w-full rounded-lg" />
					</div>
				{:else if page.businessRows.length === 0}
					{#if page.businessWords}
						<p
							data-testid="till-sale-customer-businesses-none"
							class="mt-6 text-body-md text-muted-foreground"
						>
							{m.payments_sale_customer_no_businesses({ text: page.businessWords }, options)}
						</p>
					{/if}
				{:else}
					<section data-testid="till-sale-customer-businesses" class="mt-6">
						<h2 class="text-body-lg font-semibold text-foreground">
							{m.payments_sale_customer_customers({}, options)}
							<span
								data-testid="till-sale-customer-businesses-count"
								class="ms-1 font-normal text-muted-foreground tabular-nums"
								>{page.businessTotal}</span
							>
						</h2>
						<div class="mt-2">
							<ChoiceRows
								label={m.payments_sale_customer_customers({}, options)}
								rows={page.businessRows}
								disabled={page.noInvoiceSeries}
								onChoose={(traderId) => page.chooseBusiness(traderId)}
								testId="till-sale-customer-businesses-rows"
								rowTestIdPrefix="till-sale-customer-business"
							/>
						</div>
					</section>
				{/if}
			</section>
		{/if}
	</div>
</main>
