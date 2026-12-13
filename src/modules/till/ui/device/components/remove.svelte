<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillDevicePage } from '../hooks';

	let { locale, page }: { locale: SupportedLocale; page: TillDevicePage } = $props();

	const options = $derived({ locale });
	const open = $derived(page.sheet === 'remove');
	// The window keeps its words while it leaves.
	let last = $state<{ blocked: boolean; title: string; lines: string[] } | null>(null);
	$effect(() => {
		if (open && page.removeWords) last = page.removeWords;
	});
	const words = $derived(open ? (page.removeWords ?? last) : last);
</script>

<!-- 🔴 U-255.2 · D-W63-21 · D-W63-26 (`print.js` `sheet` `rm` / `rmblock`; `125-device-page/shots/w-1440-rm.png`, `m-rm.png`,
     `m-rmblock.png`): the question before a device goes — the shared `ActionDialog` (from below under 744, in the middle from
     it; 122's way): «Αφαίρεση του «{όνομα}»;», what goes with it and what stays; «Αφαίρεση» (strong) over «Άκυρο». While a
     card payment on it waits for a decision (the server's 409): «Δεν αφαιρείται ακόμη», why, «Η πληρωμή που περιμένει» (114)
     over «Κλείσιμο». Nothing changes before the first button. Every word a text node. -->
<ActionDialog
	bind:open={() => open, (next) => !next && page.close()}
	title={words?.title ?? ''}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => page.close()}
	testId="till-device-remove-dialog"
>
	<div data-testid="till-device-remove-body" data-blocked={words?.blocked || undefined}>
		{#each words?.lines ?? [] as line, index (index)}
			<p class={['text-body-md text-muted-foreground', index > 0 && 'mt-2']}>{line}</p>
		{/each}
	</div>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			{#if words?.blocked}
				{#if page.heldHref}
					<Button
						tone="contrast"
						bordered={false}
						hover={false}
						label={m.till_device_blocked_payment({}, options)}
						href={page.heldHref}
						textClass="text-body-lg"
						class="w-full"
						data-testid="till-device-remove-payment"
					/>
				{/if}
				<Button
					tone="outline"
					hover={false}
					label={m.booking_close({}, options)}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => page.close()}
					data-testid="till-device-remove-close"
				/>
			{:else}
				<Button
					tone="contrast"
					bordered={false}
					hover={false}
					label={m.doctor_photos_remove({}, options)}
					loading={page.removing}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => void page.remove()}
					data-testid="till-device-remove-confirm"
				/>
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_photos_cancel({}, options)}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => page.close()}
					data-testid="till-device-remove-cancel"
				/>
			{/if}
		</div>
	{/snippet}
</ActionDialog>
