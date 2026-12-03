<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { TextField, type TextFieldSize } from '$shared/ui/molecules/text-field';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import type { FieldApi } from '$shared/lib/form';

	let {
		label,
		hideLabel,
		showLabel,
		revealVariant = 'icon',
		value = $bindable(''),
		field,
		error,
		helperText,
		name,
		size = 'default',
		placeholder = '',
		placeholderAtRest = false,
		inputClass,
		disabled = false,
		required = false,
		invalid = false,
		autocomplete = 'current-password',
		...restProps
	}: Pick<
		HTMLInputAttributes,
		'maxlength' | 'oninput' | 'readonly' | 'spellcheck' | 'autocapitalize'
	> & {
		label: string;
		/** Names of the reveal control, already localized (the application requires both). */
		hideLabel: string;
		showLabel: string;
		/** The eye glyph, or the words themselves as a text button. */
		revealVariant?: 'icon' | 'text';
		value?: string;
		field?: FieldApi<string>;
		error?: string;
		helperText?: string;
		name?: string;
		size?: TextFieldSize;
		placeholder?: string;
		/**
		 * 🔴 D-W61-4F (screen 101): the placeholder in sight at rest too («Αποθηκευμένο · γράψτε μόνο για να αλλάξει»): a
		 * stored secret is told, never shown, and the field starts empty.
		 */
		placeholderAtRest?: boolean;
		/** Classes of the `<input>` itself (a read-only field's muted words, D-W61-2N). */
		inputClass?: string;
		disabled?: boolean;
		required?: boolean;
		/** The error look without a message (the message lives elsewhere). */
		invalid?: boolean;
		autocomplete?: 'current-password' | 'new-password';
		'data-testid'?: string;
	} = $props();

	let revealed = $state(false);
	const nothingToReveal = $derived(placeholderAtRest && !field && value === '');
</script>

{#snippet revealControl()}
	<button
		type="button"
		aria-label={revealVariant === 'icon' ? (revealed ? hideLabel : showLabel) : undefined}
		aria-pressed={revealed}
		tabindex={-1}
		onclick={() => (revealed = !revealed)}
		class="inline-flex min-h-touch min-w-touch items-center justify-center rounded-md px-1 text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
	>
		{#if revealVariant === 'text'}
			<span class="text-body-sm font-semibold text-foreground underline"
				>{revealed ? hideLabel : showLabel}</span
			>
		{:else}
			<Ionicon name={revealed ? 'eye-off' : 'eye'} class="icon-md" />
		{/if}
	</button>
{/snippet}

<!-- 🔴 D-W61-4F: a field that tells of a stored secret has no eye while it is empty (nothing to reveal, and the
     words «Αποθηκευμένο · …» need the whole width at 375). -->
<TextField
	{label}
	{field}
	bind:value
	{error}
	{helperText}
	{name}
	{size}
	{placeholder}
	{placeholderAtRest}
	{inputClass}
	{disabled}
	{required}
	{invalid}
	{autocomplete}
	type={revealed ? 'text' : 'password'}
	trailing={nothingToReveal ? undefined : revealControl}
	{...restProps}
/>
