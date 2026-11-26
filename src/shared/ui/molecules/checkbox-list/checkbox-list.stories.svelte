<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { CheckboxList } from '$shared/ui/molecules/checkbox-list';

	// D-W53-39: the details under a chosen card — a small heading and its checkbox rows.
	const { Story } = defineMeta({
		title: 'Molecules/CheckboxList',
		component: CheckboxList,
		tags: ['autodocs']
	});
</script>

<script lang="ts">
	let ticked = $state<string[]>(['public']);
	const toggle = (id: string) =>
		(ticked = ticked.includes(id) ? ticked.filter((each) => each !== id) : [...ticked, id]);
	const items = $derived(
		[
			{ id: 'private', label: 'Ιδιωτικό parking' },
			{ id: 'public', label: 'Δημόσιο parking κοντά' },
			{ id: 'street', label: 'Στάθμευση στον δρόμο' }
		].map((item) => ({
			...item,
			checked: ticked.includes(item.id),
			onToggle: () => toggle(item.id)
		}))
	);
</script>

<Story name="One ticked">
	{#snippet template()}
		<div class="w-full max-w-form">
			<CheckboxList title="Τι parking υπάρχει;" {items} testId="parking" />
		</div>
	{/snippet}
</Story>
