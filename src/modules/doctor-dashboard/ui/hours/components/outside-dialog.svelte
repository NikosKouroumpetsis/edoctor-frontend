<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { doctorOutsideLead, doctorOutsideTitle } from '$modules/doctor-dashboard/lib/hours';
	import type { DoctorHours } from '../hooks';

	let {
		locale,
		hours,
		appointmentHref
	}: {
		locale: SupportedLocale;
		hours: DoctorHours;
		/** Screen 68 of one appointment (its «Αλλαγή ώρας», its «Ακύρωση»); `null` where it cannot be opened. */
		appointmentHref: ((appointmentId: string) => string) | null;
	} = $props();

	const options = $derived({ locale });
	const count = $derived(hours.outside?.rows.length ?? 0);
	const title = $derived(
		hours.outside ? doctorOutsideTitle(hours.outside.kind, count, locale) : ''
	);
</script>

<!-- 🔴 U-235.2 · D-W53-62 / 67 (`sw.js` `hrSheet`, `89-hours/shots/m-clash.png`, `m-vacclash.png`, `w-clash-1440.png`):
     before a week, a day or a vacation is saved, the booked appointments it leaves out — the shared `ActionDialog` (a
     sheet from below under 744, the window in the middle from it, as 87's and 88's): «2 ραντεβού είναι έξω από τις νέες
     ώρες» / «1 ραντεβού πέφτει στις διακοπές», «Μένουν κλεισμένα. …», each appointment a row to screen 68 (the day and
     the hour on Athens' clock, the name the doctor's list shows), then ONE wide dark «Αποθήκευση» and «Πίσω». The save
     never refuses them. Every word a text node (U-65.6); no colour under the pointer (U-100). -->
<ActionDialog
	bind:open={() => hours.outside !== null, (next) => !next && hours.closeOutside()}
	{title}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => hours.closeOutside()}
	testId="doctor-hours-outside"
>
	<p data-testid="doctor-hours-outside-lead" class="text-body-md text-muted-foreground">
		{doctorOutsideLead(count, locale)}
	</p>
	<ul data-testid="doctor-hours-outside-rows" class="mt-2 flex flex-col">
		{#each hours.outside?.rows ?? [] as row (row.id)}
			<li>
				<!-- Screen 68's address, already resolved in the page's language (a module knows no route). -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<svelte:element
					this={appointmentHref ? 'a' : 'div'}
					href={appointmentHref?.(row.id)}
					data-testid={`doctor-hours-outside-${row.id}`}
					class="flex min-h-row w-full flex-row items-center gap-3 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
				>
					<span class="flex min-w-0 flex-1 flex-col">
						<span class="text-body-lg text-foreground">{row.when}</span>
						{#if row.who}
							<span class="text-body-sm text-muted-foreground">{row.who}</span>
						{/if}
					</span>
					{#if appointmentHref}
						<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
					{/if}
				</svelte:element>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</li>
		{/each}
	</ul>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-2">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.doctor_photos_save({}, options)}
				loading={hours.saving}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => hours.confirmOutside()}
				data-testid="doctor-hours-outside-save"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_hours_outside_back({}, options)}
				textClass="text-body-lg"
				class="w-full"
				disabled={hours.saving}
				onclick={() => hours.closeOutside()}
				data-testid="doctor-hours-outside-back"
			/>
		</div>
	{/snippet}
</ActionDialog>
