<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { TILL_WEBECR_NAME_MAX_LENGTH, TILL_WEBECR_TID_MAX_LENGTH } from '$modules/till/config';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import {
		tillWebEcrNameTyped,
		tillWebEcrTidTyped,
		tillWebEcrTitle
	} from '$modules/till/lib/webecr';
	import { useTillWebEcrDetails } from '../hooks';
	import type { TillWebEcrLinks } from '../types';
	import Bank from './bank.svelte';

	let {
		locale,
		terminalId,
		officeId,
		places,
		placesFailed,
		onRetryPlaces,
		readOnly,
		links,
		onMade,
		onWrite
	}: {
		locale: SupportedLocale;
		/** The terminal it corrects; `null` «Νέο τερματικό WebECR». */
		terminalId: string | null;
		officeId: string | null;
		places: readonly TillOfficePlace[] | null;
		placesFailed: boolean;
		onRetryPlaces: () => void;
		readOnly: boolean;
		links: TillWebEcrLinks;
		onMade?: (terminalId: string) => void;
		onWrite?: () => void;
	} = $props();

	const options = $derived({ locale });
	const form = useTillWebEcrDetails({
		locale: () => locale,
		terminalId: () => terminalId,
		officeId: () => officeId,
		places: () => places,
		placesFailed: () => placesFailed,
		readOnly: () => readOnly,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces(),
		onMade: (id) => onMade?.(id),
		onWrite: () => onWrite?.()
	});
	const isNew = $derived(terminalId === null);
	const frame = $derived({
		// 🔴 D-W62-38 (`sale.js` `tmEcrPage` `.w-ofeye`): «Βήμα 1 από 2», or the terminal's name over «Διόρθωση στοιχείων».
		eyebrow: isNew
			? m.till_webecr_step_one({}, options)
			: form.terminal
				? tillWebEcrTitle(form.terminal, locale)
				: undefined,
		title: isNew ? m.till_webecr_new({}, options) : m.till_webecr_correct({}, options),
		subtitle: isNew ? m.till_webecr_new_lead({}, options) : m.till_webecr_correct_lead({}, options),
		backHref:
			terminalId === null ? links.terminals(officeId) : links.activate(terminalId, officeId),
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217 · U-243.1 · D-W62-38: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-webecr-details-back'
	});
	const WAIT_ROWS = [0, 1, 2];

	/** The field keeps only what it holds (a control character typed or pasted leaves nothing behind). */
	function keepTyped(keep: (raw: string) => string) {
		return (event: Event & { currentTarget: HTMLInputElement }) => {
			const kept = keep(event.currentTarget.value);
			if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
		};
	}
</script>

{#snippet toOffices()}
	<Button
		tone="outline"
		radius="full"
		hover={false}
		label={m.till_settings_offices({}, options)}
		href={links.offices}
		textClass="text-body-md"
		data-testid="till-webecr-details-to-offices"
	/>
{/snippet}

<!-- 🔴 Wave 6.2 · screen 122, Step 1 «Νέο τερματικό WebECR» and «Διόρθωση στοιχείων» (U-292; D-W62-30, 31, 32, 38, 3A;
     `review/wave6/sale.js` `tmEcrPage` new / edit; `122-webecr/shots/w-new-1440.png`, `m-new.png`, `m-newerr.png`,
     `m-newdup.png`, `m-edit.png`): the 5.3 form — below 950 a page over the tabs with «‹» (below 744), from 950 in the place
     of 121 beside the list, no «‹» (U-243.1). «Βήμα 1 από 2» (or the terminal's name), the title and its line; «Τράπεζα του
     τερματικού»; «TID τράπεζας» with its help; for a new one «Όνομα · προαιρετικά» and «Ιατρείο: {ιατρείο}. …»; «Άκυρο ·
     Συνέχεια» / «Άκυρο · Αποθήκευση» at the bottom (105's bar). Under a field its problem or its help, never both. Every
     value a text node or an input's value (U-65.6); no colour under the pointer (U-100). -->
<StepScreen
	{...frame}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={isNew ? m.doctor_new_office_continue({}, options) : m.doctor_photos_save({}, options)}
	saveDisabled={!form.changed}
	saveLoading={form.saving}
	bar={!readOnly && form.view === 'form'}
	onCancel={() => form.cancel()}
	onSave={() => void form.save()}
	testId="till-webecr-details"
	cancelTestId="till-webecr-details-cancel"
	saveTestId="till-webecr-details-save"
>
	{#if form.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => form.retry()}
			testId="till-webecr-details-error"
			actionTestId="till-webecr-details-retry"
		/>
	{:else if form.view === 'loading'}
		<div data-testid="till-webecr-details-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else if form.view === 'no-till'}
		<!-- 🔴 D-W62-1G (102's note): an office without a till takes no terminal. -->
		<NoticeCard
			tone="neutral"
			title={m.till_series_no_till_title({}, options)}
			action={toOffices}
			testId="till-webecr-details-no-till"
		/>
	{:else}
		<div
			data-testid="till-webecr-details-fields"
			data-mode={isNew ? 'new' : 'correct'}
			class="flex flex-col gap-4"
		>
			<Bank
				{locale}
				value={form.bank}
				name={form.bankName}
				options={form.bankChoices}
				open={form.picking}
				error={form.bankError}
				onOpen={(next) => form.openBanks(next)}
				onPick={(value) => form.pickBank(value)}
			/>
			<TextField
				label={m.till_webecr_tid({}, options)}
				size="lg"
				autocomplete="off"
				spellcheck={false}
				autocapitalize="characters"
				maxlength={TILL_WEBECR_TID_MAX_LENGTH}
				error={form.tidError ?? undefined}
				helperText={m.till_webecr_tid_help({}, options)}
				bind:value={() => form.tid, (next: string) => form.typeTid(next)}
				oninput={keepTyped(tillWebEcrTidTyped)}
				data-testid="till-webecr-tid"
			/>
			{#if isNew}
				<TextField
					label={m.till_webecr_name_optional({}, options)}
					size="lg"
					autocomplete="off"
					maxlength={TILL_WEBECR_NAME_MAX_LENGTH}
					helperText={m.till_webecr_name_help({}, options)}
					bind:value={() => form.name, (next: string) => form.typeName(next)}
					oninput={keepTyped(tillWebEcrNameTyped)}
					data-testid="till-webecr-name"
				/>
			{/if}
		</div>
		{#if isNew && form.office}
			<p data-testid="till-webecr-details-office" class="mt-3 text-label-lg text-muted-foreground">
				{m.till_webecr_new_office({ office: form.office.title }, options)}
			</p>
		{/if}
	{/if}
</StepScreen>
