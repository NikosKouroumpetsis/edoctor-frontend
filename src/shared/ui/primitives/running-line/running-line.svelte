<script lang="ts" module>
	/** Waiting (two fifths of it run across the track), done (the line full) or still (the track alone, nothing runs). */
	export type RunningLineState = 'running' | 'done' | 'still';
</script>

<script lang="ts">
	import { cn } from '$shared/lib/utils';

	let {
		state = 'running',
		class: className,
		testId
	}: {
		state?: RunningLineState;
		/** The caller's width and corners (the line is 4 high, its track the chip's colour). */
		class?: string;
		testId?: string;
	} = $props();
</script>

<!-- The line of a wait (wave 5.1 · screen 64 `sw.css:39-42`, wave 6.2 · screen 113 `sale.css:248-250`): two fifths
     of its length run across the track once a second, always (U-12: CSS alone, no motion setting); full once done, the
     track alone when nothing runs. A picture only: the words beside it say what happens. -->
<span
	aria-hidden="true"
	data-slot="running-line"
	data-state={state}
	data-testid={testId}
	class={cn(
		'relative block h-1 overflow-hidden',
		state === 'done' ? 'bg-foreground' : 'bg-chip',
		className
	)}
>
	{#if state === 'running'}
		<span
			data-slot="running-line-run"
			class="absolute inset-y-0 left-0 w-2/5 animate-mode-run rounded-full bg-foreground"
		></span>
	{/if}
</span>
