<script lang="ts" module>
	const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

	const keyClasses =
		'flex min-h-control-xl min-w-touch items-center justify-center rounded-full bg-chip text-heading-lg font-medium text-foreground tabular-nums transition-opacity duration-standard ease-standard outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70';
</script>

<script lang="ts">
	import { cn } from '$shared/lib/utils';
	import { AMOUNT_BACKSPACE, typeAmountKey } from '$shared/lib/amount';
	import DeleteIcon from '~icons/lucide/delete';

	let {
		value,
		onChange,
		separator,
		maxDigits = 7,
		maxDecimals = 2,
		deleteLabel,
		'aria-label': ariaLabel,
		testId,
		class: className
	}: {
		/** The amount as typed so far («80,5»). */
		value: string;
		/** The amount after a key, only when the key changed it. */
		onChange: (value: string) => void;
		/** The decimal sign of the reader's language («,» / «.»), shown on its key and written by it. */
		separator: string;
		/** How many digits at most, every digit counted. */
		maxDigits?: number;
		/** How many digits after the sign at most. */
		maxDecimals?: number;
		/** The name of «⌫», already localized. */
		deleteLabel: string;
		/** The group's name, already localized. */
		'aria-label': string;
		testId?: string;
		class?: string;
	} = $props();

	const keys = $derived([...DIGITS, separator, '0', AMOUNT_BACKSPACE]);

	/** One key pressed: the amount the shared rules make of it, handed on when it changed. */
	function press(key: string) {
		const next = typeAmountKey(value, key, { separator, maxDigits, maxDecimals });
		if (next !== value) onChange(next);
	}
</script>

<div
	role="group"
	aria-label={ariaLabel}
	data-slot="numeric-keypad"
	data-testid={testId}
	class={cn('grid grid-cols-3 gap-2.5', className)}
>
	{#each keys as key (key)}
		<button
			type="button"
			aria-label={key === AMOUNT_BACKSPACE ? deleteLabel : undefined}
			data-key={key}
			data-testid={testId ? `${testId}-${key === separator ? 'separator' : key}` : undefined}
			onclick={() => press(key)}
			class={keyClasses}
		>
			{#if key === AMOUNT_BACKSPACE}
				<DeleteIcon aria-hidden="true" class="icon-lg" />
			{:else}
				{key}
			{/if}
		</button>
	{/each}
</div>
