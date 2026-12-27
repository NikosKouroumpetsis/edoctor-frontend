import type { StaffDoctorListRow } from '$modules/backoffice/lib/doctors';

export type DoctorRowProps = {
	row: StaffDoctorListRow;
	/** The doctor's card, already resolved by the screen. */
	href: string;
	/** The doctor open beside the list (from 950): the row filled, `aria-current`. */
	selected?: boolean;
	/** `card`: a row of «Αρχική», with a smaller circle and a thin line between two of them. */
	look?: 'list' | 'card';
	onOpen?: (event: MouseEvent) => void;
};
