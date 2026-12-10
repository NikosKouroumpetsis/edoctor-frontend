<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { CodeChip } from '$shared/ui/primitives/code-chip';

	// The application's meta (`atoms/code-chip`).
	const { Story } = defineMeta({
		title: 'Primitives/CodeChip',
		component: CodeChip,
		tags: ['autodocs'],
		args: { code: 'ΑΠΥ-Α' }
	});
</script>

<Story name="Playground">
	{#snippet template(args)}
		<CodeChip {...args} />
	{/snippet}
</Story>

<Story name="Muted" args={{ muted: true }}>
	{#snippet template(args)}
		<CodeChip {...args} />
	{/snippet}
</Story>

<!-- Codes of different lengths in a column: each at least a badge wide, its figures of one width. -->
<Story name="Column">
	{#snippet template()}
		<div class="flex flex-col items-start gap-3">
			<CodeChip code="ΑΠΥ-Α" />
			<CodeChip code="ΤΠΥ-Β" />
			<CodeChip code="ΑΠΥ-2025" />
			<CodeChip code="ΠΣΛ-Α" muted />
		</div>
	{/snippet}
</Story>
