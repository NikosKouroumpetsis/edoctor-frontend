<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { TextareaField } from '$shared/ui/molecules/textarea-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Chip } from '$shared/ui/primitives/chip';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { TILL_LOOK_MESSAGE_MAX_LENGTH } from '$modules/till/config';
	import type { TillLookPage } from '../hooks';

	let { locale, page }: { locale: SupportedLocale; page: TillLookPage } = $props();

	const options = $derived({ locale });
	const open = $derived(page.sheet === 'message');
	// The window keeps its office's name while it leaves.
	let office = $state('');
	$effect(() => {
		if (open && page.office) office = page.office.title;
	});
</script>

<!-- 🔴 D-W63-45 · U-214 (`print.js` `lkSheet` `msg`; `127-look/shots/w-1440-msg.png`): «Μήνυμα στο τέλος» — the shared
     `ActionDialog` (from below under 744, in the middle from it, as the prototype's web), where it prints, «Μήνυμα» with the
     message it has (255 at most, its counter «{ν} / 255 χαρακτήρες. Κενό = χωρίς μήνυμα.»), while it is empty «Προτάσεις»
     whose press puts one in the field (nothing is saved before «Αποθήκευση»), «Αποθήκευση» (strong) over «Άκυρο». Every
     word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => open, (next) => !next && page.close()}
	title={m.till_look_message({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => page.close()}
	testId="till-look-message-dialog"
>
	<p class="text-body-md text-muted-foreground">
		{m.till_look_message_lead({ office }, options)}
	</p>
	<div class="mt-4">
		<TextareaField
			label={m.till_look_message_field({}, options)}
			placeholder=""
			value={page.typedMessage}
			counter={page.messageCounter}
			maxLength={TILL_LOOK_MESSAGE_MAX_LENGTH}
			onInput={(value) => page.typeMessage(value)}
			testId="till-look-message-field"
		/>
	</div>
	{#if page.suggestions.length > 0}
		<div data-testid="till-look-message-suggestions" class="mt-3">
			<p class="text-label-lg text-muted-foreground">{m.till_look_suggestions({}, options)}</p>
			<div class="mt-1.5 flex flex-wrap gap-2">
				{#each page.suggestions as suggestion (suggestion)}
					<Chip
						label={suggestion}
						variant="outline"
						onclick={() => page.suggest(suggestion)}
						data-testid="till-look-message-suggestion"
					/>
				{/each}
			</div>
		</div>
	{/if}
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.doctor_photos_save({}, options)}
				loading={page.savingMessage}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => void page.saveMessage()}
				data-testid="till-look-message-save"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_photos_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => page.close()}
				data-testid="till-look-message-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
