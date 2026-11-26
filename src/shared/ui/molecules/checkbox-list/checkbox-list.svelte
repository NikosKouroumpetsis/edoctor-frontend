<script lang="ts" module>
	/** One row: its id (the caller's), its words, whether it is ticked, and what a press does. */
	export type CheckboxListItem = {
		id: string;
		label: string;
		checked: boolean;
		onToggle: () => void;
	};
</script>

<script lang="ts">
	import { CheckboxRow } from '$shared/ui/molecules/checkbox-row';

	let {
		title,
		items,
		testId
	}: {
		/** The small heading that names the group, already localized. */
		title: string;
		items: readonly CheckboxListItem[];
		/** The group's own; each row is `${testId}-${id}`. */
		testId: string;
	} = $props();

	const headingId = $props.id();
</script>

<!-- 🔴 D-W53-39 (card w53-w2; the sign-up's details under a chosen card of wave 3, record §6.8, now shared): a small
     heading and one checkbox row per item, one under the other (U-112.1), none taking a colour under the pointer
     (U-100). 🔴 U-129.1: ticked dark (`.d-box`: `--fg`, the mark `--page`). Every word a text node. -->
<div data-slot="checkbox-list" class="flex flex-col">
	<p id={headingId} class="mb-0.5 text-body-sm font-semibold text-foreground">{title}</p>
	<div role="group" aria-labelledby={headingId} class="flex flex-col" data-testid={testId}>
		{#each items as item (item.id)}
			<CheckboxRow
				label={item.label}
				checked={item.checked}
				hover={false}
				tone="foreground"
				onToggle={item.onToggle}
				testId={`${testId}-${item.id}`}
			/>
		{/each}
	</div>
</div>
