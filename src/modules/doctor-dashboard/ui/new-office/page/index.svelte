<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import Confirm from '../components/confirm.svelte';
	import Find from '../components/find.svelte';
	import Pin from '../components/pin.svelte';
	import { useDoctorNewOffice } from '../hooks';
	import type { DoctorNewOfficeProps } from '../types';

	let { locale, step, links, onAdded, edit = null }: DoctorNewOfficeProps = $props();

	const flow = useDoctorNewOffice({
		locale: () => locale,
		onAdded: (officeId) => onAdded(officeId),
		edit: () => edit
	});
	// 🔴 D-W53-40: an office's address opens at the confirmation; a new office at the search.
	const first = $derived(edit ? ('confirm' as const) : ('find' as const));
	// The steps' addresses, already resolved by the page that holds the flow (a module knows no route).
	// eslint-disable-next-line svelte/no-navigation-without-resolve
	const open = (next: Parameters<typeof links.step>[0]) => void goto(links.step(next));

	/** «Άκυρο» of the first step: «Ιατρεία» (🔴 D-W53-40: the office), the address left with the flow. */
	function leave() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(links.offices);
	}

	/** «Άκυρο» of the search: a new office leaves; an office's address goes back to its confirmation, its own again. */
	function cancelSearch() {
		if (!edit) return leave();
		flow.restore();
		open('confirm');
	}

	// A step without the address it needs — a reload, a copied link — gives its place to the first one, once per step
	// (🔴 D-W53-40: an office's address once its read is here; a read that failed leaves for the office).
	// 🔴 D-W53-42: each value read here is a value of its own (the office read again after a write, the same step under a
	// new address, ask nothing), and a write that is done leaves for the office alone — no later navigation wins over it.
	const current = $derived(step);
	const waiting = $derived(flow.waiting);
	const failed = $derived(flow.officeFailed);
	const leaving = $derived(flow.leaving);
	$effect(() => {
		const now = current;
		const wait = waiting;
		const gone = failed;
		if (leaving) return;
		untrack(() => {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			if (gone) void goto(links.offices, { replaceState: true });
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			else if (!wait && !flow.ready(now)) void goto(links.step(first), { replaceState: true });
		});
	});
</script>

<!-- 🔴 Wave 5.3 · screen 86 «Νέο ιατρείο» (U-231, D-W53-03, D-W53-22): the registration's three steps (U-109 / U-110) with
     ONE memory — the address — while the address of the page names the step; each step a page of its own (U-102), below
     950 over the tabs with its own bar (U-81.2), from 950 in the middle of the right column of the settings, no «‹»
     (U-217). 🔴 D-W53-40 (screen 87): the same steps change one office's address, from its confirmation. -->
{#if waiting || !flow.ready(current)}
	<!-- 🔴 D-W53-40: the office's own address is on its way. 🔴 D-W53-42: a step without its address (a reload, a copied
	     link) waits here for its place, never blank. -->
	<div
		data-testid="doctor-new-office-waiting"
		aria-busy="true"
		class="grid gap-3 px-gutter-sm pt-3"
	>
		<Skeleton class="h-control-md w-2/3 rounded-md" />
		<Skeleton class="h-row-lg w-full rounded-md" />
	</div>
{:else if current === 'find'}
	<Find
		{locale}
		{flow}
		officesHref={edit ? links.step('confirm') : links.offices}
		onCancel={() => cancelSearch()}
		onNext={() => open('confirm')}
	/>
{:else if current === 'confirm'}
	<Confirm
		{locale}
		{flow}
		findHref={edit ? links.offices : links.step('find')}
		onBack={() => (edit ? leave() : open('find'))}
		onNext={() => open('pin')}
		onSearch={() => open('find')}
	/>
{:else}
	<Pin {locale} {flow} confirmHref={links.step('confirm')} onBack={() => open('confirm')} />
{/if}
