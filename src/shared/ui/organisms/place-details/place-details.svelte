<script lang="ts" module>
	/** The words of the three fields, already localized by the caller (each floor and the count by a rule of its own). */
	export type PlaceDetailsLabels = {
		phone: string;
		floor: string;
		floorDown: string;
		floorUp: string;
		/** A floor in words («Υπόγειο», «Ισόγειο», «3ος»). */
		floorValue: (floor: number) => string;
		directions: string;
		directionsPlaceholder: string;
		/** «49/1000». */
		directionsCount: (count: number) => string;
	};
</script>

<script lang="ts">
	import {
		OFFICE_FLOOR,
		OFFICE_GETTING_THERE_MAX_LENGTH,
		OFFICE_PHONE_MAX_LENGTH
	} from '$shared/lib/office-form';
	import { Stepper } from '$shared/ui/molecules/stepper';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { TextareaField } from '$shared/ui/molecules/textarea-field';

	let {
		labels,
		phone,
		phoneError,
		phoneHelp,
		floor,
		directions,
		onPhone,
		onPhoneBlur,
		onFloor,
		onDirections,
		phoneTestId,
		directionsTestId
	}: {
		labels: PlaceDetailsLabels;
		phone: string;
		/** Said under the phone (red), already localized; none while it is fine. */
		phoneError?: string;
		/** A muted line under the phone, already localized. */
		phoneHelp?: string;
		floor: number;
		directions: string;
		onPhone: (phone: string) => void;
		onPhoneBlur?: () => void;
		/** A new floor, a whole number from −1 to 20. */
		onFloor: (floor: number) => void;
		onDirections: (directions: string) => void;
		phoneTestId?: string;
		directionsTestId?: string;
	} = $props();

	/** The stepper's text as a floor: a whole number in the bound, anything else changes nothing. */
	function setFloor(typed: string) {
		const next = Number(typed);
		if (Number.isInteger(next) && next >= OFFICE_FLOOR.min && next <= OFFICE_FLOOR.max) {
			onFloor(next);
		}
	}
</script>

<!-- 🔴 D-W53-39 (card w53-w2; the sign-up's «Πώς θα σας βρουν» of wave 3, record §6.8, U-110.3, now shared):
     the phone (the caller says it wrong), the floor as Airbnb's counter — one 64 box, its name inside, «−» and «+» in
     36 circles (W8-Δ4) — the ground floor first (D-W3-26), −1 to 20; and the optional directions with their count.
     🔴 U-65.6: the phone stops at 16, the directions at 1000; both show back as text. No colour under the pointer
     (U-100). -->
<div data-slot="place-details" class="flex flex-col gap-5">
	<TextField
		label={labels.phone}
		value={phone}
		type="tel"
		size="lg"
		inputmode="tel"
		autocomplete="tel"
		maxlength={OFFICE_PHONE_MAX_LENGTH}
		error={phoneError}
		helperText={phoneHelp}
		onChangeText={onPhone}
		onblur={() => onPhoneBlur?.()}
		data-testid={phoneTestId}
	/>
	<Stepper
		label={labels.floor}
		bind:value={() => String(floor), setFloor}
		min={OFFICE_FLOOR.min}
		max={OFFICE_FLOOR.max}
		decreaseLabel={labels.floorDown}
		increaseLabel={labels.floorUp}
		emptyValueLabel={labels.floorValue(OFFICE_FLOOR.start)}
		valueLabel={labels.floorValue}
		hover={false}
		variant="counter"
	/>
	<TextareaField
		label={labels.directions}
		placeholder={labels.directionsPlaceholder}
		value={directions}
		counter={labels.directionsCount(directions.length)}
		maxLength={OFFICE_GETTING_THERE_MAX_LENGTH}
		onInput={onDirections}
		testId={directionsTestId}
	/>
</div>
