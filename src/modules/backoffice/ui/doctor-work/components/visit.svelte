<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { m } from '$paraglide/messages.js';
	import { DoctorWork, setDoctorWork, useLeaveGuard, useVisit } from '../hooks';
	import type { DoctorVisitProps } from '../types';
	import LeaveDialog from './leave-dialog.svelte';
	import Wait from './wait.svelte';

	let { locale, account, pathOf, isInside, children }: DoctorVisitProps = $props();

	// One account for this component's whole life: the page draws another one for another doctor (`#key`).
	const visit = useVisit({
		...untrack(() => ({ doctorId: account.doctorId, tenantUserId: account.tenantUserId })),
		pathOf: (path) => pathOf(path)
	});
	const work = setDoctorWork(new DoctorWork());
	const guard = useLeaveGuard({ unsaved: () => work.unsaved, isInside: (url) => isInside(url) });
</script>

<!-- The doctor's own pages under what `useVisit` gives them; nothing of theirs is asked before the account is open. -->
{#if visit.ready}
	<QueryClientProvider client={visit.client}>
		{@render children()}
	</QueryClientProvider>
{:else}
	<Wait label={m.backoffice_setup_loading({}, { locale })} />
{/if}
<LeaveDialog open={guard.open} {locale} onStay={() => guard.stay()} onLeave={() => guard.leave()} />
