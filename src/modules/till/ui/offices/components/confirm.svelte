<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillOfficeAsked, TillOfficeForm } from '../hooks';

	let {
		locale,
		form,
		office,
		seat
	}: {
		locale: SupportedLocale;
		form: TillOfficeForm;
		/** The open office's street and number («Πατησίων 45»). */
		office: string;
		/** The office that is the seat now (its street and number), the one «Ορισμός ως έδρα» takes it from. */
		seat: string;
	} = $props();

	const options = $derived({ locale });
	// The window keeps its words while it leaves (its question closed, its way out still in sight).
	let last = $state<TillOfficeAsked>('remove');
	$effect(() => {
		const now = form.asked;
		if (now) last = now;
	});
	const toSeat = $derived((form.asked ?? last) === 'seat');
</script>

<!-- 🔴 D-W61-3C · U-255.2 (`till.js` `ofcSheet`, `100-offices/shots/m-sheet-hq.png`, `m-sheet-del.png`, `w-1440-del.png`):
     the one small window of the page — the shared `ActionDialog` (from below under 744, in the middle from it; screen 87's
     way). «Νέα έδρα το «…»;» says the seat leaves the other office and every number stays; «Αφαίρεση ταμείου;» says what
     stops and what stays. The two buttons one under the other, the strong one first (the prototype's sheet). Nothing
     changes before the first one. Every word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => form.asked !== null, (next) => !next && form.close()}
	title={toSeat
		? m.till_offices_make_seat_title({ office }, options)
		: m.till_offices_remove_title({}, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => form.close()}
	testId="till-office-dialog"
>
	<p
		data-testid="till-office-dialog-body"
		data-mode={toSeat ? 'seat' : 'remove'}
		class="text-body-md text-muted-foreground"
	>
		{toSeat
			? m.till_offices_make_seat_body({ office: seat }, options)
			: m.till_offices_remove_body({ office }, options)}
	</p>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={toSeat ? m.till_offices_make_seat({}, options) : m.till_offices_remove({}, options)}
				loading={form.confirming}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => void form.confirm()}
				data-testid="till-office-dialog-confirm"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_photos_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => form.close()}
				data-testid="till-office-dialog-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
