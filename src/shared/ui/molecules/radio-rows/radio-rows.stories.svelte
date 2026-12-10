<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';

	const { Story } = defineMeta({
		title: 'Molecules/RadioRows',
		component: RadioRows,
		tags: ['autodocs'],
		args: {
			label: 'Λόγος',
			value: null,
			frame: 'always',
			options: [
				{ value: 'unavailable', label: 'Δεν είμαι διαθέσιμος/η' },
				{ value: 'emergency', label: 'Έκτακτο περιστατικό' },
				{ value: 'other', label: 'Άλλος λόγος' }
			],
			onChange: () => {}
		}
	});
</script>

<Story name="Playground" />

<Story name="Chosen" args={{ value: 'emergency' }} />

<Story name="Framed Below 744 Only" args={{ frame: 'phone' }} />

<!-- Never framed: rows inside a card that frames them («Ναι · −72,00 €» / «Όχι» of an invoice's tax). -->
<Story name="Unframed" args={{ frame: 'none', value: 'emergency' }} />

<!-- Every label 15/600 in a row of 64 (`.w-chkrow`): the choices of a rule in words (screen 91). -->
<Story
	name="Strong"
	args={{
		label: 'Ακύρωση ή αλλαγή',
		value: '8',
		strong: true,
		options: [
			{ value: '4', label: 'Έως 4 ώρες πριν' },
			{ value: '8', label: 'Έως 8 ώρες πριν' },
			{ value: '12', label: 'Έως 12 ώρες πριν' }
		]
	}}
/>

<Story
	name="With A Note"
	args={{
		label: 'Τι έγινε τελικά;',
		value: 'COMPLETED',
		options: [
			{ value: 'COMPLETED', label: 'Ολοκληρώθηκε', note: 'όπως είναι τώρα' },
			{ value: 'NO_SHOW', label: 'Δεν ήρθε' }
		]
	}}
/>

<Story
	name="With A Note Under The Label"
	args={{
		label: 'Είδος',
		value: 'ARTICLE',
		notePlace: 'under',
		options: [
			{ value: 'ARTICLE', label: 'Άρθρο', note: 'Εξηγεί ένα θέμα υγείας, με υπότιτλους.' },
			{ value: 'ADVICE', label: 'Συμβουλή υγείας', note: 'Σύντομες, πρακτικές οδηγίες.' }
		]
	}}
/>

<Story
	name="With A Detail"
	args={{
		label: 'Ιατρείο',
		value: 'a',
		options: [
			{ value: 'a', label: 'Κηφισίας 120', detail: 'Λεωφ. Κηφισίας 120, Αθήνα 115 26' },
			{ value: 'b', label: 'Πατησίων 45', detail: 'Πατησίων 45, Αθήνα 104 33' }
		]
	}}
/>

<!-- 🔴 D-W61-2K (screen 99 with an ended licence of the till): the choice shown, no press, not dimmed. -->
<Story
	name="Disabled"
	args={{
		label: 'Ειδικό καθεστώς ΦΠΑ',
		value: 'standard',
		notePlace: 'under',
		disabled: true,
		options: [
			{ value: 'standard', label: 'Κανένα', note: 'Οι συντελεστές όπως είναι: 24 %, 13 %, 6 %.' },
			{ value: 'zero', label: 'Απαλλαγή από ΦΠΑ σε όλα', note: 'Καμία απόδειξη δεν έχει ΦΠΑ.' }
		]
	}}
/>
