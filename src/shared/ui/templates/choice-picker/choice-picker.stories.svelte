<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { Button } from '$shared/ui/primitives/button';
	import { ChoiceDialog, ChoicePicker } from '$shared/ui/templates/choice-picker';

	// 🔴 D-W61-5A: screen 89's «Ιατρείο» box and its window, shared (screens 89 and 102); the window alone for a choice of
	// another row (102's «Η «Νέα απόδειξη» ανοίγει με»). 🔴 D-W62-14 (screen 120): the box's window with a line under its
	// choices (what another choice would cost). D-W62-78 (screen 108): a box under the choices and the window's own buttons.
	const { Story } = defineMeta({
		title: 'Templates/ChoicePicker',
		component: ChoicePicker,
		tags: ['autodocs']
	});

	const OFFICES = [
		{ value: 'a', label: 'Λεωφ. Κηφισίας 120', detail: '115 26 Αθήνα · έδρα' },
		{ value: 'b', label: 'Πατησίων 45', detail: '106 81 Αθήνα' },
		{ value: 'c', label: 'Ηρώων Πολυτεχνείου 8', detail: '185 36 Πειραιάς · χωρίς ταμείο' }
	];
	const SERIES = [
		{ value: 'apy', label: 'ΑΠΥ-Α', detail: 'Απόδειξη παροχής υπηρεσιών' },
		{ value: 'apyk', label: 'ΑΠΥ-Κ', detail: 'Απόδειξη παροχής υπηρεσιών · κατ’ οίκον' },
		{ value: 'alp', label: 'ΑΛΠ-Α', detail: 'Απόδειξη λιανικής πώλησης' },
		{ value: 'tpy', label: 'ΤΠΥ-Α', detail: 'Τιμολόγιο παροχής υπηρεσιών' }
	];
</script>

<script lang="ts">
	let office = $state('a');
	let series = $state('apy');
	let asking = $state(false);
	let picking = $state(false);
	let pending = $state('b');
	let keep = $state(false);
</script>

{#snippet clinic()}
	<HouseCross class="icon-md" />
{/snippet}

<Story name="Office Box">
	{#snippet template()}
		<ChoicePicker
			label="Ιατρείο"
			value={office}
			options={OFFICES}
			closeLabel="Κλείσιμο"
			icon={clinic}
			onPick={(next) => (office = next)}
		/>
	{/snippet}
</Story>

<Story name="Office Field Without A Glyph">
	{#snippet template()}
		<ChoicePicker
			label="Ιατρείο"
			value={office}
			options={OFFICES}
			closeLabel="Κλείσιμο"
			onPick={(next) => (office = next)}
		/>
	{/snippet}
</Story>

<Story name="Office Box With A Note">
	{#snippet template()}
		<ChoicePicker
			label="Ιατρείο"
			value={office}
			options={OFFICES}
			closeLabel="Κλείσιμο"
			icon={clinic}
			note="Οι αλλαγές που δεν αποθηκεύσατε σε αυτό το ιατρείο χάνονται."
			onPick={(next) => (office = next)}
		/>
	{/snippet}
</Story>

<Story name="A Choice With Its Line">
	{#snippet template()}
		<Button tone="outline" label="Άνοιγμα" onclick={() => (asking = true)} />
		<ChoiceDialog
			bind:open={asking}
			title="Με ποια σειρά ανοίγει η «Νέα απόδειξη»;"
			wrapTitle
			lead="Ισχύει για αυτό το ιατρείο. Την ώρα της απόδειξης την αλλάζετε με ένα πάτημα, μόνο για εκείνη."
			value={series}
			options={SERIES}
			closeLabel="Κλείσιμο"
			onPick={(next) => (series = next)}
		/>
	{/snippet}
</Story>

<Story name="A Choice With A Box And Buttons">
	{#snippet template()}
		<Button tone="outline" label="Αλλαγή" onclick={() => (picking = true)} />
		<ChoiceDialog
			bind:open={picking}
			title="Ποιο είδος γράφει η απόδειξη"
			wrapTitle
			label="Είδος"
			value={pending}
			options={OFFICES}
			closeLabel="Κλείσιμο"
			closeOnPick={false}
			onPick={(next) => (pending = next)}
		>
			{#snippet after()}
				<CheckRows
					label="Να ανοίγει πάντα με αυτό"
					values={keep ? ['keep'] : []}
					options={[
						{
							value: 'keep',
							label: 'Να ανοίγει πάντα με αυτό',
							detail: 'Αλλιώς μόνο αυτή τη φορά.'
						}
					]}
					onToggle={() => (keep = !keep)}
				/>
			{/snippet}
			{#snippet footer()}
				<div class="flex w-full flex-col gap-3">
					<Button
						tone="contrast"
						label="Επιλογή"
						class="w-full"
						onclick={() => (picking = false)}
					/>
					<Button tone="outline" label="Άκυρο" class="w-full" onclick={() => (picking = false)} />
				</div>
			{/snippet}
		</ChoiceDialog>
	{/snippet}
</Story>
