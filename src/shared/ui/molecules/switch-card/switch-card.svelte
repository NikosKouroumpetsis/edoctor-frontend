<script lang="ts" module>
	/** Its frame: a card of its own (89, 91), or one row of a list of them, a line under each (93). */
	export type SwitchCardLook = 'card' | 'row';

	const lookClasses: Record<SwitchCardLook, { box: string; title: string; line: string }> = {
		card: {
			box: 'mt-4 rounded-md border border-line-2 px-4.5 py-4',
			title: 'text-body-lg',
			line: 'text-body-sm'
		},
		row: {
			box: 'min-h-row-lg border-b border-line py-2.5',
			title: 'text-body-md',
			line: 'text-label-lg'
		}
	};
</script>

<script lang="ts">
	import { useId } from '$shared/lib/headless';
	import { cn } from '$shared/lib/utils';
	import { Switch } from '$shared/ui/primitives/switch';

	let {
		title,
		line,
		checked,
		disabled = false,
		look = 'card',
		onChange,
		testId
	}: {
		title: string;
		/** The muted line under the title: what the switch means now. */
		line: string;
		/** What the caller holds: a change not saved yet leaves the switch as it was. */
		checked: boolean;
		disabled?: boolean;
		/** `card` by default. */
		look?: SwitchCardLook;
		/** The press: the value the caller is asked to hold next. */
		onChange: (next: boolean) => void;
		testId?: string;
	} = $props();

	const lineId = useId(undefined, 'switch-card-line');
</script>

<!-- A switch of a page in its framed card (the approved `sw.css` `.w-hrcard`, screens 89 and 91): the 12 corner, its title
     16/600 over a muted 14 line that says what it means now, the switch on the right in the page's ink (`.w-hrsw`), no
     check in its thumb and no colour under the pointer (U-100). The switch shows what the caller holds. 🔴 D-W53-104.3
     (`sw.css:965-968` `.w-ntsw`, screen 93): `look="row"` — no frame, one row of a list, 72 high with a line under it,
     its title 15/600 over a muted 13 line. -->
<div
	data-slot="switch-card"
	data-look={look}
	data-testid={testId}
	data-on={checked || undefined}
	class={cn('flex flex-row items-center justify-between gap-4', lookClasses[look].box)}
>
	<span class="grid min-w-0 gap-0.5">
		<span class={cn('font-semibold text-foreground', lookClasses[look].title)}>{title}</span>
		<span
			id={lineId}
			data-slot="switch-card-line"
			class={cn('text-muted-foreground', lookClasses[look].line)}>{line}</span
		>
	</span>
	<Switch
		bind:checked={() => checked, () => {}}
		{disabled}
		size="lg"
		tone="contrast"
		showCheck={false}
		hover={false}
		aria-label={title}
		aria-describedby={lineId}
		onCheckedChange={() => onChange(!checked)}
		data-testid={testId ? `${testId}-switch` : undefined}
	/>
</div>
