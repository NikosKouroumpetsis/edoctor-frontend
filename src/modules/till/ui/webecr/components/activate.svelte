<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { TILL_WEBECR_CODE_MAX_LENGTH } from '$modules/till/config';
	import { tillWebEcrCodeTyped } from '$modules/till/lib/webecr';
	import { useTillWebEcrActivate } from '../hooks';
	import type { TillWebEcrLinks } from '../types';

	let {
		locale,
		terminalId,
		officeId,
		stepTwo,
		readOnly,
		links,
		onLeave,
		onWrite
	}: {
		locale: SupportedLocale;
		terminalId: string;
		officeId: string | null;
		/** Right after Step 1: «Βήμα 2 από 2 · …». */
		stepTwo: boolean;
		readOnly: boolean;
		links: TillWebEcrLinks;
		onLeave?: () => void;
		onWrite?: () => void;
	} = $props();

	const options = $derived({ locale });
	const form = useTillWebEcrActivate({
		locale: () => locale,
		terminalId: () => terminalId,
		officeId: () => officeId,
		stepTwo: () => stepTwo,
		readOnly: () => readOnly,
		links: () => links,
		onLeave: () => onLeave?.(),
		onWrite: () => onWrite?.()
	});
	const frame = $derived({
		eyebrow: form.eyebrow || undefined,
		title: m.till_webecr_activate({}, options),
		subtitle: m.till_webecr_activate_lead({}, options),
		backHref: links.terminal(terminalId, officeId),
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217 · U-243.1 · D-W62-38: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-webecr-activate-back'
	});
	const WAIT_ROWS = [0, 1];

	/** The field keeps only what it holds (a control character typed or pasted leaves nothing behind). */
	function keepTyped(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillWebEcrCodeTyped(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}
</script>

{#snippet correct()}
	<!-- 🔴 D-W62-31 (`sale.js` `q-tmecredit`): «Διόρθωση στοιχείων» of the bank and the TID. -->
	<Button
		tone="outline"
		hover={false}
		label={m.till_webecr_correct({}, options)}
		href={links.correct(terminalId, officeId)}
		textClass="text-body-md"
		data-testid="till-webecr-activate-correct"
	/>
{/snippet}

<!-- 🔴 Wave 6.2 · screen 122, Step 2 «Ενεργοποίηση» (U-292; D-W62-37, 38, 39; `review/wave6/sale.js` `tmEcrPage` code;
     `122-webecr/shots/w-code-1440.png`, `m-code.png`, `m-codebad.png`, `m-codenf.png`, `m-codedown.png`,
     `m-codedisabled.png`): below 950 a page over the tabs with «‹» to the terminal's page (below 744), from 950 in the place
     of 121 beside the list, no «‹» (U-243.1). «Βήμα 2 από 2 · {όνομα} · {τράπεζα} · TID {TID}» right after Step 1 (else
     without the step), «Ενεργοποίηση» and what to ask the terminal; the bank's answer over the field (`.a-note`): «Η
     τράπεζα δεν βρίσκει τερματικό με TID …» with «Διόρθωση στοιχείων», «Η τράπεζα δεν απάντησε» (plain: the code stays),
     «Η τράπεζα έχει κλειστό αυτό το τερματικό»; «Κωδικός ενεργοποίησης» (🔴 D-W62-39: in the form's runes only, never
     remembered by the browser) with «Όπως τον τύπωσε το τερματικό.» or its problem; the line of what it means; «Αργότερα ·
     Ενεργοποίηση» at the bottom (105's bar). Every word a text node (U-65.6); no colour under the pointer (U-100). -->
<StepScreen
	{...frame}
	cancelLabel={m.appointments_list_later({}, options)}
	saveLabel={m.till_webecr_activate({}, options)}
	saveLoading={form.pending}
	cancelDisabled={form.pending}
	bar={!readOnly && form.view === 'form'}
	onCancel={() => form.later()}
	onSave={() => void form.activate()}
	testId="till-webecr-activate"
	cancelTestId="till-webecr-activate-later"
	saveTestId="till-webecr-activate-save"
>
	{#if form.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => form.retry()}
			testId="till-webecr-activate-error"
			actionTestId="till-webecr-activate-retry"
		/>
	{:else if form.view === 'loading'}
		<div data-testid="till-webecr-activate-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else}
		{#if form.note}
			<NoticeCard
				tone={form.note.kind === 'no-answer' ? 'neutral' : 'warm'}
				title={form.note.title}
				lines={[form.note.body]}
				role="status"
				action={form.note.kind === 'not-found' && !readOnly ? correct : undefined}
				testId="till-webecr-activate-note"
				class="mb-4"
			/>
		{/if}
		<div data-testid="till-webecr-activate-field" data-kind={form.note?.kind}>
			<TextField
				label={m.till_webecr_code({}, options)}
				size="lg"
				autocomplete="one-time-code"
				autocapitalize="characters"
				spellcheck={false}
				maxlength={TILL_WEBECR_CODE_MAX_LENGTH}
				readonly={readOnly || form.pending}
				error={form.codeError ?? undefined}
				helperText={m.till_webecr_code_help({}, options)}
				inputClass="read-only:text-muted-foreground"
				bind:value={() => form.code, (next: string) => form.type(next)}
				oninput={keepTyped}
				data-testid="till-webecr-code"
			/>
		</div>
		<p data-testid="till-webecr-activate-foot" class="mt-3 text-label-lg text-muted-foreground">
			{m.till_webecr_activate_foot({}, options)}
		</p>
	{/if}
</StepScreen>
