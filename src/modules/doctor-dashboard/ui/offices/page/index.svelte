<script lang="ts">
	import PlusIcon from '~icons/lucide/plus';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { DOCTOR_OFFICE_LIMIT } from '$modules/doctor-dashboard/config';
	import { doctorPracticeSettingsSectionLabel } from '$modules/doctor-dashboard/lib/practice-settings';
	import Card from '../components/card.svelte';
	import { useDoctorOffices } from '../hooks';
	import type { DoctorOfficesProps } from '../types';

	let { locale, added, links }: DoctorOfficesProps = $props();

	const options = $derived({ locale });
	const title = $derived(doctorPracticeSettingsSectionLabel('offices', locale));
	const titleId = useId(undefined, 'doctor-offices-title');
	const offices = useDoctorOffices({ locale: () => locale });
	const WAIT_CARDS = [0, 1];
</script>

{#snippet plus()}
	<PlusIcon class="icon-sm" />
{/snippet}

<!-- 🔴 Wave 5.3 · screen 86 «Ιατρεία» (U-231, D-W53-22; `64-switch/sw.js` `ofList`): below 950 a page of its own with «‹»
     to «Ρυθμίσεις ιατρείου» (U-102: never a window); from 950 the right column of the settings, no «‹» (U-217). The
     title and its line, «+ Νέο ιατρείο» (85's «Νέο άρθρο»: out at ten, with «Έχετε 10 ιατρεία, όσα επιτρέπονται.»), the
     offices in the server's order — the first one added «Κύριο» — one under the other (U-112), the one just added marked,
     and at the end what «Κύριο» means. 🔴 D-W53-40: each card opens its office (screen 87). No colour under the pointer (U-100); every word of the server a text node
     (U-65.6). -->
<section
	aria-labelledby={titleId}
	data-testid="doctor-offices"
	data-view={offices.view}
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
			data-testid="doctor-offices-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{title}
		</h2>
		<p data-testid="doctor-offices-lead" class="text-body-md text-muted-foreground">
			{m.doctor_offices_lead({}, options)}
		</p>

		{#if offices.view === 'failed'}
			<div class="mt-4">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => offices.retry()}
					testId="doctor-offices-error"
					actionTestId="doctor-offices-retry"
				/>
			</div>
		{:else if offices.view === 'loading'}
			<div
				data-testid="doctor-offices-loading"
				aria-busy="true"
				aria-label={title}
				class="mt-4 grid gap-3"
			>
				<Skeleton class="h-control-md w-1/3 rounded-full" />
				{#each WAIT_CARDS as card (card)}
					<div aria-hidden="true">
						<Skeleton class="h-row-lg w-full rounded-lg" />
					</div>
				{/each}
			</div>
		{:else}
			<!-- «+ Νέο ιατρείο»: its first step, a page of its own (U-102), already resolved in the page's language. -->
			<Button
				label={m.doctor_offices_new({}, options)}
				tone="contrast"
				bordered={false}
				radius="full"
				hover={false}
				leading={plus}
				href={links.newOffice}
				disabled={offices.full}
				textClass="text-body-md"
				class="mt-4 self-start"
				data-testid="doctor-offices-new"
			/>
			{#if offices.full}
				<p data-testid="doctor-offices-limit" class="mt-1 text-body-sm text-muted-foreground">
					{m.doctor_offices_limit({ count: DOCTOR_OFFICE_LIMIT }, options)}
				</p>
			{/if}
			<ul aria-labelledby={titleId} data-testid="doctor-offices-list" class="mt-4 grid gap-3">
				{#each offices.cards as card (card.id)}
					<Card {locale} {card} added={added === card.id} href={links.office(card.id)} />
				{/each}
			</ul>
			<p
				data-testid="doctor-offices-foot"
				class="mt-4 border-t border-line pt-4 text-body-sm text-muted-foreground"
			>
				{m.doctor_offices_foot({}, options)}
			</p>
		{/if}
	</div>
</section>
