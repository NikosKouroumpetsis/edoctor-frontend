<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillCustomerCard } from '$modules/till/api/traders';
	import {
		tillCustomerTaxMasked,
		tillRegistryAnsweredAt,
		tillRegistryDetailRows,
		tillRegistryFieldLabel
	} from '$modules/till/lib/customer';
	import type { TillCustomer } from '../hooks';
	import RegistryCard from './registry-card.svelte';

	let {
		locale,
		customer,
		card,
		patientName
	}: {
		locale: SupportedLocale;
		customer: TillCustomer;
		card: TillCustomerCard;
		/** The linked patient's name (screen 73's, composed by the screen), for «Αποσύνδεση». */
		patientName: string | null;
	} = $props();

	const options = $derived({ locale });
	const check = $derived(customer.check);
	const vies = $derived(card.check === 'vies');
	const answeredAt = $derived(
		check ? tillRegistryAnsweredAt(check.provider, check.checkedAt, locale) : null
	);
	const close = () => customer.ask(null);
	type Kind = NonNullable<TillCustomer['dialog']>;
	const isOpen = (kind: Kind) => customer.dialog === kind;
	const setOpen = (kind: Kind) => (next: boolean) => customer.ask(next ? kind : null);
</script>

{#snippet actions(
	label: string,
	onclick: () => void,
	loading: boolean,
	testId: string,
	cancel = true,
	disabled = false
)}
	<div class="flex w-full flex-col gap-3">
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			{label}
			{loading}
			{disabled}
			textClass="text-body-lg"
			class="w-full"
			{onclick}
			data-testid={`${testId}-confirm`}
		/>
		{#if cancel}
			<Button
				tone="outline"
				hover={false}
				label={m.booking_change_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={close}
				data-testid={`${testId}-cancel`}
			/>
		{/if}
	</div>
{/snippet}

<!-- 🔴 U-255 · D-W62-5B (`sale.js` `cuSheet`; `119-customer/shots/m-refresh.png`, `m-same.png`, `m-check.png`, `m-unlink.png`,
     `m-arch.png`, `w-refresh-1440.png`, `w-arch-1440.png`): the card's windows — the shared `ActionDialog` (from below under
     744, in the middle from it; 105's way): «Στο μητρώο άλλαξαν» (each field, the card's and «Τώρα στο μητρώο») with
     «Ενημέρωση στοιχείων», «Τα στοιχεία είναι ίδια» with «Εντάξει», «Βρέθηκε στο μητρώο της ΑΑΔΕ» with «Χρήση στοιχείων
     μητρώου», «Αποσύνδεση από τον ασθενή;» and «Αρχειοθέτηση της «…»;» — each saying what changes and what stays. Nothing
     changes before the strong button; every word of the server a text node (U-65.6). -->
<ActionDialog
	bind:open={() => isOpen('changed'), setOpen('changed')}
	title={m.till_setup_customer_registry_changed_title({}, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	testId="till-customer-changed"
>
	<p class="text-body-md text-muted-foreground">
		{m.till_setup_customer_registry_changed_body({}, options)}
	</p>
	{#if check}
		<ul data-testid="till-customer-changes" class="mt-4 flex flex-col">
			{#each check.changes as change (change.field)}
				<li
					data-field={change.field}
					class="border-t border-line py-2.5 text-body-sm first:border-t-0"
				>
					<p class="flex flex-row gap-3">
						<span class="w-2/5 shrink-0 text-muted-foreground"
							>{tillRegistryFieldLabel(change.field, locale)}</span
						>
						<b class="min-w-0 flex-1 font-semibold break-words text-foreground"
							>{change.current || m.doctor_patients_not_given({}, options)}</b
						>
					</p>
					<p class="mt-1 flex flex-row gap-3">
						<span class="w-2/5 shrink-0 text-muted-foreground"
							>{m.till_setup_customer_registry_now({}, options)}</span
						>
						<b class="min-w-0 flex-1 font-semibold break-words text-foreground">{change.registry}</b
						>
					</p>
				</li>
			{/each}
		</ul>
		{#if answeredAt}
			<p class="mt-2 text-label-lg font-normal text-muted-foreground">{answeredAt}</p>
		{/if}
	{/if}
	{#snippet footer()}
		{@render actions(
			m.till_setup_customer_registry_apply({}, options),
			() => void customer.applyRegistry(),
			customer.busy === 'apply',
			'till-customer-changed',
			true,
			!check?.receiptId
		)}
	{/snippet}
</ActionDialog>

<ActionDialog
	bind:open={() => isOpen('same'), setOpen('same')}
	title={m.till_setup_customer_registry_same_title({}, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	testId="till-customer-same"
>
	<p class="text-body-md text-muted-foreground">
		{vies
			? m.till_setup_customer_registry_same_body_vies({}, options)
			: m.till_setup_customer_registry_same_body_gsis({}, options)}
	</p>
	{#snippet footer()}
		{@render actions(
			m.doctor_office_active_ok({}, options),
			close,
			false,
			'till-customer-same',
			false
		)}
	{/snippet}
</ActionDialog>

<ActionDialog
	bind:open={() => isOpen('found'), setOpen('found')}
	title={m.till_setup_customer_registry_found_gsis({}, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	testId="till-customer-found"
>
	<p class="mb-4 text-body-md text-muted-foreground">
		{m.till_setup_customer_registry_found_body({}, options)}
	</p>
	{#if check?.registry}
		<RegistryCard
			name={check.registry.name}
			rows={[
				{
					id: 'tax',
					label: m.till_setup_customer_data_tax_number({}, options),
					value: tillCustomerTaxMasked(card.taxTail)
				},
				...tillRegistryDetailRows(check.registry, card.country, locale)
			]}
			foot={answeredAt}
			testId="till-customer-found-card"
		/>
	{/if}
	{#snippet footer()}
		{@render actions(
			m.till_setup_customer_registry_use({}, options),
			() => void customer.applyRegistry(),
			customer.busy === 'apply',
			'till-customer-found',
			true,
			!check?.receiptId
		)}
	{/snippet}
</ActionDialog>

<ActionDialog
	bind:open={() => isOpen('unlink'), setOpen('unlink')}
	title={m.till_setup_customer_patient_unlink_title({}, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	testId="till-customer-unlink-dialog"
>
	<p class="text-body-md text-muted-foreground">
		{m.till_setup_customer_patient_unlink_body(
			{ name: patientName ?? m.till_setup_customer_patient_yours({}, options) },
			options
		)}
	</p>
	{#snippet footer()}
		{@render actions(
			m.till_setup_customer_patient_unlink({}, options),
			() => void customer.unlink(),
			customer.busy === 'unlink',
			'till-customer-unlink-dialog'
		)}
	{/snippet}
</ActionDialog>

<ActionDialog
	bind:open={() => isOpen('archive'), setOpen('archive')}
	title={m.till_setup_customer_archive_title({ name: card.name }, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	testId="till-customer-archive-dialog"
>
	<p class="text-body-md text-muted-foreground">
		{m.till_setup_customer_archive_body({}, options)}
	</p>
	{#snippet footer()}
		{@render actions(
			m.till_setup_customer_archive_confirm({}, options),
			() => void customer.archive(),
			customer.busy === 'archive',
			'till-customer-archive-dialog'
		)}
	{/snippet}
</ActionDialog>
