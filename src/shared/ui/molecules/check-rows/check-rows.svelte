<script lang="ts" module>
	/**
	 * One row: its value, its words (bold) and a muted line under them, already localized. `disabled`: the row cannot be
	 * pressed now (a limit the caller keeps is reached) — it stays in the list, dimmed, and a press changes nothing.
	 * `followed`: the caller's `after` draws a line of its own under the row, inside the frame (the row ends closer to it).
	 * `trailing`: a figure at the row's end, before its box (an amount, figures of one width); `trailingMuted`: words in
	 * the figure's place instead (13, muted, two lines at most in a narrow column).
	 */
	export type CheckRowsOption = {
		value: string;
		label: string;
		detail?: string;
		disabled?: boolean;
		followed?: boolean;
		trailing?: string;
		trailingMuted?: boolean;
	};
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$shared/lib/utils';
	import { Tick } from '$shared/ui/icons/tick';
	import {
		checkboxBoxSizes,
		checkboxBoxStates,
		checkboxTones
	} from '$shared/ui/primitives/checkbox';

	let {
		labelledby,
		label,
		values,
		options,
		onToggle,
		after,
		mutedUnchecked = false,
		testId
	}: {
		/** The heading that names the group (one of the two names). */
		labelledby?: string;
		/** Its name when no heading on the screen says it. */
		label?: string;
		/** The chosen ones. */
		values: readonly string[];
		options: readonly CheckRowsOption[];
		/** A press: the row's value (the caller decides what the new set is). */
		onToggle: (value: string) => void;
		/**
		 * What stands under a `followed` row, inside the frame and above the next row's line — a line with a press of its
		 * own (a link or a button), so never inside the row's button.
		 */
		after?: Snippet<[CheckRowsOption]>;
		/** A row left out reads muted — its words and its figure (a list where every row starts chosen). */
		mutedUnchecked?: boolean;
		testId?: string;
	} = $props();

	const tone = checkboxTones.foreground;
</script>

<!-- 🔴 U-112 (`64-switch/sw.css:207-213` `.w-chkrow`, on the 52's `.a-radios` frame): MANY choices as rows of the whole
     width (64), one under the other, never tiles side by side — the words 15/600 over a muted 13 line, the dark box with
     its tick on the right (24, the 6 corner), a thin line between rows, framed in the 12 corner. No colour under the
     pointer (U-100). Every word a text node (U-65.6). A row the caller holds back (`sw.css:512` `.w-chkrow[disabled]`)
     is dimmed and says so to a reader (`aria-disabled`: it keeps its place in the keyboard's order, so the list reads
     whole), and its press reaches nobody. 🔴 D-W53-58 (`sw.css` `.w-forow.on .w-chkrow`, screen 88): a `followed` row
     ends closer, 2 from its bottom (48: the shared step nearest the prototype's 52), and the caller's `after` stands
     under it in the frame. 🔴 D-W61-94 (`till.css` `.k-ms .k-iamt`, `.k-mrow.off`, screen 106): a figure at the row's end
     before its box (15 / 600, figures of one width; or muted words, 13 / 500, in a column of 92), and with
     `mutedUnchecked` a row left out muted (its words 500). -->
<div
	role="group"
	aria-labelledby={labelledby}
	aria-label={labelledby ? undefined : label}
	data-slot="check-rows"
	data-testid={testId}
	class="flex flex-col rounded-md border border-line-2 px-4"
>
	{#each options as option, index (option.value)}
		{@const checked = values.includes(option.value)}
		{@const followed = option.followed === true && after !== undefined}
		<button
			type="button"
			role="checkbox"
			aria-checked={checked}
			aria-disabled={option.disabled ? 'true' : undefined}
			data-value={option.value}
			class={cn(
				'group flex min-h-control-xl w-full flex-row items-center justify-between gap-3 py-2.5 text-start outline-none',
				followed && 'min-h-control-md pb-0.5',
				index > 0 && 'border-t border-border'
			)}
			onclick={() => {
				if (!option.disabled) onToggle(option.value);
			}}
		>
			<span
				class={cn(
					'grid min-w-0 gap-0.5',
					option.trailing !== undefined && 'flex-1',
					option.disabled && 'opacity-45'
				)}
			>
				<span
					data-slot="check-rows-label"
					class={cn(
						'text-body-md',
						mutedUnchecked && !checked
							? 'font-medium text-muted-foreground'
							: 'font-semibold text-foreground'
					)}>{option.label}</span
				>
				{#if option.detail}
					<span class="text-label-lg font-normal text-muted-foreground">{option.detail}</span>
				{/if}
			</span>
			{#if option.trailing !== undefined}
				<span
					data-slot="check-rows-trailing"
					data-muted={option.trailingMuted ? '' : undefined}
					class={cn(
						'shrink-0',
						option.trailingMuted
							? 'max-w-price-min-w text-end text-label-lg font-medium text-muted-foreground'
							: 'text-body-md whitespace-nowrap tabular-nums',
						!option.trailingMuted &&
							(mutedUnchecked && !checked
								? 'font-medium text-muted-foreground'
								: 'font-semibold text-foreground'),
						option.disabled && 'opacity-45'
					)}>{option.trailing}</span
				>
			{/if}
			<span
				aria-hidden="true"
				data-slot="check-rows-box"
				data-state={checked ? 'checked' : 'unchecked'}
				class={cn(
					checkboxBoxStates,
					tone.box,
					checkboxBoxSizes.md,
					tone.corner,
					'shrink-0 group-focus-visible:ring-3 group-focus-visible:ring-ring/50',
					option.disabled && 'opacity-45'
				)}
			>
				{#if checked}
					<Tick strokeWidth={3.4} class={cn('icon-check-mark', tone.mark)} />
				{/if}
			</span>
		</button>
		{#if followed}
			{@render after?.(option)}
		{/if}
	{/each}
</div>
