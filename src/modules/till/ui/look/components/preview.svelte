<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { platform } from '$shared/design/tokens';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { isTillLookPaper } from '$modules/till/lib/look';
	import Receipt from '$modules/till/ui/receipt';
	import type { TillLookPage } from '../hooks';

	let {
		locale,
		page,
		headingClass
	}: { locale: SupportedLocale; page: TillLookPage; headingClass: string } = $props();

	const options = $derived({ locale });
	// 🔴 D-W63-41: the A4 paper drawn as it prints (`receipt-a4`) and shown at the miniature's width (`receipt-a4-preview`).
	const A4_ZOOM = platform.spacing['receipt-a4-preview'] / platform.spacing['receipt-a4'];
	const wide = $derived(page.paper === '80');
</script>

<!-- 🔴 D-W63-41 (`print.js` `prev`, `print.css` `.y-lkpaper`, `.y-rc`, `.y-ap`; `127-look/shots/w-1440.png`,
     `w-1440-a4.png`, `w-1440-modern.png`): «Προεπισκόπηση» — «57 mm» / «80 mm» / «A4» (the capsules of «Είδη και τιμές»), the
     paper on the chip's fill: the roll is the server's own picture of the office's latest receipt (its sample before the
     first), the A4 the web's own A4 receipt (115's print, the same component); the paper stays white in both themes. The line
     under it says what it shows. -->
<section data-testid="till-look-preview" data-paper={page.paper}>
	<h3 class={headingClass}>{m.till_look_preview({}, options)}</h3>
	<PillTabs
		variant="solid"
		tabs={page.paperTabs}
		value={page.paper}
		onChange={(value) => {
			if (isTillLookPaper(value)) page.pickPaper(value);
		}}
		aria-label={m.till_look_preview({}, options)}
		testId="till-look-papers"
		testIdPrefix="till-look-paper"
		class="mt-2"
	/>
	<div
		data-testid="till-look-paper"
		class="mt-3 grid place-items-center overflow-hidden rounded-md bg-chip px-3 py-5"
	>
		{#if page.previewFailed}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => page.retryPreview()}
				testId="till-look-preview-error"
				actionTestId="till-look-preview-retry"
			/>
		{:else if page.paper === 'A4' && page.a4Sheet}
			<div
				role="img"
				aria-label={page.paperLabel}
				data-testid="till-look-a4"
				class="w-receipt-a4-preview overflow-hidden bg-media-scrim shadow-raised"
			>
				<!-- 🔴 D-W63-4D: the receipt is the whole sheet (its own edge to its words), so «Μοντέρνα»'s band and background
				     reach the paper's edges as on the server's A4. -->
				<div
					data-slot="till-look-a4-sheet"
					class="flex aspect-[210/297] w-receipt-a4 flex-col"
					style:zoom={A4_ZOOM}
				>
					<Receipt sheet={page.a4Sheet} />
				</div>
			</div>
		{:else if page.rollAddress}
			<img
				src={page.rollAddress}
				alt={page.paperLabel}
				data-testid="till-look-roll"
				class={[
					'h-auto bg-media-scrim shadow-raised',
					wide ? 'w-receipt-roll-lg' : 'w-receipt-roll'
				]}
			/>
		{:else}
			<div data-testid="till-look-preview-loading" aria-busy="true" aria-label={page.paperLabel}>
				<Skeleton
					class={[
						'h-pane-skeleton',
						page.paper === 'A4'
							? 'w-receipt-a4-preview'
							: wide
								? 'w-receipt-roll-lg'
								: 'w-receipt-roll'
					].join(' ')}
				/>
			</div>
		{/if}
	</div>
	<p class="mt-3 text-body-sm text-muted-foreground">{m.till_look_preview_foot({}, options)}</p>
</section>
