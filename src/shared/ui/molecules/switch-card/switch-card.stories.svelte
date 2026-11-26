<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';

	const { Story } = defineMeta({
		title: 'Molecules/SwitchCard',
		component: SwitchCard,
		tags: ['autodocs'],
		args: {
			title: 'Δέχεστε ραντεβού online',
			line: 'Οι ασθενείς βλέπουν τις ελεύθερες ώρες σας και κλείνουν.',
			checked: true,
			disabled: false,
			onChange: () => {}
		}
	});
</script>

<script lang="ts">
	let on = $state(true);
</script>

<Story name="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-form"><SwitchCard {...args} /></div>
	{/snippet}
</Story>

<Story name="Held by the caller">
	{#snippet template()}
		<div class="w-full max-w-form">
			<SwitchCard
				title="Δέχεστε ραντεβού online"
				line={on
					? 'Οι ασθενείς βλέπουν τις ελεύθερες ώρες σας και κλείνουν.'
					: 'Δεν σας κλείνουν νέα ραντεβού, σε κανένα ιατρείο. Όσα έχουν κλειστεί μένουν.'}
				checked={on}
				onChange={(next) => (on = next)}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Off and held">
	{#snippet template()}
		<div class="w-full max-w-form">
			<SwitchCard
				title="Δέχεστε ραντεβού online"
				line="Δεν σας κλείνουν νέα ραντεβού, σε κανένα ιατρείο. Όσα έχουν κλειστεί μένουν."
				checked={false}
				disabled
				onChange={() => {}}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Rows of a list">
	{#snippet template()}
		<div class="w-full max-w-form">
			<SwitchCard
				look="row"
				title="Επιβεβαίωση ραντεβού"
				line="SMS στον ασθενή μόλις κλείσει το ραντεβού."
				checked={on}
				onChange={(next) => (on = next)}
			/>
			<SwitchCard
				look="row"
				title="Απόρριψη ή λήξη αιτήματος"
				line="SMS στον ασθενή όταν το αίτημα απορρίπτεται ή λήγει."
				checked={false}
				onChange={() => {}}
			/>
		</div>
	{/snippet}
</Story>
