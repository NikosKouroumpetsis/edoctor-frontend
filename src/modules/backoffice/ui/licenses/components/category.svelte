<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import type { StaffLicenseCategoryFacts } from '$modules/backoffice/api/licenses';
	import { staffDay } from '$modules/backoffice/lib/format';
	import {
		buildStaffLicenseRow,
		staffGapText,
		staffLicenseGap,
		staffLicenseGroups,
		staffLicenseLabel,
		staffLicenseOpens,
		staffLicenseRuns,
		type StaffDoctorPartLinks
	} from '$modules/backoffice/lib/licenses';
	import DetailRow from '$modules/backoffice/ui/detail-row';
	import License from './license.svelte';

	let {
		locale,
		facts,
		now,
		links,
		mayRevoke,
		onOpen,
		onRevoke
	}: {
		locale: SupportedLocale;
		facts: StaffLicenseCategoryFacts;
		now: number;
		links: StaffDoctorPartLinks;
		mayRevoke: boolean;
		/** Opens a page one step on, so its «‹» comes back here. */
		onOpen: (href: string) => void;
		onRevoke: (licenseId: string) => void;
	} = $props();

	const options = $derived({ locale });
	const label = $derived(staffLicenseLabel(facts.category, locale));
	const key = $derived(facts.category === 'MARKETPLACE' ? 'marketplace' : 'payments');
	const newHref = $derived(links.newLicense(key));
	const groups = $derived(staffLicenseGroups(facts));
	const gap = $derived(staffLicenseGap(facts, now));
	const coverHref = $derived(links.newLicense(key, true));
</script>

<!-- One category of screen 147: its name, what it opens and «Ανανέωση» (or «Νέα άδεια») at its end; the licence in force,
     the days nothing covers before the next one with «Κάλυψη κενού», what waits to start, the older ones, newest first. Every word a text node (U-65.6). -->
<DetailRow
	title={label}
	lines={[staffLicenseOpens(facts.category, locale)]}
	action={{
		label: staffLicenseRuns(facts)
			? m.backoffice_licenses_renew({}, options)
			: m.backoffice_licenses_new({}, options),
		href: newHref,
		onclick: (event) => {
			if (!isPlainClick(event)) return;
			event.preventDefault();
			onOpen(newHref);
		}
	}}
	testId={`backoffice-licenses-${key}`}
>
	{#each groups.running as entry (entry.id)}
		<License
			{locale}
			row={buildStaffLicenseRow(entry, now, locale)}
			license={label}
			changeHref={mayRevoke && entry.id === facts.current?.id
				? links.changeLicense(entry.id)
				: null}
			onChange={onOpen}
			onRevoke={mayRevoke ? onRevoke : null}
		/>
	{/each}
	{#if groups.running.length === 0 && groups.waiting.length === 0}
		<p
			data-testid={`backoffice-licenses-${key}-none`}
			class="mt-2 text-body-md font-semibold text-foreground"
		>
			{m.backoffice_licenses_none({}, options)}
		</p>
	{/if}
	{#if gap}
		<NoticeCard
			tone="warm"
			icon="alert-circle-outline"
			title={staffGapText(gap, locale)}
			lines={[
				m.backoffice_licenses_gap_line({ date: staffDay(gap.nextStartsAt, locale) }, options)
			]}
			testId={`backoffice-licenses-${key}-gap`}
			class="my-3"
		>
			{#snippet action()}
				<Button
					tone="outline"
					hover={false}
					label={m.backoffice_licenses_gap_cover({}, options)}
					aria-label={m.backoffice_licenses_gap_cover_label({ license: label }, options)}
					href={coverHref}
					onclick={(event: MouseEvent) => {
						if (!isPlainClick(event)) return;
						event.preventDefault();
						onOpen(coverHref);
					}}
					data-testid={`backoffice-licenses-${key}-cover`}
				/>
			{/snippet}
		</NoticeCard>
	{/if}
	{#if groups.waiting.length > 0}
		<h4 class="mt-2 text-label-lg font-semibold text-muted-foreground">
			{groups.waiting.length > 1
				? m.backoffice_licenses_next_many({}, options)
				: m.backoffice_licenses_next({}, options)}
		</h4>
		{#each groups.waiting as entry (entry.id)}
			<License
				{locale}
				row={buildStaffLicenseRow(entry, now, locale)}
				license={label}
				onRevoke={mayRevoke ? onRevoke : null}
			/>
		{/each}
	{/if}
	{#if groups.older.length > 0}
		<h4 class="mt-2 text-label-lg font-semibold text-muted-foreground">
			{m.backoffice_licenses_older({}, options)}
		</h4>
		<ul data-testid={`backoffice-licenses-${key}-older`}>
			{#each groups.older as entry (entry.id)}
				<li class="border-t border-line first:border-t-0">
					<License {locale} row={buildStaffLicenseRow(entry, now, locale)} license={label} />
				</li>
			{/each}
		</ul>
	{/if}
</DetailRow>
