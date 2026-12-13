<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { TILL_DEVICE_NAME_MAX_LENGTH } from '$modules/till/config';
	import { tillDeviceNameTyped } from '$modules/till/lib/device';
	import type { TillDevicePage } from '../hooks';

	let { locale, page }: { locale: SupportedLocale; page: TillDevicePage } = $props();

	const options = $derived({ locale });
	const open = $derived(page.sheet === 'name');
	// The window keeps its words while it leaves (a computer's or a device's).
	const browser = $derived(page.device?.browser ?? false);

	/** The field keeps only what it holds (a control character typed or pasted leaves nothing behind). */
	function keepTyped(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillDeviceNameTyped(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}
</script>

<!-- 🔴 D-W63-20 · D-W63-26 (`print.js` `sheet` `name`; `125-device-page/shots/w-1440-name.png`, `m-name.png`,
     `m-namedup.png`): the name's window — the shared `ActionDialog` (from below under 744, in the middle from it), «Όνομα
     συσκευής», where it shows, «Όνομα» with the name it has (60 at most), «Π.χ. «Υπολογιστής ρεσεψιόν».» / «Π.χ. «Sunmi
     ρεσεψιόν».» under it (or a refused save's words: «Γράψτε ένα όνομα.», «Υπάρχει ήδη συσκευή …»), «Αποθήκευση» (strong)
     over «Άκυρο». Every word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => open, (next) => !next && page.close()}
	title={m.till_device_name_title({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => page.close()}
	testId="till-device-name-dialog"
>
	<p class="text-body-md text-muted-foreground">
		{browser
			? m.till_device_name_lead_browser({}, options)
			: m.till_device_name_lead_device({}, options)}
	</p>
	<div class="mt-4">
		<TextField
			label={m.doctor_my_about_name({}, options)}
			size="lg"
			autocomplete="off"
			maxlength={TILL_DEVICE_NAME_MAX_LENGTH}
			readonly={page.savingName}
			error={page.nameFailure ?? undefined}
			helperText={browser
				? m.till_device_name_example_browser({}, options)
				: m.till_device_name_example_device({}, options)}
			bind:value={() => page.typedName, (next: string) => page.typeName(next)}
			oninput={keepTyped}
			data-testid="till-device-name-field"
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
				data-testid="till-device-name-save"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_photos_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => page.close()}
				data-testid="till-device-name-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
