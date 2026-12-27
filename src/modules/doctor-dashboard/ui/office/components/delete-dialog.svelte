<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { DoctorOfficeFlow } from '../hooks';

	let {
		locale,
		flow,
		appointmentsHref
	}: {
		locale: SupportedLocale;
		flow: DoctorOfficeFlow;
		/** «Τα ραντεβού του ιατρείου»: screen 67 narrowed to this office, resolved in the page's language; `null` none. */
		appointmentsHref: string | null;
	} = $props();

	const options = $derived({ locale });
	const active = $derived(flow.asked === 'active');
</script>

<!-- 🔴 D-W53-40 · U-233.2 (`64-switch/sw.js` `ofSheet` `del` / `delno`, `87-office/shots/m-del.png`, `m-delno.png`,
     `w-delno-1440.png`): the one small window of the deletion (the shared `ActionDialog`: from below under 744, in the
     middle from it; screen 78's way). «Διαγραφή ιατρείου;» says what goes and, on the main one, which becomes the main
     one — «Διαγραφή» · «Άκυρο»; «Δεν διαγράφεται ακόμη» says how many appointments are not over — «Τα ραντεβού του
     ιατρείου» (screen 67 narrowed to it) · «Εντάξει». The two buttons one under the other, the strong one first, as the
     prototype's sheet. Every word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => flow.asked !== null, (next) => !next && flow.close()}
	title={active
		? m.doctor_office_active_title({}, options)
		: m.doctor_office_delete_title({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => flow.close()}
	testId="doctor-office-delete-dialog"
>
	<p
		data-testid="doctor-office-delete-body"
		data-mode={active ? 'active' : 'delete'}
		class="text-body-md text-muted-foreground"
	>
		{flow.question}
	</p>
	{#if flow.failure}
		<div class="mt-3">
			<InlineNotice variant="danger" message={flow.failure} testId="doctor-office-delete-failure" />
		</div>
	{/if}
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			{#if active}
				{#if appointmentsHref}
					<Button
						tone="contrast"
						bordered={false}
						hover={false}
						label={m.doctor_office_active_appointments({}, options)}
						href={appointmentsHref}
						textClass="text-body-lg"
						class="w-full"
						data-testid="doctor-office-active-appointments"
					/>
				{/if}
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_office_active_ok({}, options)}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => flow.close()}
					data-testid="doctor-office-active-ok"
				/>
			{:else}
				<Button
					tone="contrast"
					bordered={false}
					hover={false}
					label={m.doctor_office_delete_confirm({}, options)}
					loading={flow.deleting}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => void flow.confirm()}
					data-testid="doctor-office-delete-confirm"
				/>
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_photos_cancel({}, options)}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => flow.close()}
					data-testid="doctor-office-delete-cancel"
				/>
			{/if}
		</div>
	{/snippet}
</ActionDialog>
