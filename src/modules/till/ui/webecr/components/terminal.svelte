<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { FactRow } from '$shared/ui/molecules/fact-row';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import { tillWebEcrBankLine, tillWebEcrOpenLine } from '$modules/till/lib/webecr';
	import { useTillWebEcrTerminal } from '../hooks';
	import type { TillWebEcrLinks } from '../types';
	import Name from './name.svelte';
	import Remove from './remove.svelte';

	let {
		locale,
		terminalId,
		officeId,
		places,
		readOnly,
		links,
		note,
		onWrite
	}: {
		locale: SupportedLocale;
		terminalId: string;
		officeId: string | null;
		places: readonly TillOfficePlace[] | null;
		readOnly: boolean;
		links: TillWebEcrLinks;
		note?: Snippet;
		onWrite?: () => void;
	} = $props();

	const options = $derived({ locale });
	const page = useTillWebEcrTerminal({
		locale: () => locale,
		terminalId: () => terminalId,
		officeId: () => officeId,
		places: () => places,
		readOnly: () => readOnly,
		links: () => links,
		onWrite: () => onWrite?.()
	});
	const terminal = $derived(page.terminal);
	const officesId = useId(undefined, 'till-webecr-offices');
	const frame = $derived({
		eyebrow: m.till_terminals_webecr_option({}, options),
		title: page.title || m.till_terminals_webecr_option({}, options),
		subtitle: terminal ? tillWebEcrBankLine(terminal.acquirer, terminal.tid, locale) : undefined,
		backHref: page.backHref,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217 · U-243.1 · D-W62-38: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-webecr-terminal-back'
	});
	const headingClass = 'mb-1 text-label-lg font-semibold text-muted-foreground';
	const WAIT_ROWS = [0, 1, 2];
</script>

