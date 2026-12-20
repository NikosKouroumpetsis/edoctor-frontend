<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { FactRow } from '$shared/ui/molecules/fact-row';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { StatusRow } from '$shared/ui/molecules/status-row';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { tillCountryName } from '$modules/till/lib/customers';
	import {
		isTillCustomerAbroad,
		tillCustomerAddressLine,
		tillCustomerDocumentRow,
		tillCustomerPhoneLine,
		tillCustomerSourceNote,
		tillCustomerStats,
		tillCustomerTags,
		tillCustomerTaxLabel,
		tillCustomerTaxMasked
	} from '$modules/till/lib/customer';
	import { tillPersonAllText } from '$modules/till/lib/person';
	import { useTillCustomer } from '../hooks';
	import type { TillCustomerMemory } from '../hooks';
	import type {
		TillCustomerLinkedPatient,
		TillCustomerLinks,
		TillCustomerPatients,
		TillCustomerStep
	} from '../types';
	import Dialogs from './dialogs.svelte';
	import Link from './link.svelte';

	let {
		locale,
		traderId,
		readOnly,
		links,
		patients,
		linked,
		memory
	}: {
		locale: SupportedLocale;
		traderId: string;
		readOnly: boolean;
		links: TillCustomerLinks;
		patients: TillCustomerPatients | null;
		linked: TillCustomerLinkedPatient | null;
		memory: TillCustomerMemory;
	} = $props();

	const options = $derived({ locale });
	const customer = useTillCustomer({
		locale: () => locale,
		traderId: () => traderId,
		readOnly: () => readOnly,
		links: () => links,
		memory: () => memory
	});
	const card = $derived(customer.card);
	const abroad = $derived(card ? isTillCustomerAbroad(card) : false);
	const call = $derived(card ? tillCustomerPhoneLine(card) : null);
	const documents = $derived(
		card
			? card.invoices.recent.map((entry) => tillCustomerDocumentRow(entry, customer.now, locale))
			: []
	);
	// 🔴 D-W62-5D: «Ασθενής» only for a doctor with the marketplace (the screen hands its patients) and a business in Greece.
	const patientSection = $derived(Boolean(patients) && card !== null && card.country === 'GR');
	const writable = $derived(customer.writable);
	const notGiven = $derived(m.doctor_patients_not_given({}, options));

	// 🔴 D-W62-58 (73's way, D-W51-73): «‹» back to the list below 950 only (U-243.1: never from 950); a page of change one
	// step on, so its «Άκυρο» comes back here.
	const steps = useHistorySteps('doctorPatient');
	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.list, 1);
	}
	const openStep = (step: TillCustomerStep) => (event: MouseEvent) => {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(links.step(traderId, step), 1);
	};
	// 🔴 D-W64-A7 · D-W64-A8: a document (131) and «Όλα τα τιμολόγια» (the list for one) open one step on, so «‹» comes back
	// to this card; «(ν)» the server's `documentCount`, the list's `total` (D-W64-A4), never the rows'.
	const allInvoices = $derived(
		card ? tillPersonAllText(card.invoices.documents, 'business', locale) : null
	);
	const personSteps = useHistorySteps('tillPerson');
	const openDocuments = (href: string) => (event: MouseEvent) => {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		personSteps.open(href, 1);
	};
	const sectionTitle = 'mb-1 text-label-lg font-semibold text-muted-foreground';
	const headLink = 'text-body-sm font-semibold underline-offset-3';
</script>

