<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { NumericKeypad } from '$shared/ui/molecules/numeric-keypad';

	const { Story } = defineMeta({
		title: 'Molecules/NumericKeypad',
		component: NumericKeypad,
		tags: ['autodocs'],
		args: {
			value: '80',
			separator: ',',
			maxDigits: 7,
			maxDecimals: 2,
			deleteLabel: 'Διαγραφή',
			'aria-label': 'Πληκτρολόγιο',
			onChange: () => {}
		},
		argTypes: {
			separator: { control: 'inline-radio', options: [',', '.'] },
			maxDigits: { control: 'number' },
			maxDecimals: { control: 'number' }
		}
	});
</script>

<script lang="ts">
	let typed = $state('80');
	let english = $state('');
</script>

<Story name="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-narrow">
			<p class="mb-4 text-center text-display-xl text-foreground tabular-nums">{typed || '0'}</p>
			<NumericKeypad {...args} value={typed} onChange={(value) => (typed = value)} />
		</div>
	{/snippet}
</Story>

<Story
	name="Dot As The Sign"
	args={{ separator: '.', deleteLabel: 'Delete', 'aria-label': 'Keypad' }}
>
	{#snippet template(args)}
		<div class="w-full max-w-narrow">
			<p class="mb-4 text-center text-display-xl text-foreground tabular-nums">{english || '0'}</p>
			<NumericKeypad {...args} value={english} onChange={(value) => (english = value)} />
		</div>
	{/snippet}
</Story>
