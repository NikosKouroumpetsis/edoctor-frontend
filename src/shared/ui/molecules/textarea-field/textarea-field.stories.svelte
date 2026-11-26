<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { TextareaField } from '$shared/ui/molecules/textarea-field';

	// D-W53-39: an optional text under its name, its count under it, cut at its bound.
	const { Story } = defineMeta({
		title: 'Molecules/TextareaField',
		component: TextareaField,
		tags: ['autodocs']
	});
</script>

<script lang="ts">
	let empty = $state('');
	let written = $state('Είσοδος από την πίσω πλευρά του κτιρίου. Κουδούνι στο 3.');
</script>

<Story name="Empty">
	{#snippet template()}
		<div class="w-full max-w-form">
			<TextareaField
				label="Οδηγίες (προαιρετικό)"
				placeholder="π.χ. Είσοδος από την πίσω πλευρά."
				value={empty}
				counter={`${empty.length}/1000`}
				maxLength={1000}
				onInput={(next) => (empty = next)}
				testId="empty"
			/>
		</div>
	{/snippet}
</Story>

<Story name="Written">
	{#snippet template()}
		<div class="w-full max-w-form">
			<TextareaField
				label="Οδηγίες (προαιρετικό)"
				placeholder="π.χ. Είσοδος από την πίσω πλευρά."
				value={written}
				counter={`${written.length}/1000`}
				maxLength={1000}
				onInput={(next) => (written = next)}
				testId="written"
			/>
		</div>
	{/snippet}
</Story>
