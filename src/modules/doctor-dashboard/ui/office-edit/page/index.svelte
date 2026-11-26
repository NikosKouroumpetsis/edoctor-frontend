<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import {
		officeAmenityWords,
		officeDetailsWords,
		officePaymentWords
	} from '$shared/lib/office-form';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { AmenityPicker } from '$shared/ui/organisms/amenity-picker';
	import { PaymentPicker } from '$shared/ui/organisms/payment-picker';
	import { PlaceDetails } from '$shared/ui/organisms/place-details';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { useDoctorOfficeEdit } from '../hooks';
	import type { DoctorOfficeEditProps } from '../types';

	let {
		locale,
		officeId,
		page,
		officeHref,
		phone,
		onClose,
		onGone,
		onWrite
	}: DoctorOfficeEditProps = $props();

	const options = $derived({ locale });
	const edit = useDoctorOfficeEdit({
		officeId: () => officeId,
		page: () => page,
		locale: () => locale,
		phone: () => phone,
		onSaved: () => onClose(),
		onGone: () => onGone(),
		onWrite: () => onWrite?.()
	});

	// 🔴 U-140 (`87-office.html` «Νέα κείμενα», `sw.js` `ooReach` / `ooAmen` / `ooPay`): each page's title and line.
	const head = $derived.by(() => {
		switch (page) {
			case 'reach':
				return {
					title: m.doctor_office_row_reach({}, options),
					lead: m.doctor_office_reach_lead({}, options)
				};
			case 'amenities':
				return {
					title: m.doctor_office_row_amenities({}, options),
					lead: m.doctor_office_amenities_lead({}, options)
				};
			case 'payments':
				return {
					title: m.doctor_office_row_payments({}, options),
					lead: m.doctor_office_payments_lead({}, options)
				};
		}
	});
	// «‹» is a link to the office: a plain press follows it; «Άκυρο» goes there too, the page's memory left with it.
	const leave = () => {};
</script>

<!-- 🔴 Wave 5.3 · screen 87, «Πώς θα σας βρουν» · «Παροχές» · «Πληρωμές» (U-233.1, D-W53-39 / 40; `64-switch/sw.js`
     `ooReach`, `ooAmen`, `ooPay`, `87-office/shots/m-reach.png`, `m-amen.png`, `m-pay-end.png`, `w-reach-1440.png`): each a
     page of its own (U-102) — below 950 over the tabs with «‹», from 950 in the middle of the right column, no «‹» (U-217)
     — the office's street over the title, the page's line, the registration's own pieces from `$shared` (D-W53-39: the
     phone, the floor and the directions; the amenities' cards; the five ways), and «Άκυρο · Αποθήκευση». A refusal is
     said under the pieces and every word stays. -->
{#if edit.ready}
	<StepScreen
		eyebrow={edit.street}
		title={head.title}
		subtitle={head.lead}
		backHref={officeHref}
		onBack={leave}
		backLabel={m.doctor_my_profile_back({}, options)}
		backIcon="chevron-back"
		placement="menu"
		besideList
		cancelLabel={m.doctor_photos_cancel({}, options)}
		saveLabel={m.doctor_photos_save({}, options)}
		saveLoading={edit.saving}
		onCancel={() => onClose()}
		onSave={() => void edit.save()}
		testId={`doctor-office-${page}`}
		backTestId="doctor-office-edit-back"
		cancelTestId="doctor-office-edit-cancel"
		saveTestId="doctor-office-edit-save"
	>
		{#if page === 'reach'}
			<PlaceDetails
				labels={officeDetailsWords(locale)}
				phone={edit.reach.phone}
				phoneError={edit.phoneError}
				phoneHelp={m.doctor_office_reach_help({}, options)}
				floor={edit.reach.floor}
				directions={edit.reach.directions}
				onPhone={(next) => edit.setPhone(next)}
				onPhoneBlur={() => edit.leavePhone()}
				onFloor={(next) => edit.setFloor(next)}
				onDirections={(next) => edit.setDirections(next)}
				phoneTestId="doctor-office-phone"
				directionsTestId="doctor-office-getting-there"
			/>
		{:else if page === 'amenities'}
			<AmenityPicker
				labels={officeAmenityWords(locale, edit.floor)}
				value={edit.amenities}
				floor={edit.floor}
				onChange={(next) => edit.setAmenities(next)}
				testId="doctor-office-amenity"
				parkingTestId="doctor-office-parking-kind"
				accessTestId="doctor-office-access-detail"
			/>
		{:else}
			<PaymentPicker
				labels={officePaymentWords(locale)}
				value={edit.payments}
				onChange={(next) => edit.setPayments(next)}
				testId="doctor-office-payment"
			/>
			{#if edit.paymentsError}
				<p
					role="alert"
					class="mt-2.5 text-label-lg font-medium text-danger-text"
					data-testid="doctor-office-payments-error"
				>
					{edit.paymentsError}
				</p>
			{/if}
		{/if}
		{#if edit.failure}
			<p
				role="alert"
				class="mt-2.5 text-label-lg font-medium text-danger-text"
				data-testid="doctor-office-edit-failure"
			>
				{edit.failure}
			</p>
		{/if}
	</StepScreen>
{:else if edit.failed}
	<div class="px-gutter-sm pt-3">
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => edit.retry()}
			testId="doctor-office-edit-error"
			actionTestId="doctor-office-edit-retry"
		/>
	</div>
{:else}
	<div
		data-testid="doctor-office-edit-loading"
		aria-busy="true"
		class="grid gap-3 px-gutter-sm pt-3 split:px-0"
	>
		<Skeleton class="h-control-md w-1/2 rounded-md" />
		<Skeleton class="h-row-lg w-full rounded-md" />
		<Skeleton class="h-row-lg w-full rounded-md" />
	</div>
{/if}
