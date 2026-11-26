<script lang="ts">
	import CheckRows, { type CheckRowsOption } from './check-rows.svelte';

	let {
		options,
		values,
		onToggle = () => {}
	}: {
		options: CheckRowsOption[];
		values: string[];
		onToggle?: (value: string) => void;
	} = $props();
</script>

<!-- Tests only: the rows with a line of the caller's under each `followed` one — a link of its own. -->
<CheckRows label="Επιλογές" {options} {values} {onToggle} testId="rows">
	{#snippet after(option)}
		<a
			href={`#${option.value}`}
			data-testid={`after-${option.value}`}
			class="flex min-h-touch w-full items-center">Αλλαγή {option.label}</a
		>
	{/snippet}
</CheckRows>
