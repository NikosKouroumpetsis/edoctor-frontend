<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { CheckRows, type CheckRowsOption } from '$shared/ui/molecules/check-rows';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { InlineLinkText } from '$shared/ui/primitives/inline-link-text';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { DOCTOR_INSURER_SEARCH_MAX_LENGTH } from '$modules/doctor-dashboard/config';
	import WhereDialog from '../components/where-dialog.svelte';
	import { useDoctorInsurers } from '../hooks';
	import type { DoctorInsurersProps } from '../types';

	let { locale, links, onClose }: DoctorInsurersProps = $props();

	const options = $derived({ locale });
	const leadId = useId(undefined, 'doctor-insurers-lead');
	const groupsId = useId(undefined, 'doctor-insurers-group');
	const choice = useDoctorInsurers({ locale: () => locale, onDone: () => onClose() });
	const groupClass = 'mt-4 mb-2 text-body-md font-semibold text-muted-foreground';
	const groupKey = { yours: 'yours', PUBLIC_FUND: 'public', PRIVATE: 'private' } as const;

	const title = $derived(m.doctor_practice_settings_insurers({}, options));
	const frame = $derived({
		backHref: links.settings,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the settings' list stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'doctor-insurers-back'
	});
</script>

{#snippet whereLine(option: CheckRowsOption)}
	<!-- 🔴 D-W53-58 (`sw.js` `foRow` `.w-fowhere`, `88-insurers/shots/m-full.png`): under a chosen insurer with two offices
	     or more, the house with a cross, «Σε όλα τα ιατρεία» / «Μόνο: …» and «Αλλαγή» — ONE press; 🔴 D-W53-59: it opens
	     «Σε ποια ιατρεία;» over the page (`fo-where`), no address. No colour under the pointer (U-100). -->
	<button
		type="button"
		aria-haspopup="dialog"
		data-testid={`doctor-insurers-where-${option.value}`}
		onclick={() => choice.openWhere(option.value)}
		class="flex min-h-touch w-full flex-row items-center gap-2 px-0.5 text-start text-body-sm text-foreground transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
	>
		<HouseCross class="icon-sm text-muted-foreground" />
		<span class="min-w-0 flex-1">{choice.whereText(option.value)}</span>
		<span class="shrink-0 font-semibold underline">{m.doctor_insurers_change({}, options)}</span>
	</button>
{/snippet}

<!-- 🔴 Wave 5.3 · screen 88 «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» (U-234, D-W53-57 / 58; `64-switch/sw.js` `foBody`,
     `88-insurers/shots/m-full.png`, `m-find.png`, `m-empty.png`, `m-one.png`, `w-full-1440.png`): the 82's way — a PAGE
     with «Άκυρο · Αποθήκευση» (below 950 over the tabs with «‹» to «Ρυθμίσεις ιατρείου», from 950 in the middle of the
     right column, no «‹», U-217). The line, the search (inside a word, whatever the accents), then — no words — «Οι
     φορείς σας» (as the page opened; they keep their place while they are pressed), «ΕΟΠΥΥ και ταμεία» and «Ιδιωτικές
     ασφαλιστικές»; with words ONE list, or «Κανένας φορέας με «…».». Rows with ticks, one under the other (U-112), EOPYY
     with its long name; with two offices or more «Σε ποια ιατρεία» under each chosen one (🔴 D-W53-59: its sheet / window
     over the page). Under them how many, and «Δεν
     βρίσκετε τον φορέα σας; Γράψτε μας και τον προσθέτουμε.» to the Help Centre. 🔴 U-65.6: every name is the server's,
     what is typed is text, never HTML. -->
{#if choice.state === 'failed'}
	<!-- A read without an answer: «Δοκιμάστε ξανά» is the way on; «‹» below 950, the list beside it from 950. -->
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => onClose()}
		bar={false}
		testId="doctor-insurers-closed"
	>
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => choice.retry()}
			testId="doctor-insurers-error"
			actionTestId="doctor-insurers-retry"
		/>
	</StepScreen>
{:else if choice.state === 'loading'}
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => onClose()}
		bar={false}
		testId="doctor-insurers-wait"
	>
		<div aria-busy="true" aria-label={title} class="grid gap-3">
			<Skeleton class="h-row-lg w-full rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
		</div>
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		{title}
		subtitle={choice.lead}
		subtitleId={leadId}
		cancelLabel={m.doctor_photos_cancel({}, options)}
		saveLabel={m.doctor_photos_save({}, options)}
		saveDisabled={!choice.changed}
		saveLoading={choice.saving}
		onCancel={() => choice.cancel()}
		onSave={() => choice.save()}
		testId="doctor-insurers"
		cancelTestId="doctor-insurers-cancel"
		saveTestId="doctor-insurers-save"
	>
		<SearchField
			shape="pill"
			value={choice.query}
			onChangeText={(typed) => choice.search(typed)}
			onClear={() => choice.search('')}
			placeholder={m.doctor_insurers_search({}, options)}
			aria-label={m.doctor_insurers_search({}, options)}
			aria-describedby={leadId}
			maxlength={DOCTOR_INSURER_SEARCH_MAX_LENGTH}
			autocomplete="off"
			autocapitalize="none"
			spellcheck={false}
			testId="doctor-insurers-search"
			clearTestId="doctor-insurers-search-clear"
		/>
		{#if choice.pick.kind === 'search'}
			{#if choice.pick.found.length > 0}
				<div class="mt-4">
					<CheckRows
						label={title}
						options={choice.pick.found}
						values={choice.chosen}
						onToggle={(id) => choice.toggle(id)}
						after={whereLine}
						testId="doctor-insurers-found"
					/>
				</div>
			{/if}
		{:else}
			{#each choice.pick.groups as group (group.id)}
				<h3 id={`${groupsId}-${groupKey[group.id]}`} class={groupClass}>{group.title}</h3>
				<CheckRows
					labelledby={`${groupsId}-${groupKey[group.id]}`}
					options={group.rows}
					values={choice.chosen}
					onToggle={(id) => choice.toggle(id)}
					after={whereLine}
					testId={`doctor-insurers-${groupKey[group.id]}`}
				/>
			{/each}
		{/if}
		<div aria-live="polite" data-testid="doctor-insurers-none">
			{#if choice.pick.kind === 'search' && choice.pick.none}
				<p class="mt-4 text-body-md text-muted-foreground">{choice.pick.none}</p>
			{/if}
		</div>
		<p
			aria-live="polite"
			data-testid="doctor-insurers-count"
			class="mt-1 text-body-sm text-muted-foreground"
		>
			{choice.count}
		</p>
		{#if choice.failure}
			<p
				role="alert"
				class="mt-3 text-label-lg font-medium text-danger-text"
				data-testid="doctor-insurers-failure"
			>
				{choice.failure}
			</p>
		{/if}
		<!-- 🔴 U-234.3: a missing insurer is added by the team — the sentence ends with its link to the Help Centre. -->
		<InlineLinkText
			text={m.doctor_insurers_missing_text({}, options)}
			linkLabel={m.doctor_insurers_missing_link({}, options)}
			tail={m.doctor_insurers_missing_tail({}, options)}
			href={links.help}
			linkTestId="doctor-insurers-help"
			data-testid="doctor-insurers-missing"
			class="mt-4 border-t border-line pt-4"
		/>
	</StepScreen>
	<WhereDialog {locale} {choice} />
{/if}
