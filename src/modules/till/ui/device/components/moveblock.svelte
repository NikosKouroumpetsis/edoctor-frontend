<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillDevicePage } from '../hooks';

	let { locale, page }: { locale: SupportedLocale; page: TillDevicePage } = $props();

	const options = $derived({ locale });
	const open = $derived(page.sheet === 'moveblock');
	// The window keeps its way to the payment while it leaves.
	let last = $state<string | null>(null);
	$effect(() => {
		if (open) last = page.heldHref;
	});
	const href = $derived(open ? page.heldHref : last);
</script>

<!-- 🔴 D-W63-0A · D-W63-21 · D-W63-26 (card w63-w2b; the application's `till-station-blocked-sheet`, `print.js` `rmblock`):
     a move the server refused while a card payment on the device waits for a decision (its 409) — «Κόβει αποδείξεις στο»
     has closed and this window says so in the removal's shape (`remove.svelte`'s «Δεν αφαιρείται ακόμη», the shared
     `ActionDialog`: from below under 744, in the middle from it): «Δεν αλλάζει ιατρείο ακόμη», why, «Η πληρωμή που
     περιμένει» (114; only with both of the server's ids) over «Κλείσιμο». Nothing moved. Every word a text node. -->
<ActionDialog
	bind:open={() => open, (next) => !next && page.close()}
	title={m.till_device_blocked_move_title({}, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => page.close()}
	testId="till-device-moveblock-dialog"
>
	<div data-testid="till-device-moveblock-body">
		<p class="text-body-md text-muted-foreground">{m.till_device_blocked_body({}, options)}</p>
	</div>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			{#if href}
				<Button
					tone="contrast"
					bordered={false}
					hover={false}
					label={m.till_device_blocked_payment({}, options)}
					{href}
					textClass="text-body-lg"
					class="w-full"
					data-testid="till-device-moveblock-payment"
				/>
			{/if}
			<Button
				tone="outline"
				hover={false}
				label={m.booking_close({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => page.close()}
				data-testid="till-device-moveblock-close"
			/>
		</div>
	{/snippet}
</ActionDialog>
