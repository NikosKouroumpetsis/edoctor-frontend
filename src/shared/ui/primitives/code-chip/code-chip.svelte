<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';

	export type CodeChipProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
		code: string;
		muted?: boolean;
	};
</script>

<script lang="ts">
	import { cn } from '$shared/lib/utils';

	let { code, muted = false, class: className, ...restProps }: CodeChipProps = $props();
</script>

<span
	data-slot="code-chip"
	data-muted={muted || undefined}
	class={cn(
		'min-w-badge-w shrink-0 rounded-sm bg-chip px-2.5 py-1.5 text-center text-body-sm font-semibold break-all tabular-nums',
		muted ? 'text-muted-foreground' : 'text-foreground',
		className
	)}
	{...restProps}>{code}</span
>
