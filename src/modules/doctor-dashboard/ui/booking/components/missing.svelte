<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import type { DoctorBookingMissing } from '$modules/doctor-dashboard/lib/booking';

	let {
		locale,
		missing,
		phoneHref,
		hoursHref
	}: {
		locale: SupportedLocale;
		/** What is missing, in its order (at least one). */
		missing: readonly DoctorBookingMissing[];
		/** 🔴 D-W53-92: the account's mobile flow, with its way back here; `null` where only the doctor may open it. */
		phoneHref: string | null;
		/** «Ώρες διαθεσιμότητας» (screen 89), with its way back here. */
		hoursHref: string;
	} = $props();

	const options = $derived({ locale });
</script>

<!-- 🔴 D-W53-90 (`sw.js` `bkHub` `.w-bkmiss`, `91-booking/shots/m-missing.png`, `w-missing-1440.png`): under the switch, in the
     warm note of the pages (`.a-note`, the theme's tint): «Για να δέχεστε ραντεβού λείπει:» (λείπουν with two), and for
     each what is missing its line over a thin rule with its way on — «Επαλήθευση κινητού», «Ώρες διαθεσιμότητας»; below
     744 the button under its line, from 744 beside it. -->
<div
	data-testid="doctor-booking-missing"
	class="mt-3 rounded-md border border-warning/40 bg-warning/10 px-3.5 py-3 text-body-sm text-foreground"
>
	<p class="mb-2 font-semibold">
		{missing.length > 1
			? m.doctor_booking_missing_other({}, options)
			: m.doctor_booking_missing_one({}, options)}
	</p>
	{#each missing as item (item)}
		{@const href = item === 'phone' ? phoneHref : hoursHref}
		<div
			data-testid={`doctor-booking-missing-${item}`}
			class="flex flex-col items-start gap-3 border-t border-line py-2 tablet:flex-row tablet:items-center tablet:justify-between"
		>
			<span class="min-w-0 flex-1 text-body-sm text-foreground">
				{item === 'phone'
					? m.doctor_booking_missing_phone({}, options)
					: m.doctor_booking_missing_hours({}, options)}
			</span>
			{#if href}
				<Button
					tone="outline"
					hover={false}
					label={item === 'phone'
						? m.doctor_booking_missing_phone_action({}, options)
						: m.doctor_practice_settings_hours({}, options)}
					{href}
					data-testid={`doctor-booking-missing-${item}-action`}
					class="shrink-0"
				/>
			{/if}
		</div>
	{/each}
</div>
