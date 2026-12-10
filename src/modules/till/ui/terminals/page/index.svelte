<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ChoiceDialog, ChoicePicker } from '$shared/ui/templates/choice-picker';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import {
		isTillOfficeTakingCards,
		showsTillWorldline,
		tillCardStationLine,
		tillIrisChoices,
		tillIrisChosen,
		tillIrisRow,
		tillTerminalsLead,
		tillWebEcrLine,
		tillWebEcrName,
		tillWorldlineLine
	} from '$modules/till/lib/terminals';
	import Device from '../components/device.svelte';
	import Remove from '../components/remove.svelte';
	import Row from '../components/row.svelte';
	import Worldline from '../components/worldline.svelte';
	import { useTillTerminals, useTillWorldline } from '../hooks';
	import type { TillTerminalsProps } from '../types';

	let {
		locale,
		officeId,
		places,
		placesFailed,
		onRetryPlaces,
		readOnly,
		links,
		note,
		onWrite
	}: TillTerminalsProps = $props();

	const options = $derived({ locale });
	const page = useTillTerminals({
		locale: () => locale,
		officeId: () => officeId,
		places: () => places,
		placesFailed: () => placesFailed,
		readOnly: () => readOnly,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces(),
		onWrite: () => onWrite?.()
	});
	const worldline = useTillWorldline({
		locale: () => locale,
		stored: () => page.facts?.worldline.account ?? null,
		readOnly: () => readOnly,
		afterWrite: () => page.afterWrite(),
		onDone: () => page.close()
	});
	const title = $derived(tillSettingsSectionLabel('terminals', locale));
	const frame = $derived({
		backHref: links.settings,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-terminals-back'
	});
	const WAIT_ROWS = [0, 1, 2];
	const headingClass = 'text-body-lg font-semibold text-foreground';
	const noTill = $derived(page.view === 'no-till');
	const facts = $derived(page.facts);
	const taking = $derived(facts ? isTillOfficeTakingCards(facts, page.webEcr) : false);
	const iris = $derived(facts ? tillIrisRow(facts, locale) : null);
	const worldlineRow = $derived(facts ? tillWorldlineLine(facts, locale) : null);
	const irisOpen = $derived(page.sheet?.kind === 'iris');
	const worldlineOpen = $derived(page.sheet?.kind === 'worldline');

	function openWorldline() {
		worldline.start();
		page.openWorldline();
	}

	function closeWorldline() {
		if (worldline.pending) return;
		worldline.clear();
		page.close();
	}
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
		data-testid="till-terminals-to-offices"
	/>
{/snippet}

