<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { tillItemArchiveWords } from '$modules/till/lib/item-form';
	import type { TillItem } from '../hooks';

	let { locale, form }: { locale: SupportedLocale; form: TillItem } = $props();

	const options = $derived({ locale });
	const words = $derived(
		form.item ? tillItemArchiveWords(form.item.description, form.storedService, locale) : null
	);
</script>

<!-- 🔴 U-255 · D-W61-89 (`till.js` `ieSheet` `arch`, `105-item/shots/m-arch.png`, `w-1440-arch.png`): the page's one window of
     a change — the shared `ActionDialog` (from below under 744, in the middle from it; screens 100 / 103's way).
     «Αρχειοθέτηση είδους;» says what stops (its saved words), what stays, where it comes back from, and — when the server
     ties it to a service of the profile — that the service is left without an item. The two buttons one under the other,
     the strong one first. Nothing changes before the first one. Every word a text node. -->
{#if words}
	<ActionDialog
		bind:open={() => form.asked, (next) => form.ask(next)}
		title={words.title}
		wrapTitle
		closeLabel={m.booking_close({}, options)}
		onDismiss={() => form.ask(false)}
		testId="till-item-dialog"
	>
		<p data-testid="till-item-dialog-body" class="text-body-md text-muted-foreground">
			{words.body}
		</p>
		{#snippet footer()}
			<div class="flex w-full flex-col gap-3">
				<Button
					tone="contrast"
					bordered={false}
					hover={false}
					label={words.action}
					loading={form.archiving}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => void form.archive()}
					data-testid="till-item-dialog-confirm"
				/>
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_photos_cancel({}, options)}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => form.ask(false)}
					data-testid="till-item-dialog-cancel"
				/>
			</div>
		{/snippet}
	</ActionDialog>
{/if}
