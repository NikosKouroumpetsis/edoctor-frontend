<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { ErrorState } from '$shared/ui/molecules/error-state';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { staffDoctorContactRows } from '$modules/backoffice/lib/doctors';
	import Approval from '$modules/backoffice/ui/approval';
	import Ban from '$modules/backoffice/ui/ban';
	import Contact from '../components/contact.svelte';
	import Head from '../components/head.svelte';
	import { useDoctor } from '../hooks';
	import type { BackofficeDoctorProps } from '../types';

	let { locale, doctorId, links, licenses, packages, history }: BackofficeDoctorProps = $props();

	const options = $derived({ locale });
	const doctor = useDoctor({ doctorId: () => doctorId });
	const card = $derived(doctor.card);
	// The page is there for visitors only while the doctor is seen in the search (the server's own word for it).
	const publicHref = $derived(
		card?.publicSlug && card.readiness?.publicVisible ? links.publicProfile(card.publicSlug) : null
	);

	// Wave 7.2 · screens 150, 151: the doctor's own pages, worked on by the team; a banned account takes no change.
	const work = $derived.by(() => {
		if (!card || card.banned) return null;
		return card.completedAt === null
			? { label: m.backoffice_registration_action({}, options), href: links.registration }
			: { label: m.backoffice_setup_action({}, options), href: links.setup };
	});

	// Below 950 «‹» goes back to the list where it was left; opened from a link, to the list in place.
	const steps = useHistorySteps('backofficeDoctor');
	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(links.back, 1);
	}
</script>

<!-- A part with reads of its own, under the line every section of the card has. -->
{#snippet part(content: Snippet)}
	<div class="border-t border-line py-5">{@render content()}</div>
{/snippet}

<!-- Wave 7.2 · screens 146 and 149, the card of one doctor (`api-contract.md` «Οθόνες web»; the look of a member's card,
     `prototype/7.1/shots/{d-team,m-member}.png`): from 950 beside the list, below it a page of its own with «‹». The head,
     then «Έγκριση» with «Τι λείπει», the licences, the SMS, the contact, the latest actions and the account. The same
     sections for every doctor — the search alone, the till alone, both, an ended licence, a sign-up left in the middle —
     each saying only what is that doctor's. -->
<article
	data-testid="backoffice-doctor"
	data-state={doctor.state}
	class="mx-auto w-full max-w-split-solo px-gutter-sm pt-3 pb-section-lg tablet:px-0 tablet:pt-section split:max-w-none split:pt-0 split:pb-0"
>
	<IconButton
		icon="chevron-back"
		appearance="tint"
		surface="soft"
		size="sm"
		iconSize="md"
		aria-label={m.backoffice_doctor_back({}, options)}
		href={links.back}
		onclick={back}
		data-testid="backoffice-doctor-back"
		class="mb-3 flex split:hidden"
	/>

	{#if doctor.state === 'ready' && card}
		<Head {card} {locale} {publicHref} {work} />
		<Approval {locale} {card} onRetry={() => doctor.retry()} />
		{#if licenses}{@render part(licenses)}{/if}
		{#if packages}{@render part(packages)}{/if}
		<Contact rows={staffDoctorContactRows(card, locale)} {locale} />
		{#if history}{@render part(history)}{/if}
		<Ban {locale} {card} />
	{:else if doctor.state === 'missing'}
		<EmptyState
			titleAs="h2"
			title={m.backoffice_doctor_missing({}, options)}
			description={m.backoffice_doctor_missing_body({}, options)}
			actionLabel={m.backoffice_doctors_title({}, options)}
			actionHref={links.back}
			class="pt-section"
			testId="backoffice-doctor-missing"
		/>
	{:else if doctor.state === 'denied'}
		<EmptyState
			titleAs="h2"
			title={m.backoffice_doctors_forbidden_title({}, options)}
			description={m.backoffice_doctors_forbidden_body({}, options)}
			class="pt-section"
			testId="backoffice-doctor-denied"
		/>
	{:else if doctor.state === 'failed'}
		<ErrorState
			titleAs="h2"
			title={m.backoffice_doctor_failed_title({}, options)}
			description={m.backoffice_doctors_failed_body({}, options)}
			actionLabel={m.backoffice_doctors_retry({}, options)}
			onActionPress={() => doctor.retry()}
			testId="backoffice-doctor-failed"
		/>
	{:else}
		<div
			role="status"
			aria-busy="true"
			aria-label={m.backoffice_doctor_loading({}, options)}
			data-testid="backoffice-doctor-loading"
			class="grid gap-5"
		>
			<div class="flex flex-row items-center gap-4">
				<Skeleton class="size-row-lg rounded-full" />
				<Skeleton class="h-control-xs w-1/2 rounded-sm" />
			</div>
			<Skeleton class="h-placeholder-lg w-full rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
		</div>
	{/if}
</article>