{#snippet activate()}
	<!-- 🔴 D-W62-38 (`sale.js` `q-tmecract`): Step 2 of a terminal that waits. -->
	<Button
		tone="contrast"
		bordered={false}
		hover={false}
		label={m.till_webecr_activate({}, options)}
		href={links.activate(terminalId, officeId)}
		textClass="text-body-md"
		data-testid="till-webecr-terminal-activate"
	/>
{/snippet}

<!-- 🔴 Wave 6.2 · screen 122, the terminal's page (U-292, U-255; D-W62-32 … 35, 38; `review/wave6/sale.js` `tmEcrPage`;
     `122-webecr/shots/w-view-1440.png`, `w-wait-1440.png`, `m-view.png`, `m-off.png`, `m-wait.png`, `m-two.png`,
     `m-lastoff.png`, `m-expired.png`): below 950 a page with «‹» to 121 (below 744 inside the tabs, as 121), from 950 in the
     place of 121 beside the list, no «‹» (U-243.1). «Τερματικό WebECR», its name, «{τράπεζα} · TID {TID}»; while it waits
     «Περιμένει κωδικό ενεργοποίησης» with «Ενεργοποίηση» and «Διόρθωση τράπεζας ή TID», else «Ανοιχτό για πληρωμές» with its
     line and «Στην τράπεζα» (the merchant the bank names, the terminal); «Όνομα» with «Αλλαγή»; «Ιατρεία» (two or more:
     107 / 119's boxes, the last one never leaves); «Αφαίρεση τερματικού» underlined (U-255). No bar: each control saves by
     itself. 🔴 D-W62-01: an ended licence reads only. Every word a text node (U-65.6); no colour under the pointer
     (U-100). -->
<StepScreen
	{...frame}
	cancelLabel={null}
	saveLabel={null}
	onCancel={() => {}}
	bar={false}
	testId="till-webecr-terminal"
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
			testId="till-webecr-terminal-error"
			actionTestId="till-webecr-terminal-retry"
		/>
	{:else if page.view === 'loading' || !terminal}
		<div data-testid="till-webecr-terminal-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else}
		<div
			data-testid="till-webecr-terminal-body"
			data-state={terminal.state}
			data-readonly={readOnly || undefined}
		>
			{#if terminal.state === 'waiting'}
				<!-- 🔴 D-W62-38 (`.a-note.w-exp.q-notice`): it waits for its code — not in «Πληρωμή» yet. -->
				<NoticeCard
					tone="warm"
					title={m.till_webecr_waiting_title({}, options)}
					lines={[m.till_webecr_waiting_body({}, options)]}
					action={readOnly ? undefined : activate}
					testId="till-webecr-terminal-waiting"
				/>
				{#if !readOnly}
					<div class="mt-3">
						<TextButton
							label={m.till_webecr_correct_link({}, options)}
							tone="foreground"
							underline
							href={links.correct(terminalId, officeId)}
							textClass="text-body-sm font-semibold"
							data-testid="till-webecr-terminal-correct"
						/>
					</div>
				{/if}
			{:else}
				<!-- 🔴 D-W62-38 (`.k-psw.q-tmsw`): a line over and under the switch, its title and what it means now. -->
				<div class="border-y border-line">
					<SwitchCard
						title={m.till_webecr_open({}, options)}
						line={tillWebEcrOpenLine(terminal, locale)}
						checked={terminal.state === 'active'}
						disabled={readOnly || page.switching}
						look="row"
						onChange={(next) => void page.toggleOpen(next)}
						testId="till-webecr-terminal-open"
					/>
				</div>
				<section data-testid="till-webecr-terminal-bank" class="mt-6">
					<h3 class={headingClass}>{m.till_webecr_at_bank({}, options)}</h3>
					<div class="[&>[data-slot=fact-row]:first-child]:border-t-0">
						{#if terminal.merchant}
							<FactRow
								row="merchant"
								label={m.till_webecr_merchant({}, options)}
								values={[terminal.merchant]}
								testId="till-webecr-terminal-merchant"
							/>
						{/if}
						<FactRow
							row="terminal"
							label={m.till_webecr_terminal({}, options)}
							values={[tillWebEcrBankLine(terminal.acquirer, terminal.tid, locale)]}
							testId="till-webecr-terminal-device"
						/>
					</div>
				</section>
			{/if}

			<section data-testid="till-webecr-terminal-name" class="mt-6">
				<div class="flex flex-row items-baseline justify-between gap-3">
					<h3 class={headingClass}>{m.doctor_my_about_name({}, options)}</h3>
					{#if !readOnly}
						<TextButton
							label={m.doctor_insurers_change({}, options)}
							tone="foreground"
							underline
							onclick={() => page.openName()}
							textClass="text-body-sm font-semibold"
							aria-haspopup="dialog"
							data-testid="till-webecr-terminal-rename"
						/>
					{/if}
				</div>
				<div class="[&>[data-slot=fact-row]:first-child]:border-t-0">
					<FactRow
						row="payment"
						label={m.till_webecr_in_payment({}, options)}
						values={[page.title]}
						testId="till-webecr-terminal-payment-name"
					/>
				</div>
			</section>

			{#if page.officeChoices.length > 1}
				<!-- 🔴 D-W62-3A · D-W62-33 (`sale.js` `where`, `m-two.png`, `m-lastoff.png`): 107 / 119's boxes; the last one
				     never leaves (its line, nothing sent). -->
				<section data-testid="till-webecr-terminal-offices" class="mt-6">
					<h3 id={officesId} class={headingClass}>{m.till_webecr_offices({}, options)}</h3>
					<div class="mt-2">
						<CheckRows
							labelledby={officesId}
							values={page.linked}
							options={page.officeChoices.map((choice) => ({ ...choice, disabled: readOnly }))}
							onToggle={(value) => void page.toggleOffice(value)}
							testId="till-webecr-terminal-office-rows"
						/>
					</div>
					{#if page.lastOffice}
						<p
							role="alert"
							data-testid="till-webecr-terminal-last-office"
							class="mt-2 text-label-lg font-medium text-danger-text"
						>
							{m.till_webecr_last_office({}, options)}
						</p>
					{/if}
					<p class="mt-2 text-label-lg text-muted-foreground">
						{m.till_webecr_offices_foot({}, options)}
					</p>
				</section>
			{/if}

			{#if !readOnly}
				<!-- 🔴 U-255.1: underlined, in the colour of a deletion; U-255.2: the window first. -->
				<div class="mt-6">
					<TextButton
						label={m.till_webecr_remove({}, options)}
						tone="accent"
						underline
						textClass="text-body-md underline-offset-3"
						aria-haspopup="dialog"
						onclick={() => page.askRemove()}
						data-testid="till-webecr-terminal-remove"
					/>
				</div>
			{/if}
		</div>
	{/if}
</StepScreen>

{#if !readOnly}
	<Name {locale} {page} />
	<Remove {locale} {page} />
{/if}
