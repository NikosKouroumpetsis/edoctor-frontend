<script lang="ts">
	import type { Snippet } from 'svelte';
	import PlusIcon from '~icons/lucide/plus';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { tillOfficeLine } from '$modules/till/lib/offices';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import type { TillOffices } from '../hooks';
	import type { TillOfficeCardSlot, TillOfficesLinks } from '../types';
	import Waiting from './waiting.svelte';

	let {
		locale,
		offices,
		tillOnly,
		readOnly,
		links,
		card,
		note
	}: {
		locale: SupportedLocale;
		offices: TillOffices;
		tillOnly: boolean;
		readOnly: boolean;
		links: TillOfficesLinks;
		card: Snippet<[TillOfficeCardSlot]>;
		note?: Snippet;
	} = $props();

	const options = $derived({ locale });
	const title = $derived(tillSettingsSectionLabel('offices', locale));
	const titleId = useId(undefined, 'till-offices-title');
	const WAIT_CARDS = [0, 1];
</script>

{#snippet plus()}
	<PlusIcon class="icon-sm" />
{/snippet}

<!-- 🔴 Wave 6.1 · screen 100 «Έδρα και ιατρεία» with two offices or more (D-W61-39, U-248.3; `till.js` `ofcList`,
     `100-offices/shots/m-list-new.png`, `w-1440-new.png`): screen 86's list — below 950 a page of its own with «‹» to
     «Ρυθμίσεις ταμείου», from 950 the right column, no «‹» (U-217). The title and its line, 🔴 D-W61-3D the note of a seat
     that waits for an office, 🔴 D-W61-3E for the till's licence alone «+ Νέο ιατρείο», the offices one under the other
     (U-112) as screen 86's cards (the screen draws them: «Έδρα» in «Κύριο»'s place, the till's line in the week's), and at
     the end where offices and addresses change. 🔴 D-W61-3F: an ended licence — the note on top, nothing that changes. No
     colour under the pointer (U-100); every word of the server a text node (U-65.6). -->
<section
	aria-labelledby={titleId}
	data-testid="till-offices"
	data-view={offices.view}
	data-readonly={readOnly || undefined}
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
			data-testid="till-offices-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{title}
		</h2>
		<p data-testid="till-offices-lead" class="text-body-md text-muted-foreground">
			{m.till_offices_lead({}, options)}
		</p>
		{#if readOnly && note}
			<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
			<div class="mt-4 split:hidden">{@render note()}</div>
		{/if}

		{#if offices.view === 'failed'}
			<div class="mt-4">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => offices.retry()}
					testId="till-offices-error"
					actionTestId="till-offices-retry"
				/>
			</div>
		{:else if offices.view !== 'list'}
			<div
				data-testid="till-offices-loading"
				aria-busy="true"
				aria-labelledby={titleId}
				class="mt-4 grid gap-3"
			>
				{#each WAIT_CARDS as wait (wait)}
					<div aria-hidden="true">
						<Skeleton class="h-row-lg w-full rounded-lg" />
					</div>
				{/each}
			</div>
		{:else}
			{#if offices.waiting}
				<Waiting {locale} {offices} {readOnly} class="mt-4" />
			{/if}
			{#if tillOnly && !readOnly}
				<!-- 🔴 D-W61-3E · U-248.3: his offices are made here — screen 86's three steps, under the till's address. -->
				<Button
					label={m.doctor_offices_new({}, options)}
					tone="contrast"
					bordered={false}
					radius="full"
					hover={false}
					leading={plus}
					href={links.newOffice}
					textClass="text-body-md"
					class="mt-4 self-start"
					data-testid="till-offices-new"
				/>
			{/if}
			<ul aria-labelledby={titleId} data-testid="till-offices-list" class="mt-4 grid gap-3">
				{#each offices.offices as office (office.id)}
					{@render card({
						officeId: office.id,
						href: links.office(office.id),
						badge: office.branch?.seat ? m.till_offices_seat({}, options) : null,
						detail: tillOfficeLine(office, locale),
						testId: `till-offices-office-${office.id}`
					})}
				{/each}
			</ul>
			<p
				data-testid="till-offices-foot"
				class="mt-4 border-t border-line pt-4 text-body-sm text-muted-foreground"
			>
				{tillOnly ? m.till_offices_foot_till_only({}, options) : m.till_offices_foot({}, options)}
			</p>
		{/if}
	</div>
</section>
