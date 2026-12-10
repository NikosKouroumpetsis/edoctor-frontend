<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ChoicePicker } from '$shared/ui/templates/choice-picker';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		tillPayMethodLabel,
		tillPayMethodLineText,
		tillPayMethodWebEcrNames,
		type TillPayMethodKind
	} from '$modules/till/lib/pay-methods';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import Row from '../components/row.svelte';
	import { useTillPayMethods } from '../hooks';
	import type { TillPayMethodsProps } from '../types';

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
	}: TillPayMethodsProps = $props();

	const options = $derived({ locale });
	const pay = useTillPayMethods({
		locale: () => locale,
		officeId: () => officeId,
		places: () => places,
		placesFailed: () => placesFailed,
		readOnly: () => readOnly,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces(),
		onWrite: () => onWrite?.()
	});
	const title = $derived(tillSettingsSectionLabel('pay', locale));
	// 🔴 D-W62-3C: each WebECR terminal by the doctor's name, else «Τερματικό {TID}».
	const webEcrNames = $derived(tillPayMethodWebEcrNames(pay.webEcrTerminals, locale));
	const lead = $derived(
		pay.many
			? `${m.till_pay_methods_lead_many({}, options)} ${m.till_pay_methods_lead({}, options)}`
			: m.till_pay_methods_lead({}, options)
	);
	const frame = $derived({
		backHref: links.settings,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-pay-methods-back'
	});
	const WAIT_ROWS = [0, 1, 2];
	const headingClass = 'text-body-lg font-semibold text-foreground';
	// 🔴 D-W62-1G: an office without a till — 102's note alone, no lists, no bar.
	const noTill = $derived(pay.view === 'no-till');

	function lineOf(kind: TillPayMethodKind): string | null {
		const line = pay.lines.find((entry) => entry.kind === kind);
		return line ? tillPayMethodLineText(line, webEcrNames, locale, pay.devices) : null;
	}

	function ready(kind: TillPayMethodKind): boolean {
		return pay.lines.some((entry) => entry.kind === kind && entry.ready);
	}

	/** 🔴 D-W62-2D (`sale.js` `q-pmlink`): «Τερματικά καρτών» under a card / IRIS without a terminal — never read-only. */
	function terminalsLink(kind: TillPayMethodKind): { label: string; href: string } | null {
		if (readOnly || !pay.office || (kind !== 'pos' && kind !== 'iris') || ready(kind)) return null;
		return {
			label: tillSettingsSectionLabel('terminals', locale),
			href: links.terminals(pay.office.id)
		};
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
		data-testid="till-pay-methods-to-offices"
	/>
{/snippet}

{#snippet toTerminals()}
	<!-- 🔴 D-W62-2D (`sale.js` `payMethodsBody` `setup`): the note's way on — «Τερματικά καρτών» with this office. -->
	{#if pay.office}
		<Button
			tone="outline"
			radius="full"
			hover={false}
			label={tillSettingsSectionLabel('terminals', locale)}
			href={links.terminals(pay.office.id)}
			textClass="text-body-md"
			data-testid="till-pay-methods-to-terminals"
		/>
	{/if}
{/snippet}

{#snippet count(value: number)}
	<span data-slot="till-pay-methods-count" class="ms-1 font-normal text-muted-foreground"
		>{value}</span
	>
{/snippet}

<!-- 🔴 Wave 6.2 · screen 120 «Τρόποι πληρωμής» (U-290, U-289; D-W62-14 … 18; `review/wave6/sale.js` `payMethodsBody`, `pmSheet`,
     `sale.css` `.q-pm*`, `.q-notice`; `120-pay-methods/shots/w-pay-1440.png`, `w-sort-1440.png`, `w-o2-1440.png`,
     `w-dirty-1440.png`, `w-setup-1440.png`, `w-expired-1440.png`): the section of the third group of «Ρυθμίσεις ταμείου» —
     99's frame, a PAGE with «Άκυρο · Αποθήκευση» (below 950 with «‹» to the list, below 744 over the tabs; from 950 in the
     middle of the right column, no «‹», U-217), both muted while nothing changed. The title and its line, 🔴 D-W62-01 the
     note of an ended licence, with two offices or more the box «Ιατρείο» (102's, its window saying what a change not saved
     costs), the note «Η «Πληρωμή» δεν έχει κανέναν τρόπο σε αυτό το ιατρείο» when nothing works (🔴 D-W62-2D with its
     button «Τερματικά καρτών», never read-only), «Στην πληρωμή {ν}» numbered with «Αλλαγή σειράς» ⇄ «Τέλος», «Δεν φαίνονται {ν}» with their switches, and
     the line of what the order means; 🔴 D-W62-2D: a card / IRIS without a terminal links «Τερματικά καρτών» (screen 121)
     and the line of «Κάρτα» names the devices. 🔴 D-W62-1G: the box is 102's (every office, «χωρίς ταμείο»); an office without a
     till shows 102's note «Αυτό το ιατρείο δεν έχει ταμείο» — its title alone (its line speaks of series) — with
     «Έδρα και ιατρεία», and nothing else: no lists, no bar. Every word a text node (U-65.6); no colour under the pointer
     (U-100). -->
{#if pay.view === 'failed'}
	<!-- A read without an answer: «Δοκιμάστε ξανά» is the way on; «‹» below 950, the list beside it from 950. -->
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-pay-methods-closed"
	>
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => pay.retry()}
			testId="till-pay-methods-error"
			actionTestId="till-pay-methods-retry"
		/>
	</StepScreen>
{:else if pay.view === 'loading'}
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-pay-methods-wait"
	>
		<div
			data-testid="till-pay-methods-loading"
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
		subtitle={lead}
		cancelLabel={m.doctor_photos_cancel({}, options)}
		saveLabel={m.doctor_photos_save({}, options)}
		saveDisabled={!pay.changed}
		cancelDisabled={!pay.changed}
		saveLoading={pay.saving}
		bar={!readOnly && !noTill}
		onCancel={() => pay.cancel()}
		onSave={() => void pay.save()}
		testId="till-pay-methods"
		cancelTestId="till-pay-methods-cancel"
		saveTestId="till-pay-methods-save"
	>
		<div
			data-testid="till-pay-methods-body"
			data-office={pay.office?.id}
			data-readonly={readOnly || undefined}
			data-sorting={pay.sorting || undefined}
			data-no-till={noTill || undefined}
		>
			{#if readOnly && note}
				<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
				<div class="mb-6 split:hidden">{@render note()}</div>
			{/if}
			{#if pay.many && pay.office}
				<!-- 🔴 D-W62-14: 102's box and its window — the offices of a till, the one shown chosen. -->
				<ChoicePicker
					label={m.doctor_hours_office({}, options)}
					value={pay.office.id}
					options={pay.officeChoices}
					closeLabel={m.booking_close({}, options)}
					icon={clinic}
					note={pay.changed ? m.till_pay_methods_office_lost({}, options) : undefined}
					onPick={(id) => pay.pickOffice(id)}
					testId="till-pay-methods-office"
					dialogTestId="till-pay-methods-offices"
				/>
			{/if}
			{#if noTill}
				<!-- 🔴 D-W62-1G (102's `.a-note.plain.k-rnote`): an office without a till has no «Πληρωμή». -->
				<NoticeCard
					tone="neutral"
					title={m.till_series_no_till_title({}, options)}
					action={toOffices}
					testId="till-pay-methods-no-till"
					class="mt-4"
				/>
			{:else if pay.shown.length === 0}
				<!-- 🔴 D-W62-14 (`sale.js` `.a-note.w-exp.q-notice`): nothing works in this office (the server's «λείπει»). -->
				<NoticeCard
					tone="warm"
					title={m.till_pay_methods_none_title({}, options)}
					lines={[m.till_pay_methods_none_body({}, options)]}
					action={readOnly ? undefined : toTerminals}
					testId="till-pay-methods-none"
					class="mt-4"
				/>
			{:else}
				<div
					data-testid="till-pay-methods-shown"
					class="mt-5 flex flex-row flex-wrap items-center justify-between gap-x-4"
				>
					<h3 class={headingClass}>
						{m.till_pay_methods_shown({}, options)}
						{@render count(pay.shown.length)}
					</h3>
					{#if pay.shown.length > 1 && !readOnly}
						<TextButton
							label={pay.sorting
								? m.till_pay_methods_sort_done({}, options)
								: m.till_pay_methods_sort({}, options)}
							tone="foreground"
							underline
							textClass="text-body-md"
							aria-pressed={pay.sorting}
							onclick={() => pay.toggleSorting()}
							data-testid="till-pay-methods-sort"
						/>
					{/if}
				</div>
				<ul data-testid="till-pay-methods-shown-list" class="mt-1">
					{#each pay.shown as kind, index (kind)}
						<Row
							{kind}
							label={tillPayMethodLabel(kind, locale)}
							line={lineOf(kind)}
							place={index + 1}
							on
							locked={readOnly}
							arrows={pay.sorting}
							first={index === 0}
							last={index === pay.shown.length - 1}
							upLabel={m.till_pay_methods_up({}, options)}
							downLabel={m.till_pay_methods_down({}, options)}
							onToggle={() => pay.toggle(kind)}
							onMove={(by) => pay.move(kind, by)}
						/>
					{/each}
				</ul>
			{/if}
			{#if pay.refused && !noTill}
				<p
					role="alert"
					data-testid="till-pay-methods-last"
					class="mt-2 text-label-lg font-medium text-danger-text"
				>
					{m.till_pay_methods_last({}, options)}
				</p>
			{/if}
			{#if pay.hidden.length > 0 && !noTill}
				<h3 data-testid="till-pay-methods-hidden" class={['mt-6', headingClass]}>
					{m.till_pay_methods_hidden({}, options)}
					{@render count(pay.hidden.length)}
				</h3>
				<ul data-testid="till-pay-methods-hidden-list" class="mt-1">
					{#each pay.hidden as kind (kind)}
						<Row
							{kind}
							label={tillPayMethodLabel(kind, locale)}
							line={lineOf(kind)}
							place={null}
							on={false}
							locked={readOnly || !ready(kind)}
							arrows={false}
							first={false}
							last={false}
							upLabel={m.till_pay_methods_up({}, options)}
							downLabel={m.till_pay_methods_down({}, options)}
							onToggle={() => pay.toggle(kind)}
							onMove={() => {}}
							link={terminalsLink(kind)}
						/>
					{/each}
				</ul>
			{/if}
			{#if !noTill}
				<p
					data-testid="till-pay-methods-foot"
					class="mt-4 border-t border-line pt-4 text-body-sm text-muted-foreground"
				>
					{m.till_pay_methods_foot({}, options)}
				</p>
			{/if}
		</div>
	</StepScreen>
{/if}
