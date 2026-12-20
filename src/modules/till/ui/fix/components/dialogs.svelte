<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import {
		TILL_FIX_REASON_MAX_LENGTH,
		tillFixCancelReason,
		tillFixCancelSheet,
		tillFixCustomerLead,
		tillFixDateLead,
		tillFixDateProblem,
		tillFixNumberSheet
	} from '$modules/till/lib/fix';
	import type { TillFixFlow } from '../hooks';

	let { locale, fix }: { locale: SupportedLocale; fix: TillFixFlow } = $props();

	const options = $derived({ locale });
	const issued = $derived(fix.issued);
	const sheet = $derived(fix.sheet);
	const isOpen = (kind: NonNullable<TillFixFlow['sheet']>) => sheet === kind && issued !== null;
	const setOpen = (next: boolean) => {
		if (!next) fix.close();
	};
	const dateError = $derived(
		issued && fix.draft.dayTried ? tillFixDateProblem(fix.draft.day, issued, locale) : null
	);
	const number = $derived(issued ? tillFixNumberSheet(issued, fix.next, locale) : null);
	const cancel = $derived(issued ? tillFixCancelSheet(issued, locale) : null);
	const noteError = $derived(
		fix.draft.noteTried && !tillFixCancelReason(fix.draft.note)
			? m.till_fix_cancel_error({}, options)
			: undefined
	);
	const hasTrader = $derived(issued?.document.customer.traderId != null);
</script>

