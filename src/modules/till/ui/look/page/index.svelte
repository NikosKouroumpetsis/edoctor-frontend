<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ChoicePicker } from '$shared/ui/templates/choice-picker';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { TillLookStyle } from '$modules/till/api/look';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import Logo from '../components/logo.svelte';
	import Message from '../components/message.svelte';
	import Preview from '../components/preview.svelte';
	import Remove from '../components/remove.svelte';
	import { useTillLook } from '../hooks';
	import type { TillLookProps } from '../types';

	let {
		locale,
		officeId,
		places,
		placesFailed,
		onRetryPlaces,
		readOnly,
		links,
		note
	}: TillLookProps = $props();

	const options = $derived({ locale });
	const page = useTillLook({
		locale: () => locale,
		officeId: () => officeId,
		places: () => places,
		placesFailed: () => placesFailed,
		readOnly: () => readOnly,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces()
	});
	const designId = useId(undefined, 'till-look-design');
	const title = $derived(tillSettingsSectionLabel('look', locale));
	const frame = $derived({
		backHref: links.settings,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217 · U-243.1: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-look-back'
	});
	const headingClass = 'text-label-lg font-semibold text-muted-foreground';
	const WAIT_ROWS = [0, 1, 2];
	const isStyle = (value: string): value is TillLookStyle =>
		value === 'classic' || value === 'modern';
</script>

{#snippet clinic()}
	<HouseCross class="icon-md" />
{/snippet}

{#snippet toOffices()}
	<!-- 🔴 D-W62-1G: 102's way on from its note — «Έδρα και ιατρεία» (screen 100). -->
	<Button
		tone="outline"
		radius="full"
		hover={false}
		label={m.till_settings_offices({}, options)}
		href={links.offices}
		textClass="text-body-md"
		data-testid="till-look-to-offices"
	/>
{/snippet}

<!-- 🔴 Wave 6.3 · screen 127 «Εμφάνιση απόδειξης» (U-303; D-W63-40 … 47; `review/wave6/print.js` `lookBody`, `print.css`
     `.y-lk`; `127-look/shots/w-1440*.png`, `w-768.png`, `m-*.png`): the second row of the fourth group of «Ρυθμίσεις ταμείου»
     — 124's frame and language, a page WITHOUT a bar (each control saves by itself): below 950 with «‹» to the list, inside
     the tabs below 744; from 950 in the middle of the right column, no «‹» (U-217, U-243.1). The title and its line, the note
     of an ended licence (everything reads, nothing changes, the preview still works), with two offices or more 102's box
     «Ιατρείο»; «Λογότυπο», «Μήνυμα στο τέλος» (with «Αλλαγή», as 125), «A4 και PDF» (the rows of a choice); «Προεπισκόπηση»
     under them, and from 1128 BESIDE them (the prototype's 1200 is no width of the scale: `laptop`), held under the bar. 🔴
     D-W62-1G: an office without a till — 102's note alone. Every word a text node (U-65.6); no colour under the pointer
     (U-100). -->
{#if page.view === 'failed'}
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-look-closed"
	>
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => page.retry()}
			testId="till-look-error"
			actionTestId="till-look-retry"
		/>
	</StepScreen>
{:else if page.view === 'loading'}
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-look-wait"
	>
		<div data-testid="till-look-loading" aria-busy="true" aria-label={title} class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		{title}
		subtitle={m.till_look_lead({}, options)}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-look"
	>
		<div
			data-testid="till-look-body"
			data-office={page.office?.id}
			data-readonly={readOnly || undefined}
			data-no-till={page.view === 'no-till' || undefined}
		>
			{#if readOnly && note}
				<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
				<div class="mb-6 split:hidden">{@render note()}</div>
			{/if}
			{#if page.many && page.office}
				<!-- 🔴 D-W62-1G: 102's box and its window — every office, the one shown chosen (124's). -->
				<ChoicePicker
					label={m.doctor_hours_office({}, options)}
					value={page.office.id}
					options={page.officeChoices}
					closeLabel={m.booking_close({}, options)}
					icon={clinic}
					onPick={(id) => page.pickOffice(id)}
					testId="till-look-office"
					dialogTestId="till-look-offices"
				/>
			{/if}
			{#if page.view === 'no-till'}
				<!-- 🔴 D-W62-1G (102's `.a-note.plain.k-rnote`): an office without a till prints no receipt. -->
				<NoticeCard
					tone="neutral"
					title={m.till_series_no_till_title({}, options)}
					action={toOffices}
					testId="till-look-no-till"
					class="mt-4"
				/>
			{:else}
				<div class="mt-6 laptop:flex laptop:items-start laptop:gap-receipt-preview-gap">
					<div data-testid="till-look-settings" class="min-w-0 laptop:flex-1">
						<Logo {locale} {page} {headingClass} />

						<section data-testid="till-look-message" class="mt-6">
							<div class="flex flex-row items-baseline justify-between gap-3">
								<h3 class={headingClass}>{m.till_look_message({}, options)}</h3>
								{#if !readOnly}
									<TextButton
										label={m.doctor_insurers_change({}, options)}
										tone="foreground"
										underline
										disabled={page.busy}
										onclick={() => page.openMessage()}
										textClass="text-body-sm font-semibold"
										aria-haspopup="dialog"
										data-testid="till-look-message-change"
									/>
								{/if}
							</div>
							<div data-testid="till-look-message-value" class="mt-2">
								<p class="text-body-lg break-words whitespace-pre-line text-foreground">
									{page.look.message ?? m.till_look_message_none({}, options)}
								</p>
								<p class="text-label-lg text-muted-foreground">
									{m.till_look_message_line({}, options)}
								</p>
							</div>
							{#each page.copies('message') as target (target.id)}
								<div class="mt-3">
									<TextButton
										label={target.label}
										tone="foreground"
										underline
										disabled={page.busy}
										onclick={() => void page.copy('message', target.id)}
										textClass="text-body-sm font-semibold text-start"
										data-testid="till-look-message-copy"
										data-office={target.id}
									/>
								</div>
							{/each}
						</section>

						{#if page.designChoices.length > 0}
							<!-- 🔴 D-W63-46 (`print.js` `tpl`): the rows of a choice, as the «Χαρτί» of 126; for every office. -->
							<section data-testid="till-look-design" class="mt-6">
								<h3 id={designId} class={headingClass}>{m.till_look_design({}, options)}</h3>
								<div class="mt-2">
									<RadioRows
										labelledby={designId}
										value={page.design}
										options={page.designChoices}
										frame="always"
										notePlace="under"
										disabled={readOnly || page.busy}
										onChange={(next) => {
											if (isStyle(next)) void page.pickDesign(next);
										}}
										testId="till-look-designs"
									/>
								</div>
								<p class="mt-2 text-body-sm text-muted-foreground">
									{m.till_look_design_foot({}, options)}
								</p>
							</section>
						{/if}
					</div>
					<div
						class="mt-6 laptop:sticky laptop:top-receipt-preview-top laptop:mt-0 laptop:w-receipt-preview laptop:shrink-0"
					>
						<Preview {locale} {page} {headingClass} />
					</div>
				</div>
			{/if}
		</div>
	</StepScreen>
{/if}

{#if !readOnly}
	<Message {locale} {page} />
	<Remove {locale} {page} />
{/if}
