<script lang="ts">
	import MapPinIcon from '~icons/lucide/map-pin';
	import { m } from '$paraglide/messages.js';
	import { ADDRESS_MAP, formatAddressLine } from '$shared/lib/address-search';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { PinMap } from '$shared/ui/organisms/pin-map';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { DoctorNewOfficeFlow } from '../hooks';

	let {
		locale,
		flow,
		confirmHref,
		onBack
	}: {
		locale: SupportedLocale;
		flow: DoctorNewOfficeFlow;
		/** «‹» below 950 and «Πίσω»: the confirmation. */
		confirmHref: string;
		onBack: () => void;
	} = $props();

	const options = $derived({ locale });
	const draft = $derived(flow.draft);
	// The map opens where the address is (read once, when the step is drawn).
	const start = $derived(
		draft?.latitude != null && draft.longitude != null
			? { latitude: draft.latitude, longitude: draft.longitude }
			: ADDRESS_MAP.athens
	);
</script>

{#snippet pill()}
	<p
		class="flex min-h-control-lg w-full flex-row items-center gap-3 rounded-full bg-card px-5 py-2 text-body-md text-foreground shadow-overlay"
		data-testid="doctor-new-office-pin-address"
	>
		<MapPinIcon aria-hidden="true" class="icon-md shrink-0" />
		<span class="sr-only">{m.doctor_onboarding_pin_address_label({}, options)}:</span>
		<span class="truncate">{draft ? formatAddressLine(draft) : ''}</span>
	</p>
{/snippet}

<!-- 🔴 D-W53-22 · step 3 (`64-switch/sw.js` `ofPinPage`, `86-offices/shots/m-pin.png`, `w-pin-1440.png`): «Νέο ιατρείο · 3
     από 3», «Είναι η πινέζα στο σωστό σημείο;», the registration's map (D-W53-03: the shared `PinMap` — the doctor's own
     address in the capsule, the pin fixed in the middle while the map moves under it, «Σύρετε τον χάρτη…» until the
     first move, «+» / «−»). «Πίσω · Προσθήκη ιατρείου» in the bar; a refusal of the server is said over it. 🔴 D-W3-33:
     the server alone judges whether the point stays Google's. 🔴 D-W53-40 · U-232.3 (`87-office/shots/m-move.png`): an
     office's address saves here («Πίσω · Αποθήκευση»); with appointments booked there from now on «Αλλαγή διεύθυνσης;»
     asks first — they stay at the street they were booked at — «Αλλαγή διεύθυνσης» · «Άκυρο», one under the other, the
     strong one first (the prototype's sheet, the shared `ActionDialog`). -->
{#if draft}
	<StepScreen
		eyebrow={flow.editing
			? m.doctor_office_address_eyebrow({}, options)
			: m.doctor_new_office_step({ step: 3 }, options)}
		title={m.doctor_onboarding_pin_title({}, options)}
		subtitle={m.doctor_onboarding_pin_subtitle({}, options)}
		backHref={confirmHref}
		onBack={() => {}}
		backLabel={m.doctor_my_profile_back({}, options)}
		backIcon="chevron-back"
		placement="menu"
		besideList
		cancelLabel={m.doctor_my_profile_back({}, options)}
		saveLabel={flow.editing
			? m.doctor_photos_save({}, options)
			: m.doctor_new_office_add({}, options)}
		saveLoading={flow.adding}
		onCancel={onBack}
		onSave={() => flow.save()}
		testId="doctor-new-office-pin"
		backTestId="doctor-new-office-back"
		cancelTestId="doctor-new-office-cancel"
		saveTestId="doctor-new-office-add"
	>
		<PinMap
			center={start}
			zoom={ADDRESS_MAP.pinZoom}
			marker
			markerIcon="home"
			live
			label={m.doctor_onboarding_pin_map_label({}, options)}
			attributionLabel={m.doctor_onboarding_pin_attribution_toggle({}, options)}
			{locale}
			zoomControls={{
				zoomInLabel: m.doctor_onboarding_pin_zoom_in({}, options),
				zoomOutLabel: m.doctor_onboarding_pin_zoom_out({}, options)
			}}
			onMoveStart={(move) => flow.moveStart(move)}
			onMoveEnd={(center, move) => flow.moveEnd(center, move)}
			{pill}
			tip={flow.moved ? null : m.doctor_onboarding_pin_tip({}, options)}
			testId="doctor-new-office-map"
		/>
		{#if flow.failure}
			<p
				role="alert"
				class="mt-2.5 text-label-lg font-medium text-danger-text"
				data-testid="doctor-new-office-failure"
			>
				{flow.failure}
			</p>
		{/if}
	</StepScreen>
{/if}

{#if flow.editing}
	<ActionDialog
		bind:open={() => flow.moving, (next) => !next && flow.cancelMove()}
		title={m.doctor_office_move_title({}, options)}
		closeLabel={m.booking_close({}, options)}
		onDismiss={() => flow.cancelMove()}
		testId="doctor-office-move-dialog"
	>
		<p data-testid="doctor-office-move-body" class="text-body-md text-muted-foreground">
			{flow.moveText}
		</p>
		{#snippet footer()}
			<div class="flex w-full flex-col gap-3">
				<Button
					tone="contrast"
					bordered={false}
					hover={false}
					label={m.doctor_office_move_confirm({}, options)}
					loading={flow.adding}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => flow.confirmMove()}
					data-testid="doctor-office-move-confirm"
				/>
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_photos_cancel({}, options)}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => flow.cancelMove()}
					data-testid="doctor-office-move-cancel"
				/>
			</div>
		{/snippet}
	</ActionDialog>
{/if}
