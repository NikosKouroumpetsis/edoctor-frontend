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
		note,
		extras = false,
		onDone = () => {},
		bare = false,
		open = $bindable(false)
	}: {
		value?: string | null;
		onPick?: (value: string) => void;
		/** The window alone (`ChoiceDialog`), open, with its line. */
		dialog?: boolean;
		closeOnPick?: boolean;
		disabled?: boolean;
		/** The box's window with a line under its choices. */
		note?: string;
		/** The window alone with a box under its rows and its own buttons (`after`, `footer`). */
		extras?: boolean;
		onDone?: () => void;
		/** The box without a glyph: a labelled field (no tile). */
		bare?: boolean;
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

{#snippet box()}
	<p data-testid="choice-dialog-box">Να ανοίγει πάντα με αυτό το είδος</p>
{/snippet}

{#snippet buttons()}
	<button type="button" class="min-h-touch min-w-touch" onclick={() => onDone()}>Επιλογή</button>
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
		after={extras ? box : undefined}
		footer={extras ? buttons : undefined}
		testId="choice-dialog"
	/>
{:else}
	<ChoicePicker
		bind:open
		label="Ιατρείο"
		{value}
		{options}
		closeLabel="Κλείσιμο"
		icon={bare ? undefined : clinic}
		{note}
		{onPick}
		testId="choice-box"
		dialogTestId="choice-window"
		class="mt-4"
	/>
{/if}
