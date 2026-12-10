<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillCardStation } from '$modules/till/api/terminals';
	import { tillRemoveCardWords } from '$modules/till/lib/terminals';

	let {
		locale,
		station,
		busy,
		onConfirm,
		onClose
	}: {
		locale: SupportedLocale;
		/** The device whose card goes (`null` closed). */
		station: TillCardStation | null;
		/** The removal on its way: its button says so, the window stays. */
		busy: boolean;
		onConfirm: () => void;
		onClose: () => void;
	} = $props();

	const options = $derived({ locale });
	// The window keeps its words while it leaves.
	let last = $state<{ title: string; body: string } | null>(null);
	const asked = $derived(station ? tillRemoveCardWords(station, locale) : null);
	$effect(() => {
		if (asked) last = asked;
	});
	const words = $derived(asked ?? last);
</script>

<!-- 🔴 D-W62-27 · U-255.2 (`sale.js` `tmSheet` `rm`; `121-terminals/shots/m-rm.png`, `m-rmiris.png`): the question before a
     card goes — the shared `ActionDialog` (from below under 744, in the middle from it; 101 / 105's way): «Αφαίρεση της
     κάρτας από το «{συσκευή}»;», what stops and what stays, and «Το IRIS γίνεται μέσω {πάροχος}· σταματά κι αυτό.» when it is
     the last device of the IRIS's provider (the server's `stopsIris`). «Αφαίρεση» (strong) over «Άκυρο»; nothing changes
     before the first one. Every word a text node. -->
<ActionDialog
	bind:open={() => asked !== null, (next) => !next && onClose()}
	title={words?.title ?? ''}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => onClose()}
	testId="till-terminals-remove-dialog"
>
	<p data-testid="till-terminals-remove-body" class="text-body-md text-muted-foreground">
		{words?.body ?? ''}
	</p>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.doctor_photos_remove({}, options)}
				loading={busy}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => onConfirm()}
				data-testid="till-terminals-remove-confirm"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_photos_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => onClose()}
				data-testid="till-terminals-remove-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
