<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		doctorCalendarCompanyName,
		doctorCalendarProductName
	} from '$modules/doctor-dashboard/lib/calendar-sync';
	import type { DoctorCalendarSyncChoice } from '$modules/doctor-dashboard/lib/paths';
	import { useDoctorCalendarChoice } from '../hooks';
	import ChoicePage from './choice-page.svelte';

	let {
		locale,
		choice,
		hubHref,
		onHub
	}: {
		locale: SupportedLocale;
		choice: DoctorCalendarSyncChoice;
		hubHref: string;
		onHub: (replace: boolean) => void;
	} = $props();

	const options = $derived({ locale });
	const pick = useDoctorCalendarChoice({
		provider: () => choice.provider,
		locale: () => locale,
		onDone: () => onHub(true),
		onHub: () => onHub(true)
	});
	const testId = $derived(`doctor-calendar-sync-${choice.provider}-${choice.page}`);
	const title = $derived(
		choice.page === 'read'
			? m.doctor_calendar_sync_read({}, options)
			: m.doctor_calendar_sync_write({}, options)
	);
	const WAIT_ROWS = [0, 1, 2];
</script>

<!-- 🔴 Wave 5.3 · screen 92 (D-W53-100.6): a page of the choice ALWAYS drawn from the provider's calendars, read when it
     opens (never empty, D-W53-42) — its wait, «Δεν μπορούμε να φέρουμε τα ημερολόγιά σας…» with «Δοκιμάστε ξανά» (the
     provider unavailable, no answer), or the page; a grant ended or no connection leads back to the hub. -->
{#if pick.state === 'ready'}
	<ChoicePage
		{locale}
		{choice}
		{pick}
		calendars={pick.calendars}
		{hubHref}
		onCancel={() => onHub(false)}
	/>
{:else if pick.state === 'unavailable' || pick.state === 'failed'}
	<StepScreen
		backHref={hubHref}
		onBack={() => {}}
		backLabel={m.doctor_my_profile_back({}, options)}
		backIcon="chevron-back"
		placement="menu"
		besideList
		eyebrow={doctorCalendarProductName(choice.provider)}
		{title}
		cancelLabel={null}
		saveLabel={null}
		bar={false}
		onCancel={() => onHub(false)}
		testId={`${testId}-closed`}
	>
		<InlineNotice
			variant="danger"
			message={m.doctor_calendar_sync_list_unavailable(
				{ provider: doctorCalendarCompanyName(choice.provider) },
				options
			)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => pick.retry()}
			testId={`${testId}-unavailable`}
			actionTestId={`${testId}-retry`}
		/>
	</StepScreen>
{:else}
	<section
		data-testid={`${testId}-wait`}
		aria-busy="true"
		aria-label={title}
		class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
	>
		<div class="mx-auto grid w-full max-w-form gap-3 split:max-w-none">
			<Skeleton class="h-control-md w-2/3 rounded-md" />
			{#each WAIT_ROWS as row (row)}
				<div aria-hidden="true"><Skeleton class="h-control-xl w-full rounded-md" /></div>
			{/each}
		</div>
	</section>
{/if}
