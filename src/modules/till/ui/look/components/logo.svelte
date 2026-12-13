<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { FileDrop } from '$shared/ui/molecules/file-drop';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Progress } from '$shared/ui/primitives/progress';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { TILL_LOOK_LOGO_ACCEPT } from '$modules/till/lib/look';
	import type { TillLookPage } from '../hooks';

	let {
		locale,
		page,
		headingClass
	}: { locale: SupportedLocale; page: TillLookPage; headingClass: string } = $props();

	const options = $derived({ locale });
	const logo = $derived(page.look.logo);
	const problem = $derived(page.problem);
	// «Αλλαγή» of a logo there is: the device's file chooser, as the drop zone's (`print.js` `y-lkadd` on the web).
	let chooser = $state<HTMLInputElement | null>(null);

	function chosen(event: Event & { currentTarget: HTMLInputElement }) {
		const files = Array.from(event.currentTarget.files ?? []);
		// The same file chosen again is a choice again.
		event.currentTarget.value = '';
		void page.pickLogo(files);
	}
</script>

<!-- 🔴 D-W63-43 (`print.js` `lookBody` `logo`; `127-look/shots/w-1440.png`, `w-1440-empty.png`): «Λογότυπο» — its tile (the
     A4 rendition on white, the same in both themes) with «Αλλαγή» beside the heading, the line of the thermal paper, «Ίδιο
     λογότυπο και στο ιατρείο …» and «Αφαίρεση λογοτύπου» (underlined, U-255); none — the drop zone (`FileDrop`) and the
     rules under it; on its way «Ανεβαίνει το λογότυπο…» and its bar; a picture refused — why, over the zone. An ended
     licence: the tile, or «Χωρίς λογότυπο.», nothing to press. -->
<section data-testid="till-look-logo" data-has-logo={logo ? 'true' : undefined}>
	<div class="flex flex-row items-baseline justify-between gap-3">
		<h3 class={headingClass}>{m.till_look_logo({}, options)}</h3>
		{#if logo && !page.readOnly && !page.uploading}
			<TextButton
				label={m.doctor_insurers_change({}, options)}
				tone="foreground"
				underline
				disabled={page.busy}
				onclick={() => chooser?.click()}
				textClass="text-body-sm font-semibold"
				data-testid="till-look-logo-change"
			/>
		{/if}
	</div>

	{#if problem}
		<!-- `print.js` `err` (`.a-note.w-exp.q-notice`): 122's warm note — what is wrong and what to do. -->
		<div class="mt-2">
			<NoticeCard
				tone="warm"
				role="alert"
				title={problem.title}
				lines={problem.lines}
				testId="till-look-logo-problem"
			/>
		</div>
	{/if}

	{#if page.uploading}
		<div data-testid="till-look-logo-busy" aria-live="polite" class="mt-2">
			<p class="text-body-md font-medium text-foreground">{m.till_look_logo_busy({}, options)}</p>
			<Progress
				class="mt-2.5"
				size="sm"
				value={Math.round((page.progress ?? 0) * 100)}
				aria-label={m.till_look_logo_busy({}, options)}
				data-testid="till-look-logo-progress"
			/>
		</div>
	{:else if logo}
		<!-- The tile: the logo as the A4 paper draws it, on the paper's white in both themes (`media-scrim`, as 115's print). -->
		<div
			data-testid="till-look-logo-tile"
			class="mt-2 grid justify-items-start rounded-md border border-line bg-media-scrim p-4"
		>
			<img
				src={logo.dataUri}
				alt={m.till_look_logo({}, options)}
				width={logo.width}
				height={logo.height}
				class="h-auto max-h-receipt-logo w-auto max-w-full object-contain"
			/>
		</div>
		<p class="mt-2 text-body-sm text-muted-foreground">{m.till_look_logo_thermal({}, options)}</p>
		{#each page.copies('logo') as target (target.id)}
			<div class="mt-3">
				<TextButton
					label={target.label}
					tone="foreground"
					underline
					disabled={page.busy}
					onclick={() => void page.copy('logo', target.id)}
					textClass="text-body-sm font-semibold text-start"
					data-testid="till-look-logo-copy"
					data-office={target.id}
				/>
			</div>
		{/each}
		{#if !page.readOnly}
			<!-- 🔴 U-255.1: underlined, in the colour of a deletion; U-255.2: the window first. -->
			<div class="mt-3">
				<TextButton
					label={m.till_look_logo_remove({}, options)}
					tone="accent"
					underline
					disabled={page.busy}
					textClass="text-body-md underline-offset-3"
					aria-haspopup="dialog"
					onclick={() => page.askRemove()}
					data-testid="till-look-logo-remove"
				/>
			</div>
		{/if}
	{:else if page.readOnly}
		<p data-testid="till-look-logo-none" class="mt-2 text-body-md text-muted-foreground">
			{m.till_look_logo_none({}, options)}
		</p>
	{:else}
		<FileDrop
			class="mt-2"
			title={m.till_look_drop_title({}, options)}
			hint={m.till_look_drop_or({}, options)}
			browseLabel={m.till_look_drop_browse({}, options)}
			accept={TILL_LOOK_LOGO_ACCEPT}
			disabled={page.busy}
			onFiles={(files) => void page.pickLogo(files)}
			testId="till-look-logo-drop"
		/>
		<p class="mt-2 text-body-sm text-muted-foreground">{m.till_look_logo_rules({}, options)}</p>
	{/if}

	{#if !page.readOnly}
		<input
			bind:this={chooser}
			type="file"
			accept={TILL_LOOK_LOGO_ACCEPT}
			hidden
			tabindex="-1"
			aria-hidden="true"
			data-testid="till-look-logo-chooser"
			onchange={chosen}
		/>
	{/if}
</section>
