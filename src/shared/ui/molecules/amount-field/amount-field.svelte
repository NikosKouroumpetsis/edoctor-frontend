<script lang="ts">
	import { tick } from 'svelte';
	import { cn } from '$shared/lib/utils';

	let {
		value,
		onInput,
		label,
		symbol,
		error = null,
		maxLength,
		describedby,
		size = 'default',
		testId
	}: {
		/** The amount as typed (the caller reads it: a comma or a dot, its decimals). */
		value: string;
		/** Every keystroke, the field's whole text. */
		onInput: (value: string) => void;
		/** The field's name, already localized («Τελική τιμή σε ευρώ»). */
		label: string;
		/** The currency's sign before the amount, already localized («€»); `''` none (a name that says it). */
		symbol: string;
		/** What is wrong with it, said under it (the field turns red); `null` for nothing. */
		error?: string | null;
		/** How many characters it takes at most. */
		maxLength: number;
		/** The id of the words that explain it (a line above it). */
		describedby?: string;
		/**
		 * `default`: the 56 box with its sign, three fifths of a phone's column. `lg` (`sale.css` `.q-amtin`): the amount alone
		 * on its page — the whole column, its name shown over the figure (12, muted), the figure 30 / 600, the 16 corner.
		 */
		size?: 'default' | 'lg';
		testId?: string;
	} = $props();

	const errorId = $props.id();
	const large = $derived(size === 'lg');

	/** Every keystroke handed over; then the field shows what the caller kept of it (a letter it refused leaves nothing). */
	function input(event: Event & { currentTarget: HTMLInputElement }) {
		const field = event.currentTarget;
		onInput(field.value);
		void tick().then(() => {
			if (field.value !== value) field.value = value;
		});
	}
</script>

<!-- `64-switch/sw.css:215-217` (`.w-eur`, shared since D-W51-52): an amount with its sign — 56 high, 20/600, the 12 corner,
     about 220 wide (three fifths of a phone's column, two fifths of the 560 one); the numbers' keyboard; the border
     darkens while typing (the form controls' border focus, no ring of colour). What is wrong is said under it, never
     a colour alone. Every word a text node (U-65.6). -->
<div data-slot="amount-field" data-size={size} data-testid={testId}>
	<label
		data-invalid={error ? '' : undefined}
		class={cn(
			'border border-input bg-card text-foreground',
			large
				? 'flex w-full flex-col rounded-lg px-4 pt-2.5 pb-2'
				: 'flex min-h-control-lg w-3/5 flex-row items-center gap-2 rounded-md px-3.5 text-title-lg font-semibold tablet:w-2/5',
			'focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground focus-within:ring-inset',
			error && 'border-danger-text focus-within:border-danger-text focus-within:ring-danger-text'
		)}
	>
		{#if large}
			<span
				aria-hidden="true"
				data-slot="amount-field-name"
				class="text-label-md text-muted-foreground">{label}</span
			>
		{/if}
		<span
			class={cn(
				'flex min-w-0 flex-1 flex-row items-center gap-2',
				large && 'text-heading-xl font-semibold'
			)}
		>
			{#if symbol}
				<span aria-hidden="true">{symbol}</span>
			{/if}
			<input
				type="text"
				inputmode="decimal"
				autocomplete="off"
				spellcheck="false"
				aria-label={label}
				aria-invalid={error ? 'true' : undefined}
				aria-describedby={[describedby, error ? errorId : undefined].filter(Boolean).join(' ') ||
					undefined}
				maxlength={maxLength}
				{value}
				oninput={input}
				class="min-h-touch min-w-touch flex-1 border-0 bg-transparent p-0 text-inherit tabular-nums outline-none"
			/>
		</span>
	</label>
	{#if error}
		<p id={errorId} role="alert" class="mt-2 text-label-lg font-medium text-danger-text">
			{error}
		</p>
	{/if}
</div>
