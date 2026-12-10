<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { TILL_WEBECR_NAME_MAX_LENGTH } from '$modules/till/config';
	import { tillWebEcrNameTyped } from '$modules/till/lib/webecr';
	import type { TillWebEcrTerminal } from '../hooks';

	let { locale, page }: { locale: SupportedLocale; page: TillWebEcrTerminal } = $props();

	const options = $derived({ locale });
	const open = $derived(page.sheet === 'name');
	// The words of the field's help keep the terminal's TID while the window leaves.
	const tid = $derived(page.terminal?.tid ?? '');

	/** The field keeps only what it holds (a control character typed or pasted leaves nothing behind). */
	function keepTyped(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillWebEcrNameTyped(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}
</script>

<!-- 🔴 D-W62-32 (`sale.js` `tmSheet` `ename`; `122-webecr/shots/m-name.png`): the name's window — the shared
     `ActionDialog` (from below under 744, in the middle from it), «Όνομα τερματικού», where it shows, «Όνομα · προαιρετικά»
     with the name it has, «Αν μείνει κενό: «Τερματικό {TID}».» under it (or a refused save's words), «Αποθήκευση» (strong)
     over «Άκυρο». Every word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => open, (next) => !next && page.close()}
	title={m.till_webecr_name_title({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => page.close()}
	testId="till-webecr-name-dialog"
>
	<p class="text-body-md text-muted-foreground">{m.till_webecr_name_lead({}, options)}</p>
	<div class="mt-4">
		<TextField
			label={m.till_webecr_name_optional({}, options)}
			size="lg"
			autocomplete="off"
			maxlength={TILL_WEBECR_NAME_MAX_LENGTH}
			readonly={page.savingName}
			error={page.nameFailure ?? undefined}
			helperText={m.till_webecr_name_empty({ tid }, options)}
			bind:value={() => page.typedName, (next: string) => page.typeName(next)}
			oninput={keepTyped}
			data-testid="till-webecr-name-field"
		/>
	</div>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.doctor_photos_save({}, options)}
				loading={page.savingName}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => void page.saveName()}
				data-testid="till-webecr-name-save"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_photos_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => page.close()}
				data-testid="till-webecr-name-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
