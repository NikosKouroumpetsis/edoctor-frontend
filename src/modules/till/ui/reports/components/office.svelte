<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { ChoicePicker } from '$shared/ui/templates/choice-picker';
	import type { TillHomeOffice } from '$modules/till/lib/home';

	let {
		offices,
		chosen,
		locale,
		onPick,
		testId = 'till-reports-office',
		class: className = 'mt-3'
	}: {
		/** The doctor's offices with a till (more than one: with one there is no choice). */
		offices: readonly TillHomeOffice[];
		/** The office the report keeps, `null` every office. */
		chosen: string | null;
		locale: SupportedLocale;
		onPick: (officeId: string | null) => void;
		/** 🔴 D-W64-96: the same field on 138 (`till-export-office`), its window `${testId}-dialog`. */
		testId?: string;
		class?: string;
	} = $props();

	const options = $derived({ locale });
	// «Όλα τα ιατρεία» in the choice: a word no office id (a uuid) can be.
	const ALL = 'all';
	const choices = $derived([
		{ value: ALL, label: m.till_documents_office_all({}, options) },
		...offices.map((office) => ({ value: office.id, label: office.title, detail: office.town }))
	]);
</script>

<!-- 🔴 D-W64-88 · rewritten by w64-w8b Ε5 (`docs.js` `repPage` `.z-rof`, `137-reports/shots/m-office-o2.png`; before: a chip
     «Όλα τα ιατρεία ⌄»): with more than one office, «Ιατρείο» under the periods — the web's labelled field of a choice
     (screen 89's `ChoicePicker`, here without its glyph: the prototype's `.r-fld`), the word over the office (or «Όλα τα
     ιατρεία»), the whole width; it opens the same window — «Ιατρείο», one choice a row, «Όλα τα ιατρεία» first, each office
     by its street with its postcode and town. No colour under the pointer (U-100). -->
<ChoicePicker
	label={m.doctor_hours_office({}, options)}
	value={chosen ?? ALL}
	options={choices}
	closeLabel={m.booking_close({}, options)}
	onPick={(value) => onPick(value === ALL ? null : value)}
	{testId}
	dialogTestId={`${testId}-dialog`}
	class={className}
/>
