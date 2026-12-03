<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { PasswordField } from '$shared/ui/molecules/password-field';

	// The application's meta (`molecules/password-field`).
	const { Story } = defineMeta({
		title: 'Molecules/PasswordField',
		component: PasswordField,
		tags: ['autodocs'],
		args: {
			hideLabel: 'Απόκρυψη κωδικού',
			label: 'Κωδικός πρόσβασης',
			placeholder: '••••••••',
			showLabel: 'Εμφάνιση κωδικού'
		},
		argTypes: {
			label: { control: 'text' },
			helperText: { control: 'text' },
			error: { control: 'text' },
			required: { control: 'boolean' },
			disabled: { control: 'boolean' }
		}
	});
</script>

<script lang="ts">
	// Each story is controlled with its own value, as the application's `ControlledPasswordField`.
	let playground = $state('');
	let reveal = $state('Str0ngPass');
	let helper = $state('');
	let invalid = $state('abc');
	let disabled = $state('secret');
	let stored = $state('');
	let locked = $state('');
</script>

<Story name="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-narrow"><PasswordField {...args} bind:value={playground} /></div>
	{/snippet}
</Story>

<!-- The spelled-out toggle: the words «Εμφάνιση»/«Απόκρυψη» are the affordance, not an eye glyph. -->
<Story
	name="Text Reveal"
	args={{ hideLabel: 'Απόκρυψη', revealVariant: 'text', showLabel: 'Εμφάνιση' }}
>
	{#snippet template(args)}
		<div class="w-full max-w-narrow"><PasswordField {...args} bind:value={reveal} /></div>
	{/snippet}
</Story>

<Story name="With Helper Text" args={{ helperText: 'Τουλάχιστον 8 χαρακτήρες.', required: true }}>
	{#snippet template(args)}
		<div class="w-full max-w-narrow"><PasswordField {...args} bind:value={helper} /></div>
	{/snippet}
</Story>

<Story name="With Error" args={{ error: 'Ο κωδικός είναι πολύ σύντομος.' }}>
	{#snippet template(args)}
		<div class="w-full max-w-narrow"><PasswordField {...args} bind:value={invalid} /></div>
	{/snippet}
</Story>

<Story name="Disabled" args={{ disabled: true }}>
	{#snippet template(args)}
		<div class="w-full max-w-narrow"><PasswordField {...args} bind:value={disabled} /></div>
	{/snippet}
</Story>

<!-- 🔴 D-W61-4F (screen 101): a secret that is stored is told, never shown — the field starts empty, the placeholder in
     sight at rest; a new password of a third system, never the browser's own (`new-password`), no spell checking. -->
<Story
	name="Stored, Type Only To Change"
	args={{
		label: 'Κωδικός',
		placeholder: 'Αποθηκευμένο · γράψτε μόνο για να αλλάξει',
		placeholderAtRest: true,
		autocomplete: 'new-password',
		spellcheck: false,
		autocapitalize: 'off'
	}}
>
	{#snippet template(args)}
		<div class="w-full max-w-narrow"><PasswordField {...args} bind:value={stored} /></div>
	{/snippet}
</Story>

<!-- 🔴 D-W61-2N / 4J: read only (an ended licence, a check on its way) — the field keeps its look, its words muted. -->
<Story
	name="Read Only"
	args={{
		label: 'Κωδικός',
		placeholder: 'Αποθηκευμένο · γράψτε μόνο για να αλλάξει',
		placeholderAtRest: true,
		readonly: true,
		inputClass: 'read-only:text-muted-foreground'
	}}
>
	{#snippet template(args)}
		<div class="w-full max-w-narrow"><PasswordField {...args} bind:value={locked} /></div>
	{/snippet}
</Story>
