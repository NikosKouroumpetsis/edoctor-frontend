<script lang="ts">
	import UploadIcon from '~icons/lucide/upload';
	import { cn } from '$shared/lib/utils';

	let {
		title,
		hint,
		browseLabel,
		accept,
		multiple = false,
		disabled = false,
		onFiles,
		testId,
		class: className
	}: {
		/** The zone's first line, already localized («Σύρετε εδώ μια εικόνα»). */
		title: string;
		/** The words before the underlined way to the device's files, already localized («ή»). */
		hint?: string;
		/** The underlined way to the device's files, already localized («διαλέξτε αρχείο»). */
		browseLabel: string;
		/** The file chooser's types (`accept`), e.g. `image/png,image/jpeg`. */
		accept: string;
		/** More than one file at a time (one by default). */
		multiple?: boolean;
		/** Neither a drop nor a press reaches the caller. */
		disabled?: boolean;
		/** The files dropped or chosen, in their order (only the first one unless `multiple`). */
		onFiles: (files: File[]) => void;
		testId?: string;
		class?: string;
	} = $props();

	let input = $state<HTMLInputElement | null>(null);
	let over = $state(false);

	/** The files of a drop or of the chooser — the first alone unless the caller takes more; none is nothing. */
	function hand(list: FileList | null | undefined) {
		const files = Array.from(list ?? []);
		if (disabled || files.length === 0) return;
		onFiles(multiple ? files : files.slice(0, 1));
	}

	function browse() {
		if (disabled) return;
		input?.click();
	}

	function dragOver(event: DragEvent) {
		event.preventDefault();
		if (!disabled) over = true;
	}

	function drop(event: DragEvent) {
		event.preventDefault();
		over = false;
		hand(event.dataTransfer?.files);
	}

	function chosen(event: Event & { currentTarget: HTMLInputElement }) {
		hand(event.currentTarget.files);
		// The same file chosen again is a choice again.
		event.currentTarget.value = '';
	}
</script>

<!-- A file of the device, dropped on the zone or chosen through it: ONE button — its glyph, the caller's line, and the
     underlined way to the device's files — over a hidden chooser of the caller's types. A drop or a press hands the files
     over; nothing is read or sent here. The border darkens while a file is held over it (a state, never a flash: U-100). -->
<button
	type="button"
	data-slot="file-drop"
	data-drag-over={over || undefined}
	data-testid={testId}
	{disabled}
	class={cn(
		'grid min-h-touch w-full justify-items-center gap-1 rounded-md border border-dashed border-line-2 px-4 py-6 text-center text-body-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed data-[drag-over]:border-foreground',
		className
	)}
	onclick={browse}
	ondragenter={dragOver}
	ondragover={dragOver}
	ondragleave={() => (over = false)}
	ondrop={drop}
>
	<UploadIcon aria-hidden="true" class="icon-lg text-muted-foreground" />
	<span class="font-semibold text-foreground">{title}</span>
	<span class="inline-flex flex-wrap justify-center gap-x-1">
		{#if hint}<span>{hint}</span>{/if}
		<span class="text-foreground underline underline-offset-3">{browseLabel}</span>
	</span>
</button>
<input
	bind:this={input}
	type="file"
	{accept}
	{multiple}
	hidden
	tabindex="-1"
	aria-hidden="true"
	data-slot="file-drop-input"
	onchange={chosen}
/>
