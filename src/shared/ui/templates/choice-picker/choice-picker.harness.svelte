<script lang="ts">
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import ChoiceDialog from './choice-dialog.svelte';
	import ChoicePicker from './choice-picker.svelte';

	let {
		value = 'a',
		onPick = () => {},
		dialog = false,
		closeOnPick = true,
		disabled = false,
		open = $bindable(false)
	}: {
		value?: string | null;
		onPick?: (value: string) => void;
		/** The window alone (`ChoiceDialog`), open, with its line. */
		dialog?: boolean;
		closeOnPick?: boolean;
		disabled?: boolean;
		open?: boolean;
	} = $props();

	const options = [
		{ value: 'a', label: 'Λεωφ. Κηφισίας 120', detail: '115 26 Αθήνα · έδρα' },
		{ value: 'b', label: 'Πατησίων 45', detail: '106 81 Αθήνα' },
		{ value: 'c', label: 'Ηρώων Πολυτεχνείου 8' }
	];
</script>

{#snippet clinic()}
	<HouseCross class="icon-md" />
{/snippet}

<!-- Tests only: the box with its window, or the window alone with its line, over made-up choices. -->
{#if dialog}
	<ChoiceDialog
		bind:open
		title="Με ποια σειρά ανοίγει η «Νέα απόδειξη»;"
		wrapTitle
		lead="Ισχύει για αυτό το ιατρείο."
		{value}
		{options}
		closeLabel="Κλείσιμο"
		{closeOnPick}
		{disabled}
		{onPick}
		testId="choice-dialog"
	/>
{:else}
	<ChoicePicker
		bind:open
		label="Ιατρείο"
		{value}
		{options}
		closeLabel="Κλείσιμο"
		icon={clinic}
		{onPick}
		testId="choice-box"
		dialogTestId="choice-window"
		class="mt-4"
	/>
{/if}
