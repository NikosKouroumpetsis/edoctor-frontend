<script lang="ts">
	import TextareaField from './textarea-field.svelte';

	let { maxLength = 10, onInput }: { maxLength?: number; onInput?: (value: string) => void } =
		$props();

	let value = $state('');
</script>

<TextareaField
	label="Οδηγίες"
	placeholder="π.χ."
	{value}
	counter={`${value.length}/${maxLength}`}
	{maxLength}
	onInput={(next) => {
		value = next;
		onInput?.(next);
	}}
	testId="directions"
/>