{#snippet count(value: number)}
	<span data-slot="till-terminals-count" class="ms-1 font-normal text-muted-foreground"
		>{value}</span
	>
{/snippet}

<!-- 🔴 Wave 6.2 · screen 121 «Τερματικά καρτών» (U-291; D-W62-28, 2C, 2D, 2E; `review/wave6/sale.js` `terminalsBody`, `tmSheet`;
     `121-terminals/shots/w-tm-1440.png`, `w-iris-1440.png`, `w-dev-1440.png`, `w-wl-1440.png`, `w-o2-1440.png`,
     `w-expired-1440.png`): the second section of the third group of «Ρυθμίσεις ταμείου» — 120's frame, a page WITHOUT a
     bar (every window saves by itself): below 950 with «‹» to the list, inside the tabs below 744; from 950 in the middle
     of the right column, no «‹» (U-217). The title and its line, 🔴 D-W62-01 the note of an ended licence, with two offices
     or more 102's box «Ιατρείο»; «Το ιατρείο δεν δέχεται ακόμη κάρτα» while nothing takes a card; «Συσκευές {ν}» (each
     opens its window: its facts, 🔴 U-255 its card's removal) and what sets a device's card; «Τερματικά WebECR {ν}» (🔴
     D-W62-38, the end of D-W62-2C: every time, each row the link of its page, «Νέο τερματικό WebECR» under them); «IRIS» (its choice);
     «Λογαριασμός Worldline» once a device holds a Worldline card or an account is there; the line of «Τρόποι πληρωμής»
     with its link. 🔴 D-W62-2E: no «Αυτή η συσκευή» on the web. 🔴 D-W62-1G: an office without a till — 102's note alone.
     Every word a text node (U-65.6); no colour under the pointer (U-100). -->
{#if page.view === 'failed'}
	<!-- A read without an answer: «Δοκιμάστε ξανά» is the way on; «‹» below 950, the list beside it from 950. -->
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-terminals-closed"
	>
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => page.retry()}
			testId="till-terminals-error"
			actionTestId="till-terminals-retry"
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
		testId="till-terminals-wait"
	>
		<div
			data-testid="till-terminals-loading"
			aria-busy="true"
			aria-label={title}
			class="grid gap-3"
		>
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		{title}
		subtitle={tillTerminalsLead(page.many, locale)}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-terminals"
	>
		<div
			data-testid="till-terminals-body"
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
					testId="till-terminals-office"
					dialogTestId="till-terminals-offices"
				/>
			{/if}
			{#if noTill}
				<!-- 🔴 D-W62-1G (102's `.a-note.plain.k-rnote`): an office without a till takes no card. -->
				<NoticeCard
					tone="neutral"
					title={m.till_series_no_till_title({}, options)}
					action={toOffices}
					testId="till-terminals-no-till"
					class="mt-4"
				/>
			{:else if facts}
				{#if !taking}
					<!-- 🔴 D-W62-28 (`sale.js` `.a-note.w-exp.q-notice`): nothing takes a card in this office yet. -->
					<NoticeCard
						tone="warm"
						title={m.till_terminals_no_cards_title({}, options)}
						lines={[m.till_terminals_no_cards_body({}, options)]}
						testId="till-terminals-none"
						class="mt-4"
					/>
				{/if}

				<section data-testid="till-terminals-devices" class="mt-5">
					<h3 class={headingClass}>
						{m.till_terminals_devices({}, options)}
						{@render count(facts.stations.length)}
					</h3>
					{#if facts.stations.length > 0}
						<ul data-testid="till-terminals-devices-list" class="mt-1">
							{#each facts.stations as station (station.id)}
								{@const line = tillCardStationLine(station, facts, locale)}
								<Row
									label={station.name}
									line={line.text}
									warned={line.warned}
									onPress={() => page.openDevice(station.id)}
									station={station.id}
									testId="till-terminals-device"
								/>
							{/each}
						</ul>
					{/if}
					<p
						data-testid="till-terminals-devices-foot"
						class="mt-2 text-label-lg text-muted-foreground"
					>
						{m.till_terminals_devices_foot({}, options)}
					</p>
				</section>

				<!-- 🔴 D-W62-38 (the end of D-W62-2C; `sale.js` `terminalsBody` `ecrs`, `w-o2-1440.png`): the office's WebECR
				     terminals — every time, «0» too — each the link of its page (screen 122), and «Νέο τερματικό WebECR» under
				     them (never with an ended licence). -->
				<section data-testid="till-terminals-webecr" class="mt-6">
					<h3 class={headingClass}>
						{m.till_terminals_webecr({}, options)}
						{@render count(page.webEcr.length)}
					</h3>
					<p class="mt-1 text-label-lg text-muted-foreground">
						{m.till_terminals_webecr_lead({}, options)}
					</p>
					{#if page.webEcr.length > 0}
						<ul data-testid="till-terminals-webecr-list" class="mt-1">
							{#each page.webEcr as terminal (terminal.id)}
								<Row
									label={tillWebEcrName(terminal, locale)}
									line={tillWebEcrLine(terminal, locale)}
									warned={terminal.state === 'waiting'}
									state={terminal.state}
									href={page.office ? links.webEcr(terminal.id, page.office.id) : undefined}
									testId="till-terminals-webecr-row"
								/>
							{/each}
						</ul>
					{/if}
					{#if !readOnly && page.office}
						<div class="mt-3">
							<Button
								tone="outline"
								hover={false}
								label={m.till_webecr_new({}, options)}
								href={links.newWebEcr(page.office.id)}
								textClass="text-body-md"
								data-testid="till-terminals-webecr-new"
							/>
						</div>
					{/if}
				</section>

				{#if iris}
					<section data-testid="till-terminals-iris" class="mt-6">
						<h3 class={headingClass}>{m.payments_method_iris({}, options)}</h3>
						<ul class="mt-1">
							<Row
								label={iris.title}
								line={iris.line}
								onPress={() => page.openIris()}
								disabled={readOnly || facts.iris.options.length === 0 || page.savingIris}
								testId="till-terminals-iris-row"
							/>
						</ul>
					</section>
				{/if}

				{#if showsTillWorldline(facts) && worldlineRow}
					<section data-testid="till-terminals-worldline" class="mt-6">
						<h3 class={headingClass}>{m.till_terminals_worldline({}, options)}</h3>
						<ul class="mt-1">
							<Row
								label={m.till_terminals_worldline_row({}, options)}
								line={worldlineRow.text}
								warned={worldlineRow.missing}
								onPress={() => openWorldline()}
								testId="till-terminals-worldline-row"
							/>
						</ul>
					</section>
				{/if}

				<div data-testid="till-terminals-foot" class="mt-4 border-t border-line pt-4">
					<p class="text-body-sm text-muted-foreground">{m.till_terminals_foot({}, options)}</p>
					{#if page.office}
						<div class="mt-2">
							<TextButton
								label={m.till_settings_pay({}, options)}
								tone="foreground"
								underline
								textClass="text-body-md"
								href={links.pay(page.office.id)}
								data-testid="till-terminals-pay"
							/>
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</StepScreen>
{/if}

<Device
	{locale}
	station={page.sheet?.kind === 'device' ? page.sheetStation : null}
	{readOnly}
	onRemove={() => page.askRemove()}
	onClose={() => page.close()}
/>
<Remove
	{locale}
	station={page.sheet?.kind === 'remove' ? page.sheetStation : null}
	busy={page.removing}
	onConfirm={() => void page.remove()}
	onClose={() => page.close()}
/>
{#if facts}
	<ChoiceDialog
		bind:open={() => irisOpen, (next) => !next && page.close()}
		title={m.till_terminals_iris_title({}, options)}
		lead={m.till_terminals_iris_lead({}, options)}
		note={m.till_terminals_iris_remote_note({}, options)}
		value={tillIrisChosen(facts)}
		options={tillIrisChoices(facts, page.webEcr, locale)}
		closeLabel={m.booking_close({}, options)}
		onPick={(value) => void page.pickIris(value)}
		testId="till-terminals-iris-dialog"
	/>
{/if}
<Worldline
	{locale}
	open={worldlineOpen}
	form={worldline}
	storedLogin={facts?.worldline.account?.login ?? null}
	{readOnly}
	onClose={() => closeWorldline()}
/>
