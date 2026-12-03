<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { ChoiceDialog } from '$shared/ui/templates/choice-picker';
	import type { TillHomeOffice, TillHomeOfficeChoice } from '$modules/till/lib/home';

	let {
		office,
		choices,
		locale,
		onPick
	}: {
		office: TillHomeOffice;
		choices: readonly TillHomeOfficeChoice[];
		locale: SupportedLocale;
		/** Another office chosen: the screen keeps it in this device's memory alone (D-W61-B5). */
		onPick: (officeId: string) => void;
	} = $props();

	const options = $derived({ locale });
	let open = $state(false);
</script>

<!-- 🔴 U-251.3 (3) · D-W61-B5 (`till.js` `.k-of`, `.k-ofm`, `96-home/shots/m-office.png`, `w-office-1440.png`): with more than one
     office, the office beside the day — its street in a chip with «⌄» (the 48 target around the 32 chip) — that opens the
     choice over the page (screen 89's `ActionDialog` + `RadioRows`: a sheet below 744, the window from 744). A choice is
     this device's alone: nothing goes to the server. No colour under the pointer (U-100); every word a text node. -->
<button
	type="button"
	aria-haspopup="dialog"
	aria-label={`${m.doctor_hours_office({}, options)}: ${office.title}`}
	onclick={() => (open = true)}
	data-testid="till-home-office"
	class="inline-flex min-h-touch min-w-touch items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
>
	<span
		class="inline-flex h-control-xs items-center gap-1 rounded-full bg-chip px-3 text-body-sm font-semibold text-foreground"
	>
		{office.title}
		<Ionicon name="chevron-down" class="icon-sm shrink-0" />
	</span>
</button>

<ChoiceDialog
	bind:open
	title={m.doctor_hours_office({}, options)}
	value={office.id}
	options={choices}
	closeLabel={m.booking_close({}, options)}
	{onPick}
	testId="till-home-office-dialog"
/>
