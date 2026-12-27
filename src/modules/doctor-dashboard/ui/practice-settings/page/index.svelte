<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import type { Pathname } from '$app/types';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { m } from '$paraglide/messages.js';
	import { localizeHref } from '$paraglide/runtime';
	import { breakpoints } from '$shared/design/tokens';
	import { createQuery } from '@tanstack/svelte-query';
	import { browser } from '$app/env';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { getOnBehalfOptional } from '$shared/state/on-behalf';
	import { SplitView } from '$shared/ui/templates/split-view';
	import {
		doctorOfficePhotoSource,
		doctorOfficeQuery
	} from '$modules/doctor-dashboard/api/offices';
	import { doctorBookingRuleTitle } from '$modules/doctor-dashboard/lib/booking';
	import { doctorOfficeTitle } from '$modules/doctor-dashboard/lib/offices';
	import {
		doctorAccountPagePath,
		doctorAccountPath,
		doctorAppointmentPath,
		doctorAppointmentsPath,
		doctorAppointmentsSearch,
		doctorBookingPath,
		doctorBookingReturnSearch,
		doctorBookingRulePath,
		doctorCalendarPath,
		doctorCalendarSyncChoicePath,
		doctorCalendarSyncPath,
		doctorCalendarReturnSearch,
		doctorCalendarSearch,
		doctorFramePaths,
		doctorHelpContactHash,
		doctorHoursOfficePath,
		doctorHoursPagePath,
		doctorHoursPath,
		doctorMenuPath,
		doctorNewOfficeStepPath,
		doctorNotificationSettingsPath,
		doctorOfficePagePath,
		doctorOfficePath,
		doctorOfficesPath,
		doctorPracticeSettingsPath,
		doctorSmsHistoryPath,
		doctorTermsUpcomingSearch,
		type DoctorCalendarSyncOutcome,
		type DoctorOfficeAddressStep,
		type DoctorOfficePage
	} from '$modules/doctor-dashboard/lib/paths';
	import {
		doctorPracticeSettingsSectionLabel,
		doctorPracticeSettingsSections,
		doctorPracticeSettingsSectionsOnBehalf
	} from '$modules/doctor-dashboard/lib/practice-settings';
	import DoctorAccount from '$modules/doctor-dashboard/ui/account';
	import DoctorBooking from '$modules/doctor-dashboard/ui/booking';
	import DoctorCalendarSync from '$modules/doctor-dashboard/ui/calendar-sync';
	import DoctorPhotoCrop from '$modules/doctor-dashboard/ui/crop';
	import DoctorHours from '$modules/doctor-dashboard/ui/hours';
	import DoctorInsurers from '$modules/doctor-dashboard/ui/insurers';
	import DoctorNewOffice from '$modules/doctor-dashboard/ui/new-office';
	import DoctorNotifications from '$modules/doctor-dashboard/ui/notifications';
	import DoctorOffice from '$modules/doctor-dashboard/ui/office';
	import DoctorOfficeEdit, {
		type DoctorOfficePhoneRule
	} from '$modules/doctor-dashboard/ui/office-edit';
	import DoctorOffices from '$modules/doctor-dashboard/ui/offices';
	import DoctorPhotos from '$modules/doctor-dashboard/ui/photos';
	import Menu from '../components/menu.svelte';
	import type { DoctorPracticeSettingsPageProps } from '../types';

	/** The phone as typed, when no screen composed the sign-in's rule (a spec): the digits as they are. */
	const AS_TYPED: DoctorOfficePhoneRule = {
		compose: (typed) => typed.trim() || null,
		show: (stored) => stored
	};

	let {
		locale,
		address = { section: null },
		calendar = null,
		fromBooking = false,
		accountPhone = null,
		calendarSyncReturn = null,
		leave,
		phone = AS_TYPED,
		notifications,
		onOfficeWrite
	}: DoctorPracticeSettingsPageProps = $props();

	const options = $derived({ locale });
	// Wave 7.2 · screen 151: opened by the eDoctor team for this doctor, the same pages stand under the team's address.
	const behalf = getOnBehalfOptional();
	const href = (path: string) =>
		resolve(localizeHref(behalf?.pathOf(path) ?? path, { locale }) as Pathname);

	// 🔴 D-W53-21 (the profile's way, D-W52-41): from 950 the list's own address shows its FIRST section beside it — in
	// place, the address stays the list's — never below 950, where the list is the page.
	const wide = new MediaQuery(`(min-width: ${breakpoints.split}px)`, false);
	const sections = behalf ? doctorPracticeSettingsSectionsOnBehalf : doctorPracticeSettingsSections;
	const shown = $derived(address.section ?? (wide.current ? (sections[0]?.id ?? null) : null));
	// Below 950 the right column takes the list's place only for the section the address names.
	const paneOpen = $derived(address.section !== null);
	const selected = $derived(wide.current ? shown : null);
	// 🔴 D-W53-22: a step of «Νέο ιατρείο», a page of its own under «Ιατρεία» (U-102) — `null` for the list.
	const step = $derived(address.section === 'offices' ? address.step : null);
	const officesHref = $derived(href(doctorOfficesPath));
	// 🔴 D-W53-40 (screen 87): one office, and the page under it that is open (`null` the office itself).
	const officeId = $derived(
		address.section === 'offices' && 'officeId' in address ? address.officeId : null
	);
	const officePage = $derived(
		address.section === 'offices' && 'officeId' in address ? address.page : null
	);
	// 🔴 D-W53-68 (screen 89): the hours of one office (`null` the main one) and the page under them that is open.
	const hoursOffice = $derived(address.section === 'hours' ? address.officeId : null);
	const hoursPage = $derived(address.section === 'hours' ? address.page : null);
	// 🔴 D-W53-84: opened from «Ημερολόγιο» (`?from=calendar`) — the hours' «‹» below 950 leads back to it (another office of
	// the box keeps that way), and a page it opened («Αλλαγή» of a day) goes back to it after «Αποθήκευση» or «Άκυρο».
	// 🔴 D-W53-85.9: every page the hub opens keeps the calendar (`&back=hours`) and leads back to the hub, kept too.
	const calendarHref = $derived(
		calendar ? `${href(doctorCalendarPath)}${doctorCalendarSearch(calendar)}` : null
	);
	// 🔴 D-W53-90: opened from «Ρυθμίσεις κρατήσεων» (`?from=booking`, its «λείπει» of the hours) — the hours' «‹» below 950
	// leads back to it, and every page of the hub keeps the way (the lesson of D-W53-85.9); the calendar's way wins.
	const bookingHref = $derived(href(doctorBookingPath));
	const toBooking = $derived(fromBooking && calendar === null);
	const calendarSearch = $derived(
		calendar ? doctorCalendarReturnSearch(calendar) : toBooking ? doctorBookingReturnSearch : ''
	);
	const hubPageSearch = $derived(
		calendar
			? doctorCalendarReturnSearch(calendar, true)
			: toBooking
				? doctorBookingReturnSearch
				: ''
	);
	// 🔴 D-W53-90 (screen 91): the rule the address names, `null` the hub.
	const bookingRule = $derived(address.section === 'booking' ? address.rule : null);
	// 🔴 D-W53-100.1 (screen 92): the page of the choice the address names, `null` the hub.
	const calendarChoice = $derived(address.section === 'calendar-sync' ? address.choice : null);
	const calendarSyncHref = $derived(href(doctorCalendarSyncPath));
	// 🔴 D-W53-104.1 (screen 93): the page of «Ειδοποιήσεις και SMS» the address names, `null` the page itself.
	const notificationsPage = $derived(address.section === 'notifications' ? address.page : null);
	// 🔴 D-W53-108.1 (screen 94): the page of «Λογαριασμός γιατρού» the address names, `null` the hub.
	const accountPage = $derived(address.section === 'account' ? address.page : null);
	const accountHref = $derived(href(doctorAccountPath));
	// 🔴 D-W61-1B (screen 95): the till's licence alone reads «Λογαριασμός γιατρού» alone — none of the practice's sections
	// (the frame sends every other one to his «Μενού»), its «‹» below 950 back to that «Μενού».
	const standing = getDoctorStandingOptional();
	const accountAlone = $derived((standing?.tillOnly ?? false) && address.section === 'account');
	// 🔴 D-W64-77 (screen 136, `docs.js` `ntcHook`, `136-notify/shots/k2-settings.png`, `k2-w-settings.png`): the gear of his
	// 75 opens 93's address alone too — «Ειδοποιήσεις», his own rows (the till's and the account's), no SMS to patients;
	// its «‹» back to the list at every width (the prototype's, `dsc-back` with the gear).
	const notificationsAlone = $derived(
		(standing?.tillOnly ?? false) &&
			address.section === 'notifications' &&
			notificationsPage === null
	);
	// 🔴 D-W53-100.3 (U-65.6): the return from the provider — its message kept by the page once read, and its words out of
	// the address at once (the hub's own address in place of this entry, `replace: true`: the drafts' rule, U-112.2,
	// no shallow entry of ours); the message goes when the hub does.
	let calendarOutcome = $state<DoctorCalendarSyncOutcome | null>(null);
	$effect(() => {
		const back = calendarSyncReturn;
		if (!back) return;
		untrack(() => {
			calendarOutcome = back.outcome;
			void goto(calendarSyncHref, { replace: true, reset: false });
		});
	});
	$effect(() => {
		if (address.section !== 'calendar-sync' || address.choice !== null) {
			untrack(() => (calendarOutcome = null));
		}
	});
	// A page the calendar itself opened («Αλλαγή»): its way back is the calendar, not the hub.
	const toCalendar = $derived(calendarHref !== null && hoursPage !== null && !calendar?.hub);
	const hoursKey = $derived(
		address.section === 'hours'
			? hoursOffice
				? hoursPage
					? doctorHoursPagePath(hoursOffice, hoursPage)
					: doctorHoursOfficePath(hoursOffice)
				: doctorHoursPath
			: ''
	);
	const officeHref = $derived(officeId ? href(doctorOfficePath(officeId)) : officesHref);
	const officePageHref = (page: DoctorOfficePage) =>
		officeId ? href(doctorOfficePagePath(officeId, page)) : officesHref;
	// The office's street, over the title of its photos (`sw.js` `ooHead`): the hub's own read, from the cache.
	const office = createQuery(() => ({
		...doctorOfficeQuery(officeId ?? ''),
		enabled: browser && officeId !== null
	}));
	const street = $derived(office.data ? doctorOfficeTitle(office.data.card) : undefined);
	const photoSource = $derived(officeId ? doctorOfficePhotoSource(officeId) : null);

	// 🔴 D-W53-22 (`sw.js` `ofNew`): the office just added stands marked in the list until «Νέο ιατρείο» opens again.
	let added = $state<string | null>(null);
	$effect(() => {
		if (step !== null) untrack(() => (added = null));
	});

	const pageTitle = $derived.by(() => {
		if (address.section === null) return m.doctor_practice_settings_title({}, options);
		if (step !== null) return m.doctor_offices_new({}, options);
		if (officeId !== null) return officePageTitle(officePage);
		if (bookingRule !== null) return doctorBookingRuleTitle(bookingRule, locale);
		if (calendarChoice !== null) {
			return calendarChoice.page === 'read'
				? m.doctor_calendar_sync_read({}, options)
				: m.doctor_calendar_sync_write({}, options);
		}
		if (notificationsPage === 'history') return m.doctor_sms_history_title({}, options);
		if (notificationsAlone) return m.notifications_inbox_title({}, options);
		if (accountPage === 'licences') return m.doctor_account_licences({}, options);
		if (accountPage === 'email') return m.doctor_application_row_email({}, options);
		if (accountPage === 'insurance') return m.doctor_account_insurance({}, options);
		return doctorPracticeSettingsSectionLabel(address.section, locale);
	});

	/** 🔴 D-W53-40: the tab's title of an office's page — its street, or the page's own name. */
	function officePageTitle(page: DoctorOfficePage | null): string {
		if (page === null) return street ?? doctorPracticeSettingsSectionLabel('offices', locale);
		switch (page.view) {
			case 'photos':
				return page.cropId === null
					? m.doctor_office_row_photos({}, options)
					: m.doctor_photos_crop({}, options);
			case 'address':
				return m.doctor_office_address_eyebrow({}, options);
			case 'reach':
				return m.doctor_office_row_reach({}, options);
			case 'amenities':
				return m.doctor_office_row_amenities({}, options);
			case 'payments':
				return m.doctor_office_row_payments({}, options);
		}
	}

	/**
	 * 🔴 D-W53-40 (`86-offices.html`: «Στην υλοποίηση ανοίγει κατευθείαν το νέο ιατρείο»): after «Προσθήκη ιατρείου» the new
	 * office itself, with the toast of 86 (the list, the new one marked, when the answer named none); the steps leave the
	 * history.
	 */
	function onAdded(newId: string | null) {
		added = newId;
		void goto(newId ? href(doctorOfficePath(newId)) : officesHref, { replace: true });
	}

	/** 🔴 D-W53-40: an office's page saved or left — the office; its address's steps leave the history. */
	function toOffice(replace = false) {
		void goto(officeHref, { replace: replace });
	}

	/** 🔴 D-W53-32: the office was deleted, or the server says it is no office of the doctor's — the list. */
	function toOffices() {
		void goto(officesHref, { replace: true });
	}

	/**
	 * 🔴 D-W53-58 (`sw.js` `fo-save` / `fo-x`): «Αποθήκευση» done or «Άκυρο» of the insurers — below 950 the settings' list
	 * (with «Αποθηκεύτηκε.»), from 950 the page stays beside it, its choice now the saved one, back at its top.
	 */
	function closeInsurers() {
		if (wide.current) window.scrollTo?.(0, 0);
		else void goto(href(doctorPracticeSettingsPath));
	}

	/**
	 * 🔴 D-W53-90 / 91 (`sw.js` `bk-save` / `bk-x`): a rule's page saved («Αποθηκεύτηκε.», the page leaves the history) or
	 * left — the hub of «Ρυθμίσεις κρατήσεων», at its top.
	 */
	function toBookingHub(replace: boolean) {
		void goto(bookingHref, { replace: replace });
		window.scrollTo?.(0, 0);
	}

	/**
	 * 🔴 D-W53-100.6 (`sw.js` `ck-save` / `ck-x`): a page of the choice saved («Αποθηκεύτηκε.»), left, or refused by a grant
	 * that ended (the page leaves the history) — the hub of «Σύνδεση ημερολογίου», at its top.
	 */
	function toCalendarSyncHub(replace: boolean) {
		void goto(calendarSyncHref, { replace: replace });
		window.scrollTo?.(0, 0);
	}

	/**
	 * 🔴 D-W53-108 (`sw.js` `ac-x` / `ac-save` / `ac-verify`): a page of the account saved or confirmed (the page leaves the
	 * history), or left — the hub of «Λογαριασμός γιατρού», at its top.
	 */
	function toAccountHub(replace: boolean) {
		void goto(accountHref, { replace: replace });
		window.scrollTo?.(0, 0);
	}

	/**
	 * 🔴 D-W53-68 · D-W53-42 (`sw.js` `hr-x` / `done`): a page of the hours saved or left — that office's hours (after a save
	 * the page leaves the history); another office from the box «Ιατρείο» — its hours, in place of these.
	 */
	function toHours(id: string, replace: boolean) {
		if (toCalendar && calendarHref) {
			// The calendar's own address, already resolved in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(calendarHref, { replace: replace });
			return;
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${href(doctorHoursOfficePath(id))}${calendarSearch}`, { replace: replace });
		window.scrollTo?.(0, 0);
	}
</script>

<svelte:head>
	<title>{pageTitle} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet account(settings: string)}
	<!-- 🔴 D-W53-108 (screen 94): the hub and its three pages, each its own memory; the terms' row leads to the legal page
	     of the doctors' terms (its «Αποδέχομαι» composed there by its screen, D-W53-108.7). -->
	{#key accountPage ?? ''}
		<DoctorAccount
			{locale}
			page={accountPage}
			links={{
				settings,
				hub: accountHref,
				page: (page) => href(doctorAccountPagePath(page)),
				help: `${href(doctorFramePaths.help)}${doctorHelpContactHash}`,
				terms: href(doctorFramePaths.terms),
				termsUpcoming: `${href(doctorFramePaths.terms)}${doctorTermsUpcomingSearch}`
			}}
			onHub={toAccountHub}
		/>
	{/key}
{/snippet}

{#snippet ownNotifications(settings: string, tillOnly: boolean)}
	<!-- 🔴 D-W53-104 (screen 93): the page and «Ιστορικό SMS», each its own memory; «Οι ειδοποιήσεις σας» are the doctor's
	     own rows of the centre, composed by the screen from the notifications module (`notifications`). 🔴 D-W64-77: the
	     till's licence alone, his rows alone. -->
	{#key notificationsPage ?? ''}
		<DoctorNotifications
			{locale}
			page={notificationsPage}
			{tillOnly}
			links={{
				settings,
				hub: href(doctorNotificationSettingsPath),
				history: href(doctorSmsHistoryPath),
				help: `${href(doctorFramePaths.help)}${doctorHelpContactHash}`
			}}
			yours={notifications}
		/>
	{/key}
{/snippet}

{#snippet menu()}
	<Menu
		{locale}
		{sections}
		selectedId={selected}
		backHref={href(doctorMenuPath)}
		hrefOf={(section) => href(section.path)}
	/>
{/snippet}

<!-- 🔴 Wave 5.3 · «Ρυθμίσεις ιατρείου» (D-W53-02, D-W53-21; `64-switch/sw.js` `dsetPage` / `dsecPage`): the page the row
     of the doctor's «Μενού» and of the ☰ opens. Below 950 the list of its sections, or the section the address names as
     a page of its own (U-102); from 950 the list on the left — a menu's widths, NO fold (U-215.3: only «Το προφίλ μου»
     folds) — and the section in the MIDDLE of the right column (U-167). Since screen 86 one section, «Ιατρεία», and the
     three steps of «Νέο ιατρείο» in its place; since screen 88 «Ασφαλιστικοί φορείς και ΕΟΠΥΥ»; since screen 91
     «Ρυθμίσεις κρατήσεων» and the page of each rule; since screen 92 «Σύνδεση ημερολογίου» and the two pages of each
     connection; since screen 93 «Ειδοποιήσεις και SMS» and its «Ιστορικό SMS»; since screen 94 «Λογαριασμός γιατρού» and
     its three pages. 🔴 D-W61-1B (screen 95): the till's licence alone, «Λογαριασμός γιατρού» alone — no list, no
     `SplitView`: below 950 the page of its own, from 950 in the MIDDLE of the page's frame at the right column's width
     (U-215.3, U-167; no «‹» there, U-217). 🔴 D-W64-77 (screen 136): his «Ειδοποιήσεις» the same way, its «‹» to his list. -->
{#if accountAlone || notificationsAlone}
	<main
		data-testid="doctor-practice-settings"
		data-section={accountAlone ? 'account' : 'notifications'}
		data-alone="true"
	>
		<div
			data-testid="doctor-practice-settings-alone"
			class="split:mx-auto split:w-full split:max-w-wide split:px-pane-inset split:pt-section split:pb-pane-inset-lg laptop:pt-reading-gap"
		>
			<div class="split:mx-auto split:w-full split:max-w-split-solo">
				{#if accountAlone}
					{@render account(href(doctorMenuPath))}
				{:else}
					{@render ownNotifications(href(doctorFramePaths.notifications), true)}
				{/if}
			</div>
		</div>
	</main>
{:else}
	<main data-testid="doctor-practice-settings" data-section={shown ?? undefined}>
		<SplitView
			list={menu}
			widths="menu"
			centred
			open={paneOpen}
			data-testid="doctor-practice-settings-split"
		>
			{#if shown === 'offices'}
				{#if officeId !== null}
					<!-- 🔴 D-W53-40 (screen 87): one office and its pages, each its own memory. -->
					{#key officeId}
						{#if officePage === null}
							<DoctorOffice
								{locale}
								{officeId}
								links={{
									offices: officesHref,
									page: officePageHref,
									appointments: behalf
										? null
										: `${href(doctorAppointmentsPath)}${doctorAppointmentsSearch('upcoming', officeId)}`,
									hours: href(doctorHoursOfficePath(officeId))
								}}
								onDeleted={toOffices}
								onGone={toOffices}
								onWrite={onOfficeWrite}
							/>
						{:else if officePage.view === 'photos' && officePage.cropId === null && photoSource}
							<DoctorPhotos
								{locale}
								source={photoSource}
								kind="office"
								eyebrow={street}
								links={{
									profile: officeHref,
									crop: (imageId) => officePageHref({ view: 'photos', cropId: imageId }),
									practiceSettings: null
								}}
								onWrite={onOfficeWrite}
							/>
						{:else if officePage.view === 'photos' && officePage.cropId !== null && photoSource}
							<DoctorPhotoCrop
								{locale}
								imageId={officePage.cropId}
								source={photoSource}
								photosHref={officePageHref({ view: 'photos', cropId: null })}
								onClose={() =>
									void goto(officePageHref({ view: 'photos', cropId: null }), {
										replace: true
									})}
								onWrite={onOfficeWrite}
							/>
						{:else if officePage.view === 'address'}
							<DoctorNewOffice
								{locale}
								step={officePage.step}
								links={{
									offices: officeHref,
									step: (next: DoctorOfficeAddressStep) =>
										officePageHref({ view: 'address', step: next })
								}}
								onAdded={() => {}}
								edit={{ officeId, onSaved: () => toOffice(true), onWrite: onOfficeWrite }}
							/>
						{:else if officePage.view !== 'photos'}
							<DoctorOfficeEdit
								{locale}
								{officeId}
								page={officePage.view}
								{officeHref}
								{phone}
								onClose={() => toOffice()}
								onGone={toOffices}
								onWrite={onOfficeWrite}
							/>
						{/if}
					{/key}
				{:else if step !== null}
					<!-- One flow for the three steps: its address lives in its memory while the steps change (D-W53-22). -->
					<DoctorNewOffice
						{locale}
						{step}
						links={{
							offices: officesHref,
							step: (next) => href(doctorNewOfficeStepPath(next))
						}}
						{onAdded}
					/>
				{:else}
					<DoctorOffices
						{locale}
						{added}
						links={{
							settings: href(doctorPracticeSettingsPath),
							newOffice: href(doctorNewOfficeStepPath('find')),
							office: (id) => href(doctorOfficePath(id))
						}}
					/>
				{/if}
			{:else if shown === 'hours'}
				<!-- 🔴 D-W53-67 / 68 (screen 89): the hours of one office and their pages, each its own memory; the office's box
			     and the appointments left out are windows over them, no address. -->
				{#key hoursKey}
					<DoctorHours
						{locale}
						officeId={hoursOffice}
						page={hoursPage}
						links={{
							settings:
								calendarHref && hoursPage === null
									? calendarHref
									: toBooking && hoursPage === null
										? bookingHref
										: href(doctorPracticeSettingsPath),
							hub: (id) => `${href(doctorHoursOfficePath(id))}${calendarSearch}`,
							page: (id, page) => `${href(doctorHoursPagePath(id, page))}${hubPageSearch}`,
							appointment: behalf ? null : (id) => href(doctorAppointmentPath(id)),
							officePhone: (id) => href(doctorOfficePagePath(id, { view: 'reach' })),
							back: toCalendar && calendarHref ? calendarHref : undefined
						}}
						onHub={toHours}
						onPick={(id) => toHours(id, true)}
						onGone={() => void goto(href(doctorHoursPath), { replace: true })}
						onWrite={onOfficeWrite}
					/>
				{/key}
			{:else if shown === 'booking'}
				<!-- 🔴 D-W53-90 … 92 (screen 91): the hub and the page of each rule, each its own memory; «λείπει» leads to the
			     account's mobile (screen 57's flow, composed by the screen) and to the hours, each with its way back here. -->
				{#key bookingRule ?? ''}
					<DoctorBooking
						{locale}
						rule={bookingRule}
						links={{
							settings: href(doctorPracticeSettingsPath),
							hub: bookingHref,
							rule: (rule) => href(doctorBookingRulePath(rule)),
							hours: `${href(doctorHoursPath)}${doctorBookingReturnSearch}`,
							phone: behalf ? null : (accountPhone ?? href(doctorFramePaths.accountSettings))
						}}
						onHub={toBookingHub}
						onWrite={onOfficeWrite}
					/>
				{/key}
			{:else if shown === 'calendar-sync'}
				<!-- 🔴 D-W53-100 (screen 92): the hub and the two pages of each connection, each its own memory; «Σύνδεση» takes
			     the whole page to the provider and back to the hub's own address (D-W53-100.3). -->
				{#key calendarChoice ? doctorCalendarSyncChoicePath(calendarChoice) : ''}
					<DoctorCalendarSync
						{locale}
						choice={calendarChoice}
						links={{
							settings: href(doctorPracticeSettingsPath),
							hub: calendarSyncHref,
							choice: (next) => href(doctorCalendarSyncChoicePath(next))
						}}
						outcome={calendarChoice === null ? calendarOutcome : null}
						onHub={toCalendarSyncHub}
						{leave}
					/>
				{/key}
			{:else if shown === 'notifications'}
				{@render ownNotifications(href(doctorPracticeSettingsPath), false)}
			{:else if shown === 'account'}
				{@render account(href(doctorPracticeSettingsPath))}
			{:else if shown === 'insurers'}
				<!-- 🔴 D-W53-57 / 58 (screen 88); 🔴 D-W53-59: «Σε ποια ιατρεία;» is its own sheet / window, no address. -->
				<DoctorInsurers
					{locale}
					links={{
						settings: href(doctorPracticeSettingsPath),
						help: href(doctorFramePaths.help)
					}}
					onClose={closeInsurers}
				/>
			{/if}
		</SplitView>
	</main>
{/if}