<!-- 🔴 D-W64-59 · U-321 (`134-fix.html` «Η αλλαγή σου», `134-fix/shots/m-*-sheet.png`, `w-1440-sheet.png`): the windows of 134
     — the shared `ActionDialog` (a sheet below 744, a window from it), each saying what changes: its choices / fields 28 from
     its buttons (`mt-6 pt-1`), the two buttons 12 apart (`gap-3`), its rows of a choice taller (`strong`, 64). -->
{#snippet buttons(label: string, testId: string, onclick: () => void, disabled = false)}
	<!-- U-321: 28 from the fields — the scale's 24 and 4 (no step of 28 on it). -->
	<div class="mt-6 flex w-full flex-col gap-3 pt-1">
		<!-- The strong button as every confirmation of the till's (107's «Ακύρωση απόδειξης», 119's «Αρχειοθέτηση»). -->
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			{label}
			loading={fix.busy}
			{disabled}
			textClass="text-body-lg"
			class="w-full"
			{onclick}
			data-testid={`${testId}-confirm`}
		/>
		<Button
			tone="outline"
			hover={false}
			label={m.payments_sale_cancel_back({}, options)}
			textClass="text-body-lg"
			class="w-full"
			onclick={() => fix.close()}
			data-testid={`${testId}-back`}
		/>
	</div>
{/snippet}

<!-- 🔴 D-W64-51 · D-W64-52 (`docs.js` `fxSheet` `date`): «Αλλαγή ημερομηνίας» — «ΑΠΥ-Α 125 · σήμερα γράφει …», «Ημερομηνία
     έκδοσης» (only back in time, up to the server's today), «Διόρθωση και αποστολή» / «Πίσω». -->
<ActionDialog
	bind:open={() => isOpen('issue-date'), setOpen}
	title={m.till_fix_date({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => fix.close()}
	testId="till-fix-date"
>
	{#if issued}
		<p data-testid="till-fix-date-lead" class="text-body-md text-muted-foreground">
			{tillFixDateLead(issued, locale)}
		</p>
		<div data-testid="till-fix-date-field" class="mt-4">
			<DateOfBirthField
				variant="single"
				size="lg"
				allowFuture
				label={m.till_fix_date_field({}, options)}
				bind:value={() => fix.draft.day, (next: string) => fix.typeDay(next)}
				helperText={m.till_fix_date_help({}, options)}
				error={dateError ?? undefined}
			/>
		</div>
		{@render buttons(m.till_fix_date_go({}, options), 'till-fix-date', () => void fix.confirm())}
	{/if}
</ActionDialog>

<!-- 🔴 D-W64-51 (`docs.js` `fxSheet` `num`): «Αλλαγή αριθμού» — what happens to the old number, «Σειρά / Τώρα / Νέος αριθμός»
     (the server's next free one), «Αλλαγή και αποστολή»; a series a card payment holds waits. -->
<ActionDialog
	bind:open={() => isOpen('series-number'), setOpen}
	title={m.till_fix_number({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => fix.close()}
	testId="till-fix-number"
>
	{#if number}
		<p data-testid="till-fix-number-lead" class="text-body-md text-muted-foreground">
			{number.lead}
		</p>
		{#if fix.nextState === 'failed'}
			<div class="mt-4">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => fix.retry()}
					testId="till-fix-number-error"
				/>
			</div>
		{:else if fix.next?.busy}
			<p data-testid="till-fix-number-busy" class="mt-4 text-body-sm text-muted-foreground">
				{m.payments_checkout_blocker_series_busy({}, options)}
			</p>
		{/if}
		<dl
			data-testid="till-fix-number-rows"
			class="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 rounded-xl border border-line px-5 py-1 text-body-md"
		>
			<dt class="border-b border-line py-3 text-muted-foreground">
				{m.till_fix_number_series({}, options)}
			</dt>
			<dd class="border-b border-line py-3 text-foreground">{number.series}</dd>
			<dt class="border-b border-line py-3 text-muted-foreground">
				{m.till_fix_number_now({}, options)}
			</dt>
			<dd class="border-b border-line py-3 text-foreground tabular-nums">{number.now}</dd>
			<dt class="py-3 text-muted-foreground">{m.till_fix_number_new({}, options)}</dt>
			<dd data-testid="till-fix-number-next" class="py-3 text-foreground tabular-nums">
				{#if number.next}
					{number.next}
				{:else}
					<Skeleton class="h-control-xs w-1/3 rounded-md" />
				{/if}
			</dd>
		</dl>
		{@render buttons(
			m.till_fix_number_go({}, options),
			'till-fix-number',
			() => void fix.confirm(),
			!fix.next || fix.next.busy
		)}
	{/if}
</ActionDialog>

<!-- 🔴 D-W64-51 · D-W64-52 (`docs.js` `fxSheet` `cust`, `m-cust-sheet.png`): «Αλλαγή πελάτη» of an invoice — its business with
     its tax number (D-W62-40: this page alone), «Ενημέρωση από το μητρώο της ΑΑΔΕ» (a stored business) or «Άλλος πελάτης»
     (a page, U-102), «Ενημέρωση και αποστολή» / «Επιλογή πελάτη». -->
<ActionDialog
	bind:open={() => isOpen('counterpart'), setOpen}
	title={m.till_fix_customer({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => fix.close()}
	testId="till-fix-customer"
>
	{#if issued}
		{@const lead = tillFixCustomerLead(issued, locale)}
		{#if lead}
			<p data-testid="till-fix-customer-lead" class="text-body-md text-muted-foreground">
				{lead}
			</p>
		{/if}
		<div class="mt-4">
			<RadioRows
				label={m.till_fix_customer({}, options)}
				value={fix.draft.customer}
				frame="always"
				notePlace="under"
				strong
				options={[
					...(hasTrader
						? [
								{
									value: 'registry',
									label: m.till_fix_customer_registry({}, options),
									note: m.till_fix_customer_registry_line({}, options)
								}
							]
						: []),
					{
						value: 'other',
						label: m.till_fix_customer_other({}, options),
						note: m.till_fix_customer_other_line({}, options)
					}
				]}
				onChange={(value) => fix.chooseCustomer(value)}
				testId="till-fix-customer-choices"
			/>
		</div>
		{@render buttons(
			fix.draft.customer === 'registry'
				? m.till_fix_customer_go({}, options)
				: m.till_fix_customer_pick({}, options),
			'till-fix-customer',
			() => void fix.confirm()
		)}
	{/if}
</ActionDialog>

<!-- 🔴 D-W64-55 · U-255 (`docs.js` `fxSheet` cancel, `m-cancel.png`, `w-1440-sheet.png`): «Ακύρωση της ΑΠΥ-Α 125;» — what stops
     and what stays, «Πληρώθηκε {ποσό} με κάρτα» with what to do for the money, «Γιατί ακυρώνεται» (required, 1 … 500), the
     strong «Ακύρωση της απόδειξης» / «Πίσω» (107's confirmation). -->
<ActionDialog
	bind:open={() => isOpen('cancel'), setOpen}
	title={cancel?.title ?? ''}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => fix.close()}
	testId="till-fix-cancel"
>
	{#if cancel}
		<p data-testid="till-fix-cancel-body" class="text-body-md text-muted-foreground">
			{cancel.body}
		</p>
		{#if cancel.paid}
			<NoticeCard
				tone="warm"
				title={cancel.paid.title}
				lines={[cancel.paid.body]}
				testId="till-fix-cancel-paid"
				class="mt-4"
			/>
		{/if}
		<div class="mt-4">
			<TextField
				label={m.till_fix_cancel_why({}, options)}
				size="lg"
				autocomplete="off"
				maxlength={TILL_FIX_REASON_MAX_LENGTH}
				placeholder={m.till_fix_cancel_placeholder({}, options)}
				error={noteError}
				helperText={cancel.help}
				bind:value={() => fix.draft.note, (next: string) => fix.typeNote(next)}
				data-testid="till-fix-cancel-reason"
			/>
		</div>
		{@render buttons(fix.page?.cancel?.label ?? '', 'till-fix-cancel', () => void fix.cancel())}
	{/if}
</ActionDialog>