{#snippet businessGlyph()}
	<StateGlyph name="business-outline" />
{/snippet}
{#snippet errorGlyph()}
	<StateGlyph name="cloud-offline-outline" />
{/snippet}

{#snippet sectionHead(
	title: string,
	action?: { label: string; href?: string; onclick: (event: MouseEvent) => void; testId: string }
)}
	<div class="flex flex-row items-baseline justify-between gap-3">
		<h2 class={sectionTitle}>{title}</h2>
		{#if action}
			<TextButton
				label={action.label}
				tone="foreground"
				underline
				href={action.href}
				onclick={action.onclick}
				textClass={headLink}
				data-testid={action.testId}
			/>
		{/if}
	</div>
{/snippet}

<!-- 🔴 Wave 6.2 · screen 119 «Ο πελάτης» (U-288; D-W62-55 … 5F; `review/wave6/sale.js` `cuCard`; `119-customer/shots/
     m-card.png`, `m-many.png`, `m-manual.png`, `m-patient.png`, `m-vies.png`, `w-card-1440.png`, `w-many-1440.png`), 73's card:
     below 1128 a page of its own (with «‹» below 950, U-243.1), from 1128 beside the list in the middle of its column. The
     business's mark, its name, «{ν} τιμολόγια · {σύνολο} · πρώτο …» and its tags; 🔴 D-W62-59 «Κλήση» only (no «Email»: the
     email never reaches the browser whole, U-169; «Νέο τιμολόγιο» comes with screen 111); «Στοιχεία τιμολογίου» (the tax
     number masked and fixed) with «Ενημέρωση από το μητρώο / VIES» or, typed by hand, «Επεξεργασία» and «Έλεγχος στο
     μητρώο»; «Επικοινωνία»; 🔴 D-W62-5D «Ασθενής»; 🔴 D-W62-5A «Τιμολόγια», the five latest with their state (🔴 D-W64-A7:
     each opens its 131, «Όλα τα τιμολόγια (ν)» the list for one); «Αρχειοθέτηση πελάτη» (U-255). Every word of the server
     a text node (U-65.6). -->
<article
	data-testid="till-customer"
	data-state={customer.state}
	data-readonly={!writable || undefined}
	data-archived={customer.archived || undefined}
	class="mx-auto w-full max-w-split-solo px-gutter-sm pt-3 pb-section-lg tablet:px-0 tablet:pt-section laptop:max-w-none laptop:pt-0 laptop:pb-0"
>
	<IconButton
		icon="chevron-back"
		appearance="tint"
		surface="soft"
		size="sm"
		iconSize="md"
		aria-label={m.doctor_appointment_back({}, options)}
		href={links.list}
		onclick={back}
		data-testid="till-customer-back"
		class="mb-3 flex split:hidden"
	/>

	{#if customer.state === 'ready' && card}
		<div data-testid="till-customer-head" class="mt-2 mb-5 flex flex-row items-center gap-4">
			<span
				aria-hidden="true"
				class="flex size-row-lg shrink-0 items-center justify-center rounded-full bg-chip text-foreground"
			>
				<Ionicon name="business-outline" class="icon-lg" />
			</span>
			<div class="flex min-w-0 flex-1 flex-col items-start">
				<h1
					data-testid="till-customer-name"
					class="text-heading-md font-bold break-words text-foreground"
				>
					{card.name}
				</h1>
				<p data-testid="till-customer-stats" class="mt-1 text-body-sm text-muted-foreground">
					{tillCustomerStats(card, locale)}
				</p>
				<div class="mt-2 flex flex-row flex-wrap gap-1.5">
					{#each tillCustomerTags(card, locale) as tag (tag.id)}
						<span
							data-testid={`till-customer-tag-${tag.id}`}
							class="rounded-full bg-chip px-2.5 py-0.5 text-label-md font-medium text-foreground"
							>{tag.label}</span
						>
					{/each}
					{#if customer.archived}
						<span
							data-testid="till-customer-tag-archived"
							class="rounded-full bg-chip px-2.5 py-0.5 text-label-md font-medium text-muted-foreground"
							>{m.till_setup_businesses_archived_line({}, options)}</span
						>
					{/if}
				</div>
			</div>
		</div>

		{#if customer.saved}
			<NoticeCard
				tone="done"
				title={m.doctor_patients_saved({}, options)}
				role="status"
				testId="till-customer-saved"
				class="mb-4"
			/>
		{/if}
		{#if customer.note?.kind === 'done'}
			<NoticeCard
				tone="done"
				title={customer.note.message}
				role="status"
				testId="till-customer-done"
				class="mb-4"
			/>
		{/if}

		{#if customer.restorable}
			<!-- 🔴 D-W62-42 · D-W62-5H: an archived business opens read only, «Επαναφορά» (118's: no window). -->
			<div class="mb-2">
				<Button
					tone="outline"
					hover={false}
					label={m.till_series_restore({}, options)}
					loading={customer.busy === 'restore'}
					onclick={() => void customer.restore()}
					textClass="text-body-sm"
					data-testid="till-customer-restore"
				/>
			</div>
		{/if}

		{#if call}
			<div data-testid="till-customer-contact" class="flex flex-row flex-wrap gap-2">
				<Button
					tone="outline"
					hover={false}
					href={`tel:${call.dial}`}
					label={m.doctor_appointment_call({}, options)}
					textClass="text-body-sm"
					data-testid="till-customer-call"
					class="flex-auto whitespace-nowrap tablet:flex-none"
				/>
			</div>
		{/if}

		<!-- «Στοιχεία τιμολογίου» (`cuCard` `data`). -->
		<section data-testid="till-customer-data" class="mt-section">
			{#if writable}
				{@render sectionHead(
					m.till_setup_customer_data_title({}, options),
					card.check === 'none'
						? {
								label: m.till_setup_customer_data_edit({}, options),
								href: links.step(traderId, 'edit'),
								onclick: openStep('edit'),
								testId: 'till-customer-edit'
							}
						: {
								label:
									card.check === 'vies'
										? m.till_setup_customer_data_refresh_vies({}, options)
										: m.till_setup_customer_data_refresh_gsis({}, options),
								onclick: () => void customer.checkRegistry(),
								testId: 'till-customer-refresh'
							}
				)}
			{:else}
				{@render sectionHead(m.till_setup_customer_data_title({}, options))}
			{/if}
			{#if customer.note && customer.note.kind !== 'done'}
				{@const vies = customer.note.provider === 'vies'}
				<!-- 🔴 D-W62-52 (`cuCard` `down`): the registry did not answer, or does not know the number — nothing written. -->
				<NoticeCard
					tone="neutral"
					role="status"
					title={customer.note.kind === 'down'
						? vies
							? m.till_setup_customer_registry_down_vies({}, options)
							: m.till_setup_customer_registry_down_gsis({}, options)
						: vies
							? m.till_setup_customer_not_found_vies({}, options)
							: m.till_setup_customer_not_found({}, options)}
					lines={customer.note.kind === 'down'
						? [m.till_setup_customer_registry_down_body({}, options)]
						: []}
					testId={`till-customer-${customer.note.kind}`}
					class="mt-2 mb-2"
				/>
			{/if}
			<div class="[&>[data-slot=fact-row]:first-child]:border-t-0">
				<FactRow
					row="name"
					label={m.till_setup_customer_data_name({}, options)}
					values={[card.name]}
					testId="till-customer-row-name"
				/>
				<FactRow
					row="tax"
					label={tillCustomerTaxLabel(card, locale)}
					values={[tillCustomerTaxMasked(card.taxTail)]}
					hint={m.till_setup_customer_data_tax_number_note({}, options)}
					testId="till-customer-row-tax"
				/>
				{#if abroad}
					<FactRow
						row="country"
						label={m.till_setup_customer_data_country({}, options)}
						values={[tillCountryName(card.country, locale)]}
						testId="till-customer-row-country"
					/>
				{:else}
					<FactRow
						row="tax-office"
						label={m.till_setup_customer_data_tax_office({}, options)}
						values={[card.taxOffice ?? notGiven]}
						muted={card.taxOffice === null}
						testId="till-customer-row-tax-office"
					/>
				{/if}
				<FactRow
					row="address"
					label={m.till_setup_customer_data_address({}, options)}
					values={[tillCustomerAddressLine(card) ?? notGiven]}
					muted={tillCustomerAddressLine(card) === null}
					testId="till-customer-row-address"
				/>
				{#if !abroad}
					<FactRow
						row="activity"
						label={m.till_setup_customer_data_job_title({}, options)}
						values={[card.activity ?? notGiven]}
						muted={card.activity === null}
						testId="till-customer-row-activity"
					/>
				{/if}
			</div>
			<p
				data-testid="till-customer-source"
				class="mt-3 text-label-lg font-normal text-muted-foreground"
			>
				{tillCustomerSourceNote(card, locale)}
			</p>
			{#if writable && card.check === 'none'}
				<Button
					tone="outline"
					hover={false}
					label={m.till_setup_customer_data_check({}, options)}
					loading={customer.busy === 'check'}
					onclick={() => void customer.checkRegistry()}
					textClass="text-body-md"
					class="mt-4 w-full"
					data-testid="till-customer-check"
				/>
			{/if}
		</section>

		<!-- «Επικοινωνία» (`cuCard` `contact`): the email only as the server's mask (U-169). -->
		<section data-testid="till-customer-contact-section" class="mt-section">
			{#if writable}
				{@render sectionHead(m.till_setup_customer_contact_title({}, options), {
					label: m.till_setup_customer_data_edit({}, options),
					href: links.step(traderId, 'contact'),
					onclick: openStep('contact'),
					testId: 'till-customer-contact-edit'
				})}
			{:else}
				{@render sectionHead(m.till_setup_customer_contact_title({}, options))}
			{/if}
			<div class="[&>[data-slot=fact-row]:first-child]:border-t-0">
				<FactRow
					row="phone"
					label={m.till_setup_customer_contact_phone({}, options)}
					values={[call?.label ?? notGiven]}
					muted={call === null}
					testId="till-customer-row-phone"
				/>
				<FactRow
					row="email"
					label={m.till_setup_customer_contact_email({}, options)}
					values={[card.emailMasked ?? notGiven]}
					muted={card.emailMasked === null}
					testId="till-customer-row-email"
				/>
			</div>
			<p class="mt-3 text-label-lg font-normal text-muted-foreground">
				{m.till_setup_customer_contact_note({}, options)}
			</p>
		</section>

		{#if patientSection}
			<!-- 🔴 D-W62-5D «Ασθενής» (`cuCard` `pat`): linked ⇒ its card (73) and «Αποσύνδεση»; not ⇒ «Σύνδεση με ασθενή». -->
			<section data-testid="till-customer-patient" class="mt-section">
				{#if card.patientId}
					{@const patientId = card.patientId}
					{#if writable}
						{@render sectionHead(m.till_setup_customer_patient_title({}, options), {
							label: m.till_setup_customer_patient_unlink({}, options),
							onclick: () => customer.ask('unlink'),
							testId: 'till-customer-unlink'
						})}
					{:else}
						{@render sectionHead(m.till_setup_customer_patient_title({}, options))}
					{/if}
					<!-- The screen's address of 73's card, already resolved in the page's language. -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={links.patient(patientId)}
						data-testid="till-customer-patient-row"
						class="group flex min-h-row w-full flex-row items-center gap-3 border-y border-line py-3 text-start outline-none"
					>
						<span
							class="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xs group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
						>
							<span class="text-body-md font-semibold text-foreground"
								>{linked?.name ?? m.till_setup_customer_patient_yours({}, options)}</span
							>
							{#if linked?.line}
								<span class="text-label-lg font-normal text-muted-foreground">{linked.line}</span>
							{/if}
						</span>
						<Ionicon
							name="chevron-forward"
							class="icon-md shrink-0 text-muted-foreground"
							aria-hidden="true"
						/>
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
					<p class="mt-3 text-label-lg font-normal text-muted-foreground">
						{m.till_setup_customer_patient_note({}, options)}
					</p>
				{:else}
					{@render sectionHead(m.till_setup_customer_patient_title({}, options))}
					<p class="text-label-lg font-normal text-muted-foreground">
						{m.till_setup_customer_patient_lead({}, options)}
					</p>
					{#if writable}
						<Button
							tone="outline"
							hover={false}
							label={m.till_setup_customer_patient_link({}, options)}
							onclick={() => customer.ask('link')}
							textClass="text-body-md"
							class="mt-4 w-full"
							data-testid="till-customer-link"
						/>
					{/if}
				{/if}
			</section>
		{/if}

		<!-- 🔴 D-W62-55 · D-W62-5A «Τιμολόγια» (`cuCard` `inv`): the five latest with their state. Rewritten by D-W64-A7 (screen
		     139; before, never a link and «Όλα τα τιμολόγια» only past five): each opens its document (131) one step on, in
		     73's rows' look, and «Όλα τα τιμολόγια ({ν})» — the list's `total` — opens the list for one whenever there is one. -->
		<section data-testid="till-customer-invoices" class="mt-section">
			{@render sectionHead(m.till_setup_customer_invoices_title({}, options))}
			{#if documents.length > 0}
				<div class="flex flex-col border-t border-line">
					{#each documents as row (row.id)}
						<StatusRow
							title={row.title}
							subtitle={row.subtitle}
							pill={row.pill}
							href={links.document(traderId, row.id)}
							onclick={openDocuments(links.document(traderId, row.id))}
							testId={`till-customer-document-${row.id}`}
						/>
					{/each}
				</div>
				{#if allInvoices}
					<Button
						tone="outline"
						hover={false}
						href={links.documents(traderId)}
						onclick={openDocuments(links.documents(traderId))}
						label={allInvoices}
						textClass="text-body-md"
						class="mt-4 w-full"
						data-testid="till-customer-invoices-all"
					/>
				{/if}
			{:else}
				<p
					data-testid="till-customer-invoices-none"
					class="mt-1 text-body-sm text-muted-foreground"
				>
					{m.doctor_patients_none_yet({}, options)}
				</p>
			{/if}
		</section>

		{#if writable}
			<!-- 🔴 U-255.1: underlined, in the colour of 105's «Αρχειοθέτηση είδους»; U-255.2: the window first. -->
			<div class="mt-section">
				<TextButton
					label={m.till_setup_customer_archive_action({}, options)}
					tone="accent"
					underline
					textClass="text-body-md underline-offset-3"
					onclick={() => customer.ask('archive')}
					data-testid="till-customer-archive"
				/>
			</div>
		{/if}

		<Dialogs {locale} {customer} {card} patientName={linked?.name ?? null} />
		{#if patients && writable}
			<Link {locale} {customer} {card} {patients} />
		{/if}
	{:else if customer.state === 'missing'}
		<!-- A business not the doctor's and one that does not exist read the same (the server's one 404). -->
		<EmptyState
			titleAs="h2"
			title={m.till_setup_customer_missing({}, options)}
			actionLabel={m.doctor_appointments_patients_pills_businesses({}, options)}
			actionHref={links.list}
			actionTone="contrast"
			icon={businessGlyph}
			class="pt-section-lg"
			testId="till-customer-missing"
		/>
	{:else if customer.state === 'failed'}
		<EmptyState
			titleAs="h2"
			title={m.doctor_patients_failed_title({}, options)}
			description={m.doctor_appointment_error_body({}, options)}
			actionLabel={m.doctor_today_retry({}, options)}
			onActionPress={() => customer.retry()}
			actionTone="contrast"
			icon={errorGlyph}
			class="pt-section-lg"
			testId="till-customer-failed"
		/>
	{:else}
		<div
			data-testid="till-customer-loading"
			aria-busy="true"
			aria-label={m.till_setup_customer_title({}, options)}
			class="grid gap-3"
		>
			<div class="flex flex-row items-center gap-4">
				<Skeleton class="size-row-lg rounded-full" />
				<Skeleton class="h-control-xs w-1/2 rounded-sm" />
			</div>
			<Skeleton class="h-control-md w-full rounded-md" />
			<Skeleton class="h-placeholder-lg w-full rounded-md" />
		</div>
	{/if}
</article>
