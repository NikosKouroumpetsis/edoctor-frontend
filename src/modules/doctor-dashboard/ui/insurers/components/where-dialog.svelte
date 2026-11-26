<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { DoctorInsurers } from '../hooks';

	let { locale, choice }: { locale: SupportedLocale; choice: DoctorInsurers } = $props();

	const options = $derived({ locale });
	const title = $derived(m.doctor_insurers_where_title({}, options));
</script>

<!-- 🔴 D-W53-59 (U-234.2; `64-switch/sw.js` `foSheet`, `88-insurers/shots/m-where.png`, `m-whereerr.png`,
     `w-where-1440.png`): «Σε ποια ιατρεία;» as the prototype draws it — the shared `ActionDialog` (from below under 744,
     in the middle from it; the 87's deletion way): «Πού δέχεστε ασθενείς με ΕΟΠΥΥ.», the doctor's offices as rows with
     ticks (U-112: the title, the postal code and the town) and ONE wide dark «Εντάξει». With none ticked «Εντάξει» says
     «Διαλέξτε τουλάχιστον ένα ιατρείο.» and the window stays; leaving it changes nothing. Nothing is sent: the page's
     «Αποθήκευση» sends it. Every word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => choice.whereOpen, (next) => !next && choice.closeWhere()}
	{title}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => choice.closeWhere()}
	testId="doctor-insurer-offices"
>
	<p data-testid="doctor-insurer-offices-lead" class="text-body-md text-muted-foreground">
		{m.doctor_insurers_where_lead({ insurer: choice.whereName }, options)}
	</p>
	<div class="mt-4">
		<CheckRows
			label={title}
			options={choice.whereRows}
			values={choice.wherePicked}
			onToggle={(officeId) => choice.toggleWhere(officeId)}
			testId="doctor-insurer-offices-rows"
		/>
	</div>
	{#if choice.whereRefused}
		<p
			role="alert"
			class="mt-3 text-label-lg font-medium text-danger-text"
			data-testid="doctor-insurer-offices-none"
		>
			{m.doctor_insurers_where_none({}, options)}
		</p>
	{/if}
	{#snippet footer()}
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={m.doctor_insurers_where_ok({}, options)}
			textClass="text-body-lg"
			class="w-full"
			onclick={() => choice.confirmWhere()}
			data-testid="doctor-insurer-offices-ok"
		/>
	{/snippet}
</ActionDialog>
