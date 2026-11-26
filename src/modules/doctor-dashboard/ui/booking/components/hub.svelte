<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import {
		doctorBookingOfficeLine,
		doctorBookingRuleTitle,
		doctorBookingRuleValue,
		doctorBookingValueText
	} from '$modules/doctor-dashboard/lib/booking';
	import { DOCTOR_BOOKING_RULES } from '$modules/doctor-dashboard/lib/paths';
	import type { DoctorBooking } from '../hooks';
	import type { DoctorBookingLinks } from '../types';
	import Missing from './missing.svelte';
	import Row from './row.svelte';

	let {
		locale,
		booking,
		links
	}: {
		locale: SupportedLocale;
		booking: DoctorBooking;
		links: DoctorBookingLinks;
	} = $props();

	const options = $derived({ locale });
	const titleId = useId(undefined, 'doctor-booking-title');
	const rules = $derived(booking.rules);
	const phoneLines = $derived(
		[
			booking.maskedPhone,
			booking.phoneVerified === true ? m.doctor_booking_phone_verified({}, options) : null
		].filter((line): line is string => Boolean(line))
	);
</script>

<!-- 🔴 Wave 5.3 · screen 91 «Ρυθμίσεις κρατήσεων» (U-237, D-W53-90; `64-switch/sw.js` `bkHub`, `91-booking/shots/m-hub.png`,
     `m-missing.png`, `m-off.png`, `w-hub-1440.png`, `w-missing-1440.png`): below 950 a page of its own with «‹» to «Ρυθμίσεις
     ιατρείου» and the capsule; from 950 the right column, no «‹» (U-217). The title and its line; «Δέχεστε ραντεβού online»
     for every office at once — on only when the doctor turned it on and nothing is missing, else off and held, with «Για
     να δέχεστε ραντεβού λείπει:» and a way on for each; the four rules as rows, each with its value and the offices that
     differ («Ερμού 101: άμεσα»); «Κινητό» as the server hides it (U-169); the platform's constants at the end. -->
<section
	aria-labelledby={titleId}
	data-testid="doctor-booking"
	class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
>
	<div class="mx-auto w-full max-w-form split:max-w-none">
		<IconButton
			icon="chevron-back"
			appearance="tint"
			surface="soft"
			size="sm"
			iconSize="md"
			aria-label={m.doctor_my_profile_back({}, options)}
			href={links.settings}
			data-testid="doctor-booking-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{m.doctor_practice_settings_booking({}, options)}
		</h2>
		<p data-testid="doctor-booking-lead" class="text-body-md text-muted-foreground">
			{m.doctor_booking_lead({}, options)}
		</p>

		<SwitchCard
			title={m.doctor_booking_online({}, options)}
			line={booking.online
				? m.doctor_booking_online_on({}, options)
				: m.doctor_booking_online_off({}, options)}
			checked={booking.online}
			disabled={booking.saving || booking.missing.length > 0}
			onChange={() => booking.switchOnline()}
			testId="doctor-booking-online"
		/>
		{#if booking.missing.length > 0}
			<Missing {locale} missing={booking.missing} phoneHref={links.phone} hoursHref={links.hours} />
		{/if}
		{#if booking.failure}
			<p
				role="alert"
				data-testid="doctor-booking-failure"
				class="mt-3 text-label-lg font-medium text-danger-text"
			>
				{booking.failure}
			</p>
		{/if}

		{#if rules}
			<ul data-testid="doctor-booking-rules" class="mt-4 flex flex-col">
				{#each DOCTOR_BOOKING_RULES as rule (rule)}
					{@const offices = doctorBookingOfficeLine(rule, booking.offices, locale)}
					<Row
						glyph={rule}
						label={doctorBookingRuleTitle(rule, locale)}
						lines={[
							doctorBookingValueText(rule, doctorBookingRuleValue(rules, rule), locale),
							...(offices ? [offices] : [])
						]}
						href={links.rule(rule)}
						testId={`doctor-booking-rule-${rule}`}
					/>
				{/each}
				<Row
					glyph="phone"
					label={m.doctor_booking_phone({}, options)}
					lines={phoneLines}
					missing={booking.phoneVerified === false
						? m.doctor_booking_phone_unverified({}, options)
						: null}
					href={links.phone}
					testId="doctor-booking-phone"
				/>
			</ul>
		{/if}
		<p
			data-testid="doctor-booking-foot"
			class="mt-5 border-t border-line pt-4 text-body-sm text-muted-foreground"
		>
			{m.doctor_booking_foot({}, options)}
		</p>
	</div>
</section>
