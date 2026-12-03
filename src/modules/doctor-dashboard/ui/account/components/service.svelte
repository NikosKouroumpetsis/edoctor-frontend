<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import { Button } from '$shared/ui/primitives/button';
	import {
		doctorServiceAskedText,
		type DoctorServiceRow
	} from '$modules/doctor-dashboard/lib/account';

	let {
		locale,
		service,
		asking = false,
		onWant
	}: {
		locale: SupportedLocale;
		service: DoctorServiceRow;
		/** «Θέλω να ενεργοποιηθεί» is on its way: it takes no second press. */
		asking?: boolean;
		onWant: () => void;
	} = $props();

	const options = $derived({ locale });
</script>

<!-- 🔴 D-W53-108.4 (`64-switch/sw.js:920`, `sw.css:965-968`, `:986-989` `.w-ac .w-ntsw`, `94-account/shots/m-hub.png`,
     `m-expired.png`, `m-till.png`, `w-hub-1440.png`): one of «Υπηρεσίες eDoctor» — its name 15 / 600 over its line 13, a line
     under it; at the end «Ενεργό» (the green pill), «Σε παύση» (the neutral one), or «Θέλω να ενεργοποιηθεί» (outline) —
     under the words below 744 (`m-hub.png`), beside them from 744 — or, the wish written, the team's words as a small line. -->
<div
	data-testid={`doctor-account-service-${service.id}`}
	data-state={service.state}
	class={[
		'flex min-h-control-xl gap-x-4 gap-y-3 border-b border-line py-2.5',
		service.state === 'want'
			? 'flex-col items-start tablet:flex-row tablet:items-center tablet:justify-between'
			: 'flex-row flex-wrap items-center justify-between'
	]}
>
	<span class="grid min-w-0 flex-1 gap-0.5">
		<span class="text-body-md font-semibold text-foreground">{service.title}</span>
		<span class="text-label-lg text-muted-foreground">{service.line}</span>
	</span>
	{#if service.state === 'on'}
		<StatusPill
			pill={{ tone: 'success', label: m.doctor_account_service_on({}, options) }}
			class="self-auto"
		/>
	{:else if service.state === 'off'}
		<StatusPill
			pill={{ tone: 'muted', label: m.doctor_account_service_off({}, options) }}
			class="self-auto"
		/>
	{:else if service.state === 'want'}
		<Button
			tone="outline"
			hover={false}
			label={m.doctor_account_service_want({}, options)}
			loading={asking}
			onclick={onWant}
			data-testid={`doctor-account-service-${service.id}-want`}
			class="shrink-0"
		/>
	{:else}
		<span
			data-testid={`doctor-account-service-${service.id}-asked`}
			class="basis-full text-label-lg text-muted-foreground"
		>
			{doctorServiceAskedText(service.id, locale)}
		</span>
	{/if}
</div>
