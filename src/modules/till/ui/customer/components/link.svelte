<script lang="ts">
	import { untrack } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { handleRovingKeydown, useId } from '$shared/lib/headless';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillCustomerCard } from '$modules/till/api/traders';
	import { TILL_CUSTOMER_PATIENT_SEARCH_MAX_LENGTH } from '$modules/till/config';
	import { tillCustomerPatientTyped } from '$modules/till/lib/customer';
	import type { TillCustomer } from '../hooks';
	import type { TillCustomerPatients } from '../types';

	let {
		locale,
		customer,
		card,
		patients
	}: {
		locale: SupportedLocale;
		customer: TillCustomer;
		card: TillCustomerCard;
		patients: TillCustomerPatients;
	} = $props();

	const options = $derived({ locale });
	const open = $derived(customer.dialog === 'link');
	const errorId = useId(undefined, 'till-customer-link-error');
	// The screen reads the doctor's patients only while the window is open.
	$effect(() => {
		const now = open;
		untrack(() => patients.open(now));
	});
	const picked = $derived(
		patients.choices.find((choice) => choice.patientId === customer.picked) ?? null
	);
	const problem = $derived(
		customer.pickTaken
			? m.till_setup_customer_patient_taken({}, options)
			: customer.pickMissing
				? m.till_setup_customer_patient_pick({}, options)
				: null
	);
	let group = $state<HTMLDivElement | null>(null);
	const free = $derived(patients.choices.filter((choice) => !customer.isTaken(choice.patientId)));
	const tabStop = $derived(
		free.some((choice) => choice.patientId === customer.picked)
			? customer.picked
			: (free[0]?.patientId ?? null)
	);
	function onkeydown(event: KeyboardEvent) {
		if (!group) return;
		const moved = handleRovingKeydown(event, group, { orientation: 'vertical' });
		const next = moved?.dataset.value;
		if (next) customer.pick(next);
	}
</script>

<!-- 🔴 D-W62-53 · D-W62-5D (`sale.js` `cuSheet` `link`; `119-customer/shots/m-link.png`, `m-linkerr.png`, `w-link-1440.png`):
     «Σύνδεση με ασθενή» — the shared window (below 744 from below, from 744 in the middle): «Ο ασθενής που είναι και η
     επιχείρηση «…». Ένας ασθενής συνδέεται με έναν πελάτη.», screen 73's search («Όνομα, επώνυμο ή κινητό», 40 at most),
     the doctor's patients one under the other (U-112) — one another business already is reads «Συνδεδεμένος με άλλον
     πελάτη» and is never chosen —, «Διαλέξτε έναν ασθενή.» after «Σύνδεση» with none. Every word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => open, (next) => customer.ask(next ? 'link' : null)}
	title={m.till_setup_customer_patient_link({}, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	testId="till-customer-link-dialog"
>
	<p class="mb-4 text-body-md text-muted-foreground">
		{m.till_setup_customer_patient_link_body({ name: card.name }, options)}
	</p>
	<SearchField
		shape="pill"
		value={patients.typed}
		onChangeText={(next) => patients.search(tillCustomerPatientTyped(next))}
		onClear={() => patients.search('')}
		placeholder={m.doctor_new_search_placeholder({}, options)}
		aria-label={m.doctor_new_search_label({}, options)}
		maxlength={TILL_CUSTOMER_PATIENT_SEARCH_MAX_LENGTH}
		autocomplete="off"
		autocapitalize="off"
		spellcheck={false}
		testId="till-customer-link-search"
		class="mb-3"
	/>
	{#if patients.state === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_new_search_failed({}, options)}
			actionLabel={m.doctor_availability_retry({}, options)}
			onAction={() => patients.retry()}
			testId="till-customer-link-failed"
		/>
	{:else if patients.state === 'loading'}
		<div data-testid="till-customer-link-loading" aria-busy="true" class="grid gap-2">
			<Skeleton class="h-row w-full rounded-md" />
			<Skeleton class="h-row w-full rounded-md" />
		</div>
	{:else if patients.choices.length === 0}
		<p data-testid="till-customer-link-none" role="status" class="text-body-sm text-foreground">
			{m.doctor_new_none({ text: patients.typed.trim() }, options)}
		</p>
	{:else}
		<div
			bind:this={group}
			role="radiogroup"
			aria-label={m.till_setup_customer_patient_title({}, options)}
			aria-describedby={problem ? errorId : undefined}
			tabindex={-1}
			data-testid="till-customer-link-choices"
			{onkeydown}
			class="flex flex-col rounded-md border border-line-2 px-4"
		>
			{#each patients.choices as choice, index (choice.patientId)}
				{@const taken = customer.isTaken(choice.patientId)}
				{@const checked = customer.picked === choice.patientId}
				<button
					type="button"
					role="radio"
					aria-checked={checked}
					data-roving-item={taken ? undefined : ''}
					data-value={choice.patientId}
					data-taken={taken || undefined}
					disabled={taken}
					tabindex={tabStop === choice.patientId ? 0 : -1}
					data-testid={`till-customer-link-choice-${choice.patientId}`}
					class={cn(
						'group flex min-h-control-xl w-full flex-row items-center justify-between gap-3 text-start outline-none disabled:cursor-not-allowed',
						index > 0 && 'border-t border-border'
					)}
					onclick={() => customer.pick(choice.patientId)}
				>
					<span class="flex min-w-0 flex-col py-2.5">
						<span
							class={cn(
								'text-body-md font-semibold',
								taken ? 'text-muted-foreground' : 'text-foreground'
							)}>{choice.name}</span
						>
						<small class="mt-0.5 text-label-lg font-normal text-muted-foreground"
							>{taken
								? m.till_setup_customer_patient_taken({}, options)
								: (choice.line ?? '')}</small
						>
					</span>
					<span
						aria-hidden="true"
						class={cn(
							'flex size-6 shrink-0 items-center justify-center rounded-full group-focus-visible:ring-3 group-focus-visible:ring-ring/50',
							checked ? 'border-2 border-foreground' : 'border border-muted-foreground'
						)}
					>
						{#if checked}<span class="size-3 rounded-full bg-foreground"></span>{/if}
					</span>
				</button>
			{/each}
		</div>
	{/if}
	{#if problem}
		<p
			id={errorId}
			role="alert"
			data-testid="till-customer-link-error"
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{problem}
		</p>
	{/if}
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.till_setup_customer_patient_link_confirm({}, options)}
				loading={customer.busy === 'link'}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => void customer.link(picked?.name ?? null)}
				data-testid="till-customer-link-confirm"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.booking_change_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => customer.ask(null)}
				data-testid="till-customer-link-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
