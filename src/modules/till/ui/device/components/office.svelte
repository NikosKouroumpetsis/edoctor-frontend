<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { ChoiceDialog } from '$shared/ui/templates/choice-picker';
	import type { TillDevicePage } from '../hooks';

	let { locale, page }: { locale: SupportedLocale; page: TillDevicePage } = $props();

	const options = $derived({ locale });
	const open = $derived(page.sheet === 'office');
</script>

{#snippet refused()}
	{#if page.officeFailure}
		<p
			role="alert"
			data-testid="till-device-office-error"
			class="text-body-md font-medium text-danger-text"
		>
			{page.officeFailure}
		</p>
	{/if}
{/snippet}

<!-- 🔴 D-W63-0A · D-W63-26 (`print.js` `sheet` `office`; `125-device-page/shots/m-office.png`): «Κόβει αποδείξεις στο» — the
     shared `ChoiceDialog` (a sheet below 744, the window from 744): what a move means, the offices with a till one under the
     other (U-112) with the one it is in chosen; never an office where the same device has a station already. A press is the
     move (the window stays while its write is on its way); a refusal in the page's words under the rows — except a card
     payment on it that waits: this window closes and «Δεν αλλάζει ιατρείο ακόμη» opens (`moveblock.svelte`, card w63-w2b).
     Every word a text node (U-65.6). -->
<ChoiceDialog
	bind:open={() => open, (next) => !next && page.close()}
	title={m.till_device_office_title({}, options)}
	lead={m.till_device_office_sheet_lead({}, options)}
	label={m.doctor_hours_office({}, options)}
	value={page.office?.id ?? null}
	options={page.officeChoices}
	closeLabel={m.booking_close({}, options)}
	closeOnPick={false}
	disabled={page.moving}
	onPick={(value) => void page.pickOffice(value)}
	after={refused}
	testId="till-device-office-dialog"
/>
