<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillLookPage } from '../hooks';

	let { locale, page }: { locale: SupportedLocale; page: TillLookPage } = $props();

	const options = $derived({ locale });
	const open = $derived(page.sheet === 'remove');
	// The window keeps its office's name while it leaves.
	let office = $state('');
	$effect(() => {
		if (open && page.office) office = page.office.title;
	});
</script>

<!-- 🔴 U-255.2 (`print.js` `lkSheet` `rm`; `127-look/shots/m-rm.png`): the question before the logo goes — the shared
     `ActionDialog` (from below under 744, in the middle from it): «Αφαίρεση λογοτύπου;», what stops and what stays, «Αφαίρεση»
     (strong) over «Άκυρο». Nothing changes before the first button. -->
<ActionDialog
	bind:open={() => open, (next) => !next && page.close()}
	title={m.till_look_remove_title({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => page.close()}
	testId="till-look-remove-dialog"
>
	<p class="text-body-md text-muted-foreground">{m.till_look_remove_body({ office }, options)}</p>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.doctor_photos_remove({}, options)}
				loading={page.removing}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => void page.removeLogo()}
				data-testid="till-look-remove-confirm"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_photos_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => page.close()}
				data-testid="till-look-remove-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
