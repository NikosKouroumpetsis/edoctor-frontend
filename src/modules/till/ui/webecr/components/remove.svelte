<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillWebEcrTerminal } from '../hooks';

	let { locale, page }: { locale: SupportedLocale; page: TillWebEcrTerminal } = $props();

	const options = $derived({ locale });
	const open = $derived(page.sheet === 'remove');
	// The window keeps its words while it leaves.
	let last = $state<{ blocked: boolean; title: string; lines: string[] } | null>(null);
	$effect(() => {
		if (open && page.removeWords) last = page.removeWords;
	});
	const words = $derived(open ? (page.removeWords ?? last) : last);
</script>

<!-- 🔴 D-W62-34 / 35 · U-255.2 (`sale.js` `tmSheet` `erm`; `122-webecr/shots/w-rm-1440.png`, `m-rm.png`, `m-rmiris.png`,
     `m-rmblock.png`): the question before a terminal goes — the shared `ActionDialog` (from below under 744, in the middle
     from it; 101 / 105's way): «Αφαίρεση του «{όνομα}»;», what stops and what stays, and for each office whose IRIS it alone
     carries «Στο ιατρείο {ιατρείο} … σταματά κι αυτό.»; «Αφαίρεση» (strong) over «Άκυρο». While a payment on it waits for a
     decision: «Δεν αφαιρείται ακόμη», why, «Κλείσιμο» (the link to that payment joins with screen 114, D-W62-34). Nothing
     changes before the first button. Every word a text node. -->
<ActionDialog
	bind:open={() => open, (next) => !next && page.close()}
	title={words?.title ?? ''}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => page.close()}
	testId="till-webecr-remove-dialog"
>
	<div data-testid="till-webecr-remove-body" data-blocked={words?.blocked || undefined}>
		{#each words?.lines ?? [] as line, index (index)}
			<p class={['text-body-md text-muted-foreground', index > 0 && 'mt-2']}>{line}</p>
		{/each}
	</div>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			{#if words?.blocked}
				<Button
					tone="outline"
					hover={false}
					label={m.booking_close({}, options)}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => page.close()}
					data-testid="till-webecr-remove-close"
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
					data-testid="till-webecr-remove-confirm"
				/>
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_photos_cancel({}, options)}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => page.close()}
					data-testid="till-webecr-remove-cancel"
				/>
			{/if}
		</div>
	{/snippet}
</ActionDialog>
