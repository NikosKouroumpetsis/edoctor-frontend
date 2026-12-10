<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { RunningLine } from '$shared/ui/primitives/running-line';

	const states = ['running', 'done', 'still'] as const;

	// The line of a wait: screen 64's switch (short, round) and screen 113's card (edge to edge).
	const { Story } = defineMeta({
		title: 'Primitives/RunningLine',
		component: RunningLine,
		tags: ['autodocs'],
		args: { state: 'running', class: 'w-full' },
		argTypes: { state: { control: 'radio', options: states } }
	});
</script>

<Story name="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-narrow"><RunningLine {...args} /></div>
	{/snippet}
</Story>

<Story name="States">
	{#snippet template()}
		<div class="flex w-full max-w-narrow flex-col gap-4">
			{#each states as state (state)}
				<RunningLine {state} class="w-full" />
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="The Switch Of Modes">
	{#snippet template()}
		<RunningLine class="w-cta-w rounded-full" />
	{/snippet}
</Story>
