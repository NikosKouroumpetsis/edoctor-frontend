<script lang="ts" module>
	import type { OfficeParkingKind } from '$shared/lib/office-form';

	/** The words of the cards and their details, already localized by the caller. */
	export type AmenityPickerLabels = {
		/** The group's name for a reader (no heading on the screen says it). */
		group: string;
		parking: string;
		parkingHint: string;
		parkingKinds: string;
		parkingKind: Record<OfficeParkingKind, string>;
		access: string;
		accessHint: string;
		accessMore: string;
		accessToilet: string;
		accessParking: string;
		elevator: string;
		/** The elevator's line: the floor it serves. */
		elevatorHint: string;
		transit: string;
		transitHint: string;
	};
</script>

<script lang="ts">
	import ParkingIcon from '~icons/lucide/square-parking';
	import AccessIcon from '~icons/lucide/accessibility';
	import ElevatorIcon from '~icons/lucide/arrow-up-down';
	import TransitIcon from '~icons/lucide/bus-front';
	import {
		OFFICE_PARKING_KINDS,
		officeAmenitiesAfterChoice,
		officeAmenityChoicesOf,
		toggleOfficeParkingKind,
		type OfficeAmenities,
		type OfficeAmenityChoice
	} from '$shared/lib/office-form';
	import { CheckboxList } from '$shared/ui/molecules/checkbox-list';
	import {
		SelectableCards,
		type SelectableCardsOption
	} from '$shared/ui/molecules/selectable-cards';

	let {
		labels,
		value,
		floor,
		onChange,
		testId,
		parkingTestId,
		accessTestId
	}: {
		labels: AmenityPickerLabels;
		value: OfficeAmenities;
		/** The place's floor: on the ground floor (0) there is no elevator to choose. */
		floor: number;
		/** The amenities after a press, every detail with its parent (Ε6). */
		onChange: (next: OfficeAmenities) => void;
		/** The cards' own (`${testId}-${choice}`). */
		testId: string;
		/** The details under Parking and under the access (`${…}-${id}` each row). */
		parkingTestId: string;
		accessTestId: string;
	} = $props();

	const groupHeading = $props.id();
	const chosen = $derived(officeAmenityChoicesOf(value, floor));

	/** The cards (record §6.8): Parking and step-free access with their details, the elevator only off the ground floor. */
	const cards = $derived.by((): SelectableCardsOption[] => {
		const list: (SelectableCardsOption & { value: OfficeAmenityChoice })[] = [
			{
				value: 'parking',
				title: labels.parking,
				description: labels.parkingHint,
				icon: parkingIcon,
				details: parkingDetails
			},
			{
				value: 'disabilityAccess',
				title: labels.access,
				description: labels.accessHint,
				icon: accessIcon,
				details: accessDetails
			}
		];
		if (floor !== 0) {
			list.push({
				value: 'elevator',
				title: labels.elevator,
				description: labels.elevatorHint,
				icon: elevatorIcon
			});
		}
		list.push({
			value: 'nearPublicTransport',
			title: labels.transit,
			description: labels.transitHint,
			icon: transitIcon
		});
		return list;
	});

	/** The cards chosen: a parent let go takes its details with it (Ε6). */
	function choose(next: string[] | string | undefined) {
		onChange(officeAmenitiesAfterChoice(value, Array.isArray(next) ? next : [], floor));
	}
</script>

{#snippet parkingIcon()}<ParkingIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet accessIcon()}<AccessIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet elevatorIcon()}<ElevatorIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet transitIcon()}<TransitIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}

{#snippet parkingDetails()}
	<CheckboxList
		title={labels.parkingKinds}
		testId={parkingTestId}
		items={OFFICE_PARKING_KINDS.map((kind) => ({
			id: kind,
			label: labels.parkingKind[kind],
			checked: value.parkingKinds.includes(kind),
			onToggle: () =>
				onChange({ ...value, parkingKinds: toggleOfficeParkingKind(value.parkingKinds, kind) })
		}))}
	/>
{/snippet}

{#snippet accessDetails()}
	<CheckboxList
		title={labels.accessMore}
		testId={accessTestId}
		items={[
			{
				id: 'accessibleToilet',
				label: labels.accessToilet,
				checked: value.accessibleToilet,
				onToggle: () => onChange({ ...value, accessibleToilet: !value.accessibleToilet })
			},
			{
				id: 'accessibleParking',
				label: labels.accessParking,
				checked: value.accessibleParking,
				onToggle: () => onChange({ ...value, accessibleParking: !value.accessibleParking })
			}
		]}
	/>
{/snippet}

<!-- 🔴 D-W53-39 (card w53-w2; the sign-up's amenities of wave 3, record §6.8, U-110.2 /
     U-112.1, now shared): the choices as cards one under the other, never tiles; Parking and the access open their
     details under them, 24 in, which go when their card is let go (Ε6); the elevator only off the ground floor. All
     optional. Nothing takes a colour under the pointer (U-100). -->
<div data-slot="amenity-picker">
	<h2 id={groupHeading} class="sr-only">{labels.group}</h2>
	<SelectableCards
		type="multiple"
		labelledBy={groupHeading}
		hover={false}
		value={chosen}
		onChange={choose}
		options={cards}
		{testId}
	/>
</div>
