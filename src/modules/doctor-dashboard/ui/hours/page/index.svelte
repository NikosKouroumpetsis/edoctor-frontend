<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { doctorOfficeTitle } from '$modules/doctor-dashboard/lib/offices';
	import DatePage from '../components/date-page.svelte';
	import DayPage from '../components/day-page.svelte';
	import Hub from '../components/hub.svelte';
	import OutsideDialog from '../components/outside-dialog.svelte';
	import PeriodPage from '../components/period-page.svelte';
	import StepPage from '../components/step-page.svelte';
	import VacationPage from '../components/vacation-page.svelte';
	import { useDoctorHours } from '../hooks';
	import type { DoctorHoursProps } from '../types';

	let { locale, officeId, page, links, onHub, onPick, onGone, onWrite }: DoctorHoursProps =
		$props();

	const options = $derived({ locale });
	const hours = useDoctorHours({
		officeId: () => officeId,
		locale: () => locale,
		onDone: (id) => onHub(id, true),
		onWrite: () => onWrite?.()
	});
	const WAIT_ROWS = [0, 1, 2, 3, 4, 5, 6];

	// 🔴 D-W53-42 (the lesson of 87): an address that names an office of another, or none left, is the main office's
	// hours — never an empty page.
	let left = false;
	$effect(() => {
		if (hours.state === 'gone' && !left) {
			left = true;
			onGone();
		}
	});

	const here = $derived(hours.office?.id ?? '');
	const frame = $derived({
		backHref: links.back ?? (here ? links.hub(here) : links.settings),
		backLabel: m.doctor_my_profile_back({}, options),
		// `sw.js` `hrHead`: the street over a page's title with two offices or more.
		eyebrow: hours.many && hours.office ? doctorOfficeTitle(hours.office) : undefined
	});
	const cancel = () => onHub(here, false);
</script>

<!-- 🔴 Wave 5.3 · screen 89 «Ώρες διαθεσιμότητας» (U-235, D-W53-67 … 70): the hours of one office and the page under them
     that the address names — each page is ALWAYS drawn from the server's reads, opened from its row or at its own link
     (D-W53-42: never empty); the appointments a save leaves out are a window over it (D-W53-62). -->
{#if hours.state === 'failed'}
	<section
		data-testid="doctor-hours-closed"
		class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
	>
		<div class="mx-auto w-full max-w-form split:max-w-none">
			<IconButton
				icon="chevron-back"
				appearance="tint"
				surface="soft"
				size="sm"
				iconSize="md"
				aria-label={m.doctor_my_profile_back({}, options)}
				href={links.settings}
				class="mb-2 split:hidden"
			/>
			<h2 class="sr-only">{m.doctor_practice_settings_hours({}, options)}</h2>
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => hours.retry()}
				testId="doctor-hours-error"
				actionTestId="doctor-hours-retry"
			/>
		</div>
	</section>
{:else if hours.state !== 'ready'}
	<section
		data-testid="doctor-hours-wait"
		aria-busy="true"
		aria-label={m.doctor_practice_settings_hours({}, options)}
		class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
	>
		<div class="mx-auto grid w-full max-w-form gap-3 split:max-w-none">
			<Skeleton class="h-control-md w-2/3 rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
			{#each WAIT_ROWS as row (row)}
				<div aria-hidden="true"><Skeleton class="h-control-md w-full rounded-md" /></div>
			{/each}
		</div>
	</section>
{:else if page === null}
	<Hub {locale} {hours} {links} {onPick} />
{:else if page.view === 'day'}
	<DayPage {locale} {hours} weekday={page.weekday} {frame} onCancel={cancel} />
{:else if page.view === 'date'}
	<DatePage {locale} {hours} date={page.date} {frame} onCancel={cancel} />
{:else if page.view === 'vacation'}
	<VacationPage {locale} {hours} vacationId={page.vacationId} {frame} onCancel={cancel} />
{:else if page.view === 'step'}
	<StepPage {locale} {hours} {frame} onCancel={cancel} />
{:else}
	<PeriodPage {locale} {hours} {frame} onCancel={cancel} />
{/if}

<OutsideDialog {locale} {hours} appointmentHref={links.appointment} />
