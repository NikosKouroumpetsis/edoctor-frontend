<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { CheckRows } from '$shared/ui/molecules/check-rows';

	const options = [
		{ value: 'visit', label: 'Επίσκεψη', detail: '30 λεπτά · 60 €' },
		{ value: 'recheck', label: 'Επανέλεγχος', detail: '20 λεπτά · 45 €' },
		{ value: 'ecg', label: 'Ηλεκτροκαρδιογράφημα', detail: '20 λεπτά · 30 €' },
		{ value: 'echo', label: 'Υπέρηχος καρδιάς', detail: '30 λεπτά · 80 €' }
	];

	const { Story } = defineMeta({
		title: 'Molecules/CheckRows',
		component: CheckRows,
		tags: ['autodocs'],
		args: { label: 'Υπηρεσίες', options, values: ['recheck'], onToggle: () => {} }
	});
</script>

<script lang="ts">
	let chosen = $state<string[]>(['recheck', 'ecg']);
	const toggle = (value: string) =>
		(chosen = chosen.includes(value)
			? chosen.filter((entry) => entry !== value)
			: [...chosen, value]);
	let figures = $state<string[]>(['visit', 'echo']);
	const toggleFigures = (value: string) =>
		(figures = figures.includes(value)
			? figures.filter((entry) => entry !== value)
			: [...figures, value]);
	let limited = $state<string[]>(['recheck', 'ecg']);
	const toggleLimited = (value: string) =>
		(limited = limited.includes(value)
			? limited.filter((entry) => entry !== value)
			: [...limited, value]);
</script>

<Story name="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-form">
			<CheckRows {...args} values={chosen} onToggle={toggle} />
		</div>
	{/snippet}
</Story>

<!-- A limit the caller keeps (two here): at it the rows that are not chosen are held back, and come back once one is
     taken out. -->
<Story name="At A Limit">
	{#snippet template(args)}
		<div class="w-full max-w-form">
			<CheckRows
				{...args}
				options={options.map((option) => ({
					...option,
					disabled: limited.length >= 2 && !limited.includes(option.value)
				}))}
				values={limited}
				onToggle={toggleLimited}
			/>
		</div>
	{/snippet}
</Story>

<!-- A chosen row followed by a line of the caller's, inside the frame — a link of its own under it (where the choice
     holds, with «Αλλαγή»). -->
<Story name="Followed">
	{#snippet template(args)}
		<div class="w-full max-w-form">
			<CheckRows
				{...args}
				options={options.map((option) => ({ ...option, followed: chosen.includes(option.value) }))}
				values={chosen}
				onToggle={toggle}
			>
				{#snippet after(option)}
					<a
						href={`#${option.value}`}
						class="flex min-h-touch w-full items-center gap-2 text-body-sm text-foreground"
					>
						<span class="flex-1">Σε όλα τα σημεία</span>
						<span class="font-semibold underline">Αλλαγή</span>
					</a>
				{/snippet}
			</CheckRows>
		</div>
	{/snippet}
</Story>

<!-- 🔴 D-W61-94: a figure at each row's end before its box (an amount, or muted words in its place), every row chosen at
     first and a row left out muted. -->
<Story name="With Figures">
	{#snippet template(args)}
		<div class="w-full max-w-form">
			<CheckRows
				{...args}
				options={[
					{ value: 'visit', label: 'Επίσκεψη', detail: 'Όπως πριν', trailing: '60,00 €' },
					{ value: 'recheck', label: 'Επανέλεγχος', detail: 'Όπως πριν', trailing: '45,00 €' },
					{
						value: 'echo',
						label: 'Υπέρηχος καρδιάς',
						detail: 'Όπως πριν',
						trailing: 'Τιμή αργότερα',
						trailingMuted: true
					}
				]}
				values={figures}
				onToggle={toggleFigures}
				mutedUnchecked
			/>
		</div>
	{/snippet}
</Story>

<!-- Rows without a muted line. -->
<Story
	name="Words Only"
	args={{ options: options.map(({ value, label }) => ({ value, label })), values: ['visit'] }}
/>
