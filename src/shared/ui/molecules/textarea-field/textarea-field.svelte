<script lang="ts">
	import { Textarea } from '$shared/ui/primitives/textarea';

	let {
		label,
		placeholder,
		value,
		counter,
		maxLength,
		onInput,
		testId
	}: {
		/** The field's name above it, already localized by the caller. */
		label: string;
		placeholder: string;
		value: string;
		/** «49/1000», the caller's words. */
		counter: string;
		/** The server's bound, the caller's (UTF-16 units, as the browser's `maxlength` counts). */
		maxLength: number;
		onInput: (value: string) => void;
		/** The field's own; its counter is `${testId}-counter`. */
		testId?: string;
	} = $props();

	const id = $props.id();

	/** The box shows only what is kept: a paste past the bound is cut in the box too, never only in the memory. */
	function keep(event: Event & { currentTarget: HTMLTextAreaElement }) {
		const kept = event.currentTarget.value.slice(0, maxLength);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
		onInput(kept);
	}
</script>

<!-- 🔴 D-W53-39 (card w53-w2; the sign-up's directions field of wave 3, record §6.8, U-68.2, now shared): an optional text
     under its name (14 / 500), the counter under it on the right. 🔴 U-65.6: the field stops at its bound and the page
     cuts a paste past it, so the count never disagrees with what is sent; the words come back only as a text node. -->
<div data-slot="textarea-field" class="flex flex-col gap-1.5">
	<label for={id} class="text-label-lg font-medium text-foreground">{label}</label>
	<Textarea
		{id}
		{value}
		{placeholder}
		size="lg"
		maxlength={maxLength}
		aria-describedby={`${id}-counter`}
		oninput={keep}
		data-testid={testId}
	/>
	<p
		id={`${id}-counter`}
		class="text-end text-label-md text-muted-foreground"
		data-testid={testId ? `${testId}-counter` : undefined}
	>
		{counter}
	</p>
</div>
