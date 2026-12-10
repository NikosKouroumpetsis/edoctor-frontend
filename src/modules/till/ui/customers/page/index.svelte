<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import PlusIcon from '~icons/lucide/plus';
	import { goto } from '$app/navigation';
	import { m } from '$paraglide/messages.js';
	import { breakpoints } from '$shared/design/tokens';
	import { useId } from '$shared/lib/headless';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { nearEnd } from '$shared/lib/near-end';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TILL_CUSTOMERS_SEARCH_MAX_LENGTH } from '$modules/till/config';
	import {
		tillCustomersNoneText,
		tillCustomerUseLine,
		tillCustomerWhereLine
	} from '$modules/till/lib/customers';
	import Archived from '../components/archived.svelte';
	import Row from '../components/row.svelte';
	import { useTillCustomers } from '../hooks';
	import type { TillCustomersProps } from '../types';

	let { locale, links, selectedId = null, onNew, onView }: TillCustomersProps = $props();

	const options = $derived({ locale });
	// 🔴 U-245.7 · D-W62-45: an ended licence of the till reads its businesses and changes nothing (no «Επαναφορά»).
	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const customers = useTillCustomers({ locale: () => locale, readOnly: () => readOnly });
	const countId = useId(undefined, 'till-customers-count');
	const searchLabel = $derived(m.till_setup_businesses_search({}, options));
	const WAIT_ROWS = [0, 1, 2];
	const loadMore = () => customers.loadMore();
	// The foot under every list that shows a business (none for a page with nothing at all).
	const foot = $derived(customers.view !== 'empty' || customers.archivedTotal > 0);
	// 🔴 D-W62-58 · U-139.1: the screen keeps the right column only beside a list with businesses.
	$effect(() => {
		const now = customers.view;
		untrack(() => onView?.(now));
	});
	// 🔴 D-W62-58 · D-W62-5C: «Νέος πελάτης με ΑΦΜ {ΑΦΜ}» under a search of nine digits that found nobody.
	const searchedTax = $derived(/^\d{9}$/u.test(customers.words) ? customers.words : null);

	// 🔴 D-W62-58 (73's way, D-W51-73): below 1128 a row opens its card one step on (its «‹» comes back here, the list keeps
	// its scroll); from 1128 beside the list, in place. A new tab keeps the link.
	const wide = new MediaQuery(`(min-width: ${breakpoints.laptop}px)`, false);
	const steps = useHistorySteps('doctorPatient');
	function open(href: string, event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		if (!wide.current) {
			steps.open(href, 1);
			return;
		}
		// The screen's address, already resolved in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, { noScroll: true, keepFocus: true });
	}
	/** «Νέος πελάτης» (with the tax number searched, or none): handed to the screen, then its page. */
	function openNew(taxNumber: string, event: MouseEvent) {
		if (!isPlainClick(event)) return;
		onNew?.(taxNumber);
		open(links.newCustomer, event);
	}
</script>

<!-- 🔴 Wave 6.2 · screen 118 «Πελατολόγιο» · «Επιχειρήσεις» (U-286, U-287; D-W62-45 … 49; `review/wave6/sale.js` `custsBody`,
     `cuRows`; `till.css` `.k-isearch`, `.k-icnt`, `.k-inone`, `.k-rnote`; `118-customers/shots/m-list.png`, `m-search.png`,
     `m-none.png`, `m-empty.png`, `m-arch.png`, `w-*-1440.png`), 104's language: under the title of «Πελατολόγιο» (and its
     pills) «Οι επιχειρήσεις στις οποίες κόβετε τιμολόγιο.», «Επωνυμία ή ΑΦΜ» (the server searches: the name without accents
     or capitals, the tax number by its digits), «Επιχειρήσεις {ν}» while nothing is searched, the rows (the latest used
     first) — or «Κανένας πελάτης για «…».», or none yet «Δεν έχετε πελάτες ακόμη» —, «Αρχειοθετημένοι (ν)» closed under them
     and the closing line on the masked tax number. 🔴 D-W62-58 (screen 119, the end of D-W62-47): «+ Νέος πελάτης» over the
     search, «Νέος πελάτης με ΑΦΜ {ΑΦΜ}» under a search of nine digits that found nobody, and each row ONE link to its card
     with «›» (the open one filled from 1128) — never a «Νέος …» with an ended licence (D-W62-01). Every word of the server
     a text node (U-65.6). -->
<section
	data-testid="till-customers"
	data-view={customers.view}
	data-readonly={readOnly || undefined}
	aria-busy={customers.view === 'loading' || undefined}
