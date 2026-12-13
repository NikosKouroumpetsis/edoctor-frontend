<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { ChoicePicker } from '$shared/ui/templates/choice-picker';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { tillDevicesLead } from '$modules/till/lib/devices';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import List from '../components/list.svelte';
	import { useTillDevices } from '../hooks';
	import type { TillDevicesProps } from '../types';

	let {
		locale,
		officeId,
		places,
		placesFailed,
		onRetryPlaces,
		readOnly,
		links,
		note
	}: TillDevicesProps = $props();

	const options = $derived({ locale });
	const page = useTillDevices({
		locale: () => locale,
		officeId: () => officeId,
		places: () => places,
		placesFailed: () => placesFailed,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces()
	});
	const title = $derived(tillSettingsSectionLabel('devices', locale));
	const frame = $derived({
		backHref: links.settings,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-devices-back'
	});
	const WAIT_ROWS = [0, 1, 2];
	const noTill = $derived(page.view === 'no-till');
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
		data-testid="till-devices-to-offices"
	/>
{/snippet}

<!-- 🔴 Wave 6.3 · screen 124 «Συσκευές και εκτυπωτές» (U-300; D-W63-11 … 15; `review/wave6/print.js` `devicesBody`,
     `print.css` `.y-dv`; `124-devices/shots/w-*.png`): the first section of the fourth group of «Ρυθμίσεις ταμείου» — 121's
     frame and language, a page WITHOUT a bar (it changes nothing): below 950 with «‹» to the list, inside the tabs below 744;
     from 950 in the middle of the right column, no «‹» (U-217). The title and its line, 🔴 D-W63-15 the note of an ended
     licence (everything reads, nothing changes), with two offices or more 102's box «Ιατρείο»; «Αυτός ο υπολογιστής» (on a
     phone or a tablet «Αυτός ο browser», U-301.1) first, alone; «Άλλες συσκευές {ν}»; the note at the end. 🔴 D-W63-25: a
     registered device's row opens its page (125, «›»); no «Σύνδεση εκτυπωτή» on the web (126 is the application's). 🔴 D-W62-1G: an office without
     a till — 102's note alone. Every word a text node (U-65.6); no colour under the pointer (U-100). -->
{#if page.view === 'failed'}
	<!-- A read without an answer: «Δοκιμάστε ξανά» is the way on; «‹» below 950, the list beside it from 950. -->
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-devices-closed"
	>
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => page.retry()}
			testId="till-devices-error"
			actionTestId="till-devices-retry"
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
		testId="till-devices-wait"
	>
		<div data-testid="till-devices-loading" aria-busy="true" aria-label={title} class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		{title}
		subtitle={tillDevicesLead(page.many, locale)}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-devices"
	>
		<div
			data-testid="till-devices-body"
			data-office={page.office?.id}
			data-readonly={readOnly || undefined}
			data-no-till={noTill || undefined}
		>
			{#if readOnly && note}
				<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
				<div class="mb-6 split:hidden">{@render note()}</div>
			{/if}
			{#if page.many && page.office}
				<!-- 🔴 D-W62-1G: 102's box and its window — every office, the one shown chosen. -->
				<ChoicePicker
					label={m.doctor_hours_office({}, options)}
					value={page.office.id}
					options={page.officeChoices}
					closeLabel={m.booking_close({}, options)}
					icon={clinic}
					onPick={(id) => page.pickOffice(id)}
					testId="till-devices-office"
					dialogTestId="till-devices-offices"
				/>
			{/if}
			{#if noTill}
				<!-- 🔴 D-W62-1G (102's `.a-note.plain.k-rnote`): an office without a till has no device that issues receipts. -->
				<NoticeCard
					tone="neutral"
					title={m.till_series_no_till_title({}, options)}
					action={toOffices}
					testId="till-devices-no-till"
					class="mt-4"
				/>
			{:else if page.model}
				<List
					{locale}
					meTitle={page.meTitle}
					model={page.model}
					meHref={page.meHref}
					hrefOf={(id) => page.deviceHref(id)}
				/>

				<div data-testid="till-devices-foot" class="mt-4 border-t border-line pt-4">
					<p class="text-body-sm text-muted-foreground">{m.till_devices_foot({}, options)}</p>
				</div>
			{/if}
		</div>
	</StepScreen>
{/if}
