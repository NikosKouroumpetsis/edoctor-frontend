<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { browser } from '$app/env';
	import { m } from '$paraglide/messages.js';
	import { ApiError } from '$shared/lib/http';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { ErrorState } from '$shared/ui/molecules/error-state';
	import { staffDoctorQuery } from '$modules/backoffice/api/doctors';
	import { staffDoctorName } from '$modules/backoffice/lib/doctors';
	import Bar from '../components/bar.svelte';
	import Visit from '../components/visit.svelte';
	import Wait from '../components/wait.svelte';
	import type { DoctorWorkProps, DoctorWorkState } from '../types';

	let { locale, doctorId, cardHref, areas, pathOf, isInside, children }: DoctorWorkProps = $props();

	const options = $derived({ locale });
	// The card says whose account it is and whether it may be worked on; read again after every write, it stays as it was.
	const card = createQuery(() => ({ ...staffDoctorQuery(doctorId), enabled: browser }));
	const read = $derived({ data: card.data, error: card.error, isSuccess: card.isSuccess });
	const view = $derived.by((): DoctorWorkState => {
		const status = read.error instanceof ApiError ? read.error.status : null;
		if (status === 404) return 'missing';
		if (status === 403) return 'denied';
		if (read.data) return read.data.banned ? 'banned' : 'ready';
		if (status === 401) return 'loading';
		return read.error || read.isSuccess ? 'failed' : 'loading';
	});
</script>

<!-- Wave 7.2 · screens 150 and 151 (`api-contract.md` §Η): the team at a doctor's own pages. The bar says whose they are at
     every width; under it the pages themselves, drawn by the screen, once the account is known and nothing of another doctor's
     is still being written. -->
<div data-testid="doctor-work" data-state={view} class="split:work-bar-room">
	<Bar {locale} name={read.data ? staffDoctorName(read.data, locale) : null} {cardHref} {areas} />
	{#if view === 'ready' && read.data}
		{#key read.data.tenantUserId}
			<Visit {locale} account={read.data} {pathOf} {isInside} {children} />
		{/key}
	{:else if view === 'loading'}
		<Wait label={m.backoffice_setup_loading({}, options)} />
	{:else if view === 'failed'}
		<ErrorState
			titleAs="h1"
			title={m.backoffice_doctor_failed_title({}, options)}
			description={m.backoffice_doctors_failed_body({}, options)}
			actionLabel={m.backoffice_doctors_retry({}, options)}
			onActionPress={() => void card.refetch()}
			testId="doctor-work-failed"
		/>
	{:else}
		<EmptyState
			titleAs="h1"
			title={view === 'banned'
				? m.backoffice_setup_banned_title({}, options)
				: view === 'missing'
					? m.backoffice_doctor_missing({}, options)
					: m.backoffice_doctors_forbidden_title({}, options)}
			description={view === 'banned'
				? m.backoffice_setup_banned_body({}, options)
				: view === 'missing'
					? m.backoffice_doctor_missing_body({}, options)
					: m.backoffice_doctors_forbidden_body({}, options)}
			actionLabel={m.backoffice_setup_back({}, options)}
			actionHref={cardHref}
			class="pt-section"
			testId={`doctor-work-${view}`}
		/>
	{/if}
</div>