>
	<p class="mb-4 text-body-sm text-muted-foreground" data-testid="till-customers-lead">
		{m.till_setup_businesses_lead({}, options)}
	</p>

	{#snippet plus()}
		<PlusIcon class="icon-sm" />
	{/snippet}
	{#snippet newCustomer(testId: string, extra = '')}
		<!-- 🔴 D-W62-58 (`sale.js` `custsBody` `add`, `.w-arnew`): «+ Νέος πελάτης», dark — a page of its own (U-102). -->
		<Button
			tone="contrast"
			bordered={false}
			radius="full"
			hover={false}
			leading={plus}
			label={m.till_setup_customer_new_title({}, options)}
			href={links.newCustomer}
			onclick={(event: MouseEvent) => openNew('', event)}
			textClass="text-body-md"
			class={extra}
			data-testid={testId}
		/>
	{/snippet}

	{#if customers.view === 'empty'}
		<!-- 🔴 D-W62-48 (`till.js` `.a-note.k-rnote`): no business yet; 🔴 D-W62-47 without «Νέος πελάτης» (screen 119). What
		     was archived stays reachable under it. -->
		{#snippet emptyAction()}
			{#if !readOnly}
				{@render newCustomer('till-customers-empty-new', 'mt-3')}
			{/if}
		{/snippet}
		<NoticeCard
			tone="warm"
			title={m.till_setup_businesses_empty_title({}, options)}
			lines={[m.till_setup_businesses_empty_body({}, options)]}
			action={emptyAction}
			testId="till-customers-empty"
		/>
	{:else}
		{#if !readOnly}
			<div class="mb-4">
				{@render newCustomer('till-customers-new')}
			</div>
		{/if}
		<SearchField
			shape="pill"
			value={customers.typed}
			onChangeText={(next) => customers.search(next)}
			onClear={() => customers.search('')}
			placeholder={searchLabel}
			aria-label={m.till_setup_businesses_search_label({}, options)}
			maxlength={TILL_CUSTOMERS_SEARCH_MAX_LENGTH}
			autocomplete="off"
			autocapitalize="off"
			spellcheck={false}
			testId="till-customers-search"
			clearTestId="till-customers-search-clear"
		/>

		{#if customers.view === 'failed'}
			<div class="mt-4">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => customers.retry()}
					testId="till-customers-error"
					actionTestId="till-customers-retry"
				/>
			</div>
		{:else if customers.view === 'loading'}
			<div
				data-testid="till-customers-loading"
				aria-busy="true"
				aria-label={m.doctor_appointments_patients_pills_businesses({}, options)}
				class="mt-4 grid gap-3"
			>
				{#each WAIT_ROWS as wait (wait)}
					<div aria-hidden="true">
						<Skeleton class="h-row w-full rounded-md" />
					</div>
				{/each}
			</div>
		{:else if customers.view === 'none'}
			<p
				role="status"
				data-testid="till-customers-none"
				class="mt-6 text-body-md text-muted-foreground"
			>
				{tillCustomersNoneText(customers.words, locale)}
			</p>
			{#if searchedTax && !readOnly}
				{@const taxNumber = searchedTax}
				<!-- 🔴 D-W62-58 (`sale.js` `cuRows`): nine digits nobody holds — a new customer with them already written. -->
				<Button
					tone="outline"
					hover={false}
					label={m.till_setup_customer_new_with_tax_number({ vat: taxNumber }, options)}
					href={links.newCustomer}
					onclick={(event: MouseEvent) => openNew(taxNumber, event)}
					textClass="text-body-md"
					class="mt-4"
					data-testid="till-customers-new-with"
				/>
			{/if}
		{:else}
			{#if !customers.words}
				<h2
					id={countId}
					data-testid="till-customers-count"
					class="mt-6 mb-1 text-body-lg font-semibold text-foreground"
				>
					{m.doctor_appointments_patients_pills_businesses({}, options)}
					<span data-slot="till-customers-total" class="ms-1 font-normal text-muted-foreground"
						>{customers.total}</span
					>
				</h2>
			{/if}
			<ul
				data-testid="till-customers-list"
				aria-labelledby={customers.words ? undefined : countId}
				aria-label={customers.words
					? m.doctor_appointments_patients_pills_businesses({}, options)
					: undefined}
				class={['flex flex-col', customers.words ? 'mt-4' : 'mt-2']}
			>
				{#each customers.customers as customer (customer.id)}
					{@const use = tillCustomerUseLine(customer, customers.now, locale)}
					{@const href = links.card(customer.id)}
					<Row
						name={customer.name}
						lines={[tillCustomerWhereLine(customer, locale), ...(use ? [use] : [])]}
						{href}
						selected={selectedId === customer.id}
						onOpen={(event) => open(href, event)}
						testId={`till-customers-row-${customer.id}`}
					/>
				{/each}
			</ul>
			{#if customers.hasMore}
				<!-- Drawn again after each page: a page that left the end on screen asks for the next (`$shared/lib/near-end`). -->
				{#key customers.pagesRead}
					<div use:nearEnd={loadMore} aria-hidden="true" class="h-px"></div>
				{/key}
			{/if}
		{/if}
	{/if}

	<Archived {locale} {customers} {readOnly} {selectedId} cardOf={links.card} onOpen={open} />

	{#if foot}
		<p
			data-testid="till-customers-foot"
			class="mt-4 border-t border-line pt-4 text-body-sm text-muted-foreground"
		>
			{m.till_setup_businesses_foot({}, options)}
		</p>
	{/if}
</section>
