<script lang="ts">
	import { readServerNow } from '$shared/lib/server-clock';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { tillAppointmentReceiptView } from '$modules/till/lib/appointment-receipt';
	import { tillHomeDay } from '$modules/till/lib/home';
	import TillNewReceiptAsk from '$modules/till/ui/new-receipt';
	import Block from '../components/block.svelte';
	import Row from '../components/row.svelte';
	import { useTillAppointmentReceipt } from '../hooks';
	import type { TillAppointmentReceiptProps } from '../types';

	let { locale, appointment, links, place }: TillAppointmentReceiptProps = $props();

	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	// «σήμερα» of an issued receipt: the platform's today by the server's clock (D-118), read as the box shows.
	const day = tillHomeDay(readServerNow());
	const view = $derived(tillAppointmentReceiptView(appointment, day, locale));
	const press = useTillAppointmentReceipt({
		appointment: () => appointment,
		links: () => links,
		locale: () => locale
	});
	const cut = () => {
		if (!readOnly) void press.cut();
	};
</script>

<!-- 🔴 Wave 6.2 · screen 117 «Απόδειξη από ραντεβού» (D-W62-G7 · G8, U-270.1, U-285.1): the receipt of ONE appointment on the
     doctor's pages, drawn by the till for the screen (a module never imports another, D-W61-03) — on the appointment
     (`detail`, 68) or on a card of «Ολοκληρώθηκαν σήμερα» (`row`, 66). The press is ONE write ⇒ 107; the open one and the
     issued one are links (107, 115). Opening it reads only. -->
{#if place === 'detail'}
	<Block
		{view}
		{locale}
		{readOnly}
		busy={press.busy}
		cartHref={links.cart}
		doneHref={links.done}
		onCut={cut}
	/>
{:else}
	<Row
		receipt={appointment.receipt}
		{locale}
		{readOnly}
		busy={press.busy}
		cartHref={links.cart}
		onCut={cut}
	/>
{/if}
<TillNewReceiptAsk receipt={press.receipt} {locale} />
