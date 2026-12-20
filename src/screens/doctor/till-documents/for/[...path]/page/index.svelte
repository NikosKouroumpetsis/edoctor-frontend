<script lang="ts">
	import TillPerson from '$modules/till/ui/person';
	import { useDoctorTillPersonScreen } from '../hooks';
	import type { DoctorTillPersonScreenProps } from '../types';

	let { data }: DoctorTillPersonScreenProps = $props();

	const screen = useDoctorTillPersonScreen(() => data);
</script>

<!-- 🔴 Wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» (D-W64-A8): the till's list for ONE person, inside
     the doctor's frame («Ταμείο» the current tab), with what only the screen composes from two modules — the name from the
     card's read (73's or 119's), the addresses and the offices. -->
<TillPerson
	locale={screen.locale}
	person={screen.person}
	name={screen.name}
	documentId={screen.documentId}
	card={screen.card}
	links={screen.links}
	documentLinks={screen.documentLinks}
	offices={screen.places}
/>
