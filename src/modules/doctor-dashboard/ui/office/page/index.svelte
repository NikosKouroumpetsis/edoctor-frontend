<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { mayDeleteHere } from '$shared/state/on-behalf';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import type { DoctorOfficeRowId } from '$modules/doctor-dashboard/lib/offices';
	import type { DoctorOfficePage } from '$modules/doctor-dashboard/lib/paths';
	import DeleteDialog from '../components/delete-dialog.svelte';
	import Row from '../components/row.svelte';
	import { useDoctorOffice } from '../hooks';
	import type { DoctorOfficeProps } from '../types';

	let { locale, officeId, links, onDeleted, onGone, onWrite }: DoctorOfficeProps = $props();

	const options = $derived({ locale });
	const mayDelete = mayDeleteHere();
	const titleId = useId(undefined, 'doctor-office-title');
	const office = useDoctorOffice({
		officeId: () => officeId,
		locale: () => locale,
		onDeleted: () => onDeleted(),
		onGone: () => onGone(),
		onWrite: () => onWrite?.()
	});
	const WAIT_ROWS = [0, 1, 2, 3, 4, 5];

	/** A row's page; 🔴 D-W53-69 «Ώρες» is screen 89, this office's hours. */
	const PAGES: Record<Exclude<DoctorOfficeRowId, 'hours'>, DoctorOfficePage> = {
		photos: { view: 'photos', cropId: null },
		address: { view: 'address', step: 'confirm' },
		reach: { view: 'reach' },
		amenities: { view: 'amenities' },
		payments: { view: 'payments' }
	};
	const hrefOf = (id: DoctorOfficeRowId) => (id === 'hours' ? links.hours : links.page(PAGES[id]));
</script>

<!-- 🔴 Wave 5.3 · screen 87 «Το ιατρείο» (U-232, U-233, D-W53-40; `64-switch/sw.js` `ooHub`, `87-office/shots/m-hub.png`,
     `w-hub-1440.png`): below 950 a page of its own with «‹» to «Ιατρεία» (U-102); from 950 the right column of the
     settings, no «‹» (U-217). The street as the title, the postal code and the town with «Κύριο ιατρείο» on the main one,
     the status box of 77 (`bookable` and the hours), the six rows one under the other (U-112) with what each holds and,
     in pink, what it lacks, and at the end «Διαγραφή ιατρείου» — or, for the only office, why it stays (U-233.2). No
     colour under the pointer (U-100); every word of the server a text node (U-65.6). -->
<section
	aria-labelledby={titleId}
	data-testid="doctor-office"
	data-view={office.view}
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
			href={links.offices}
			data-testid="doctor-office-back"
			class="mb-2 split:hidden"
		/>

		{#if office.view === 'failed'}
			<h2 id={titleId} class="sr-only">{m.doctor_practice_settings_offices({}, options)}</h2>
			<div class="mt-3">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => office.retry()}
					testId="doctor-office-error"
					actionTestId="doctor-office-retry"
				/>
			</div>
		{:else if office.view === 'loading' || !office.status}
			<h2 id={titleId} class="sr-only">{m.doctor_practice_settings_offices({}, options)}</h2>
			<div
				data-testid="doctor-office-loading"
				aria-busy="true"
				aria-labelledby={titleId}
				class="mt-3 grid gap-3"
			>
				<Skeleton class="h-control-md w-2/3 rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
				{#each WAIT_ROWS as row (row)}
					<div aria-hidden="true">
						<Skeleton class="h-control-md w-full rounded-md" />
					</div>
				{/each}
			</div>
		{:else}
			<h2
				id={titleId}
				data-testid="doctor-office-title"
				class="flex min-h-touch items-center text-heading-lg font-semibold wrap-anywhere text-foreground split:min-h-0 split:text-heading-md"
			>
				{office.title}
			</h2>
			<p data-testid="doctor-office-place" class="text-body-md text-muted-foreground">
				{office.place}
			</p>
			<NoticeCard
				tone={office.status.tone}
				icon={office.status.icon}
				title={office.status.title}
				lines={office.status.lines}
				testId="doctor-office-status"
				class="mt-3"
			/>
			<ul data-testid="doctor-office-rows" class="mt-3 flex flex-col">
				{#each office.rows as row (row.id)}
					<Row {row} href={hrefOf(row.id)} />
				{/each}
			</ul>
			{#if !mayDelete}
				<!-- The team's support deletes nothing: neither the button nor why there is none. -->
			{:else if office.only === true}
				<p data-testid="doctor-office-last" class="mt-5 text-body-sm text-muted-foreground">
					{m.doctor_office_last({}, options)}
				</p>
			{:else if office.only === false}
				<button
					type="button"
					onclick={() => office.ask()}
					data-testid="doctor-office-delete"
					class="mt-4 flex min-h-touch min-w-touch items-center self-start text-body-md font-semibold text-accent transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
				>
					{m.doctor_office_delete({}, options)}
				</button>
			{/if}
		{/if}
	</div>
</section>

<DeleteDialog {locale} flow={office} appointmentsHref={links.appointments} />
