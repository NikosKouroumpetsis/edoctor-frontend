<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import Moveblock from '../components/moveblock.svelte';
	import Name from '../components/name.svelte';
	import Office from '../components/office.svelte';
	import Remove from '../components/remove.svelte';
	import { useTillDevice } from '../hooks';
	import type { TillDeviceProps } from '../types';

	let {
		locale,
		stationId,
		officeId,
		places,
		placesFailed,
		onRetryPlaces,
		readOnly,
		links,
		note,
		onWrite
	}: TillDeviceProps = $props();

	const options = $derived({ locale });
	const page = useTillDevice({
		locale: () => locale,
		stationId: () => stationId,
		officeId: () => officeId,
		places: () => places,
		placesFailed: () => placesFailed,
		readOnly: () => readOnly,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces(),
		onWrite: () => onWrite?.()
	});
	const device = $derived(page.device);
	const ecrId = useId(undefined, 'till-device-webecr');
	const back = $derived(page.office?.id ?? officeId);
	const frame = $derived({
		eyebrow: page.eyebrow,
		title: device?.name ?? m.till_device_eyebrow({}, options),
		subtitle: device ? page.lead : undefined,
		backHref: back ? links.office(back) : null,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-243.1 · D-W62-38 (122's way): «‹» to 124 below 950; from 950 the list of «Ρυθμίσεις ταμείου» stands beside the
		// page — no «‹» there (the prototype's `print.js:179` draws one; the owner's U-243.1 wins).
		besideList: true,
		backTestId: 'till-device-back'
	});
	const headingClass = 'text-label-lg font-semibold text-muted-foreground';
	const WAIT_ROWS = [0, 1, 2];
</script>

{#snippet value(testId: string, text: string, line: string)}
	<div data-testid={testId} class="mt-2">
		<p data-slot="till-device-value" class="text-body-lg break-words text-foreground">{text}</p>
		<p data-slot="till-device-value-line" class="text-label-lg break-words text-muted-foreground">
			{line}
		</p>
	</div>
{/snippet}

{#snippet change(testId: string, onclick: () => void)}
	<TextButton
		label={m.doctor_insurers_change({}, options)}
		tone="foreground"
		underline
		{onclick}
		textClass="text-body-sm font-semibold"
		aria-haspopup="dialog"
		data-testid={testId}
	/>
{/snippet}

<!-- 🔴 Wave 6.3 · screen 125 «Η συσκευή» (U-301; D-W63-0A, 20 … 27; `review/wave6/print.js` `devicePage`, `print.css` `.y-dp`;
     `125-device-page/shots/w-1440.png`, `w-1440-sunmi.png`, `w-768.png`, `w-mweb.png`, `w-1440-dark.png`): one device of
     the office, from a row of 124 — 122's frame and language: below 744 inside the tabs, «‹» to 124 below 950, from 950
     beside the list of «Ρυθμίσεις ταμείου» without one (U-243.1). The small line («Αυτός ο υπολογιστής» / «Αυτός ο browser» / «Συσκευή»), the
     name as the title, «{σύστημα} · τελευταία χρήση …» under it; 🔴 D-W63-26 the note of an ended licence (everything reads,
     nothing changes); «Ο εκτυπωτής δεν απάντησε» (the 122's warm note, never «Δοκιμαστική» on the web: not the device
     itself); «Όνομα» and «Ιατρείο» (two tills or more) with «Αλλαγή» and their windows; «Εκτύπωση» (a computer «Από τον
     browser», a device's printers read only) with «Τυπώνει αποδείξεις»; another device's «Κάρτα» read only (none for a
     browser); «Τερματικά WebECR» a box each (U-292.1); «Αφαίρεση συσκευής» underlined, another device only (U-255). No
     bar: each control saves by itself. Every word a text node (U-65.6); no colour under the pointer (U-100). -->
<StepScreen
	{...frame}
	cancelLabel={null}
	saveLabel={null}
	onCancel={() => {}}
	bar={false}
	testId="till-device"
>
	{#if readOnly && note}
		<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
		<div class="mb-6 split:hidden">{@render note()}</div>
	{/if}

	{#if page.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => page.retry()}
			testId="till-device-error"
			actionTestId="till-device-retry"
		/>
	{:else if page.view === 'loading' || !device}
		<div data-testid="till-device-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else}
		<div
			data-testid="till-device-body"
			data-station={device.id}
			data-office={page.office?.id}
			data-me={page.me || undefined}
			data-browser={device.browser || undefined}
			data-readonly={readOnly || undefined}
		>
			{#if page.failedLine}
				<!-- 🔴 D-W63-26 (`print.js` `err`, `.a-note.w-exp.q-notice`): the warm note of 122's «Περιμένει κωδικό». -->
				<div class="mb-6">
					<NoticeCard
						tone="warm"
						title={m.till_device_failed_title({}, options)}
						lines={[page.failedLine]}
						testId="till-device-failed"
					/>
				</div>
			{/if}

			<section data-testid="till-device-name">
				<div class="flex flex-row items-baseline justify-between gap-3">
					<h3 class={headingClass}>{m.doctor_my_about_name({}, options)}</h3>
					{#if !readOnly}
						{@render change('till-device-rename', () => page.openName())}
					{/if}
				</div>
				{@render value('till-device-name-value', device.name, page.nameLine)}
			</section>

			{#if page.officeShown && page.office}
				<section data-testid="till-device-office" class="mt-6">
					<div class="flex flex-row items-baseline justify-between gap-3">
						<h3 class={headingClass}>{m.doctor_hours_office({}, options)}</h3>
						{#if !readOnly && page.officeChangeable}
							{@render change('till-device-move', () => page.openOffice())}
						{/if}
					</div>
					{@render value(
						'till-device-office-value',
						page.office.title,
						m.till_device_office_lead({}, options)
					)}
				</section>
			{/if}

			<section data-testid="till-device-print" class="mt-6">
				<h3 class={headingClass}>{m.till_device_print({}, options)}</h3>
				{#each page.printRows as row (row.id)}
					{@render value('till-device-printer', row.label, row.line)}
				{/each}
				{#if page.printsShown}
					<!-- 🔴 D-W63-26 · U-301 (`.k-psw.q-tmsw`): a line over and under the switch, 122's «Ανοιχτό για πληρωμές». -->
					<div class="mt-4 border-y border-line">
						<SwitchCard
							title={m.till_device_prints({}, options)}
							line={page.printsLine}
							checked={page.printsOn}
							disabled={readOnly || page.switching}
							look="row"
							onChange={(next) => void page.togglePrints(next)}
							testId="till-device-prints"
						/>
					</div>
				{/if}
			</section>

			{#if page.cardLine}
				<section data-testid="till-device-card" class="mt-6">
					<h3 class={headingClass}>{m.till_device_card({}, options)}</h3>
					{@render value(
						'till-device-card-value',
						page.cardLine,
						m.till_device_card_line({}, options)
					)}
				</section>
			{/if}

			{#if page.webEcrChoices.length > 0}
				<!-- 🔴 D-W63-09 · U-292.1 (`print.js` `ecrSec`, 122's «Ιατρεία»): a box for each terminal of the office. -->
				<section data-testid="till-device-webecr" class="mt-6">
					<h3 id={ecrId} class={headingClass}>{m.till_terminals_webecr({}, options)}</h3>
					<div class="mt-2">
						<CheckRows
							labelledby={ecrId}
							values={page.webEcrShown}
							options={page.webEcrChoices.map((choice) => ({ ...choice, disabled: readOnly }))}
							onToggle={(value) => void page.toggleTerminal(value)}
							testId="till-device-webecr-rows"
						/>
					</div>
					<p data-testid="till-device-webecr-foot" class="mt-2 text-label-lg text-muted-foreground">
						{page.webEcrFoot}
					</p>
				</section>
			{/if}

			{#if page.removable}
				<!-- 🔴 U-255.1: underlined, in the colour of a deletion; U-255.2: the window first. -->
				<div class="mt-6">
					<TextButton
						label={m.till_device_remove({}, options)}
						tone="accent"
						underline
						textClass="text-body-md underline-offset-3"
						aria-haspopup="dialog"
						onclick={() => page.askRemove()}
						data-testid="till-device-remove"
					/>
				</div>
			{/if}
		</div>
	{/if}
</StepScreen>

{#if !readOnly}
	<Name {locale} {page} />
	<Office {locale} {page} />
	<Moveblock {locale} {page} />
	<Remove {locale} {page} />
{/if}
