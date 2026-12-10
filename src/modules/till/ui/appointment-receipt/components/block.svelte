<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { ButtonStack, type ButtonStackAction } from '$shared/ui/molecules/button-stack';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import type { TillAppointmentReceiptView } from '$modules/till/lib/appointment-receipt';

	let {
		view,
		locale,
		readOnly,
		busy,
		cartHref,
		doneHref,
		onCut
	}: {
		view: TillAppointmentReceiptView;
		locale: SupportedLocale;
		/** 🔴 D-W62-01: an ended licence reads what exists — no «Συνέχεια» of an open receipt. */
		readOnly: boolean;
		/** «Απόδειξη {ποσό}» on its way. */
		busy: boolean;
		cartHref: (cartId: string) => string;
		doneHref: (documentId: string) => string;
		onCut: () => void;
	} = $props();

	const options = $derived({ locale });
	const actions = $derived.by((): ButtonStackAction[] => {
		if (view.kind === 'none') {
			return [
				{
					id: 'cut',
					label: view.action,
					emphasis: true,
					loading: busy,
					disabled: busy,
					onPress: onCut,
					testId: 'till-appointment-receipt-cut'
				}
			];
		}
		if (view.kind === 'open') {
			return readOnly
				? []
				: [
						{
							id: 'resume',
							label: m.till_home_open_resume({}, options),
							emphasis: true,
							href: cartHref(view.cartId),
							testId: 'till-appointment-receipt-resume'
						}
					];
		}
		// 🔴 D-W62-E4 · CE (`ui/done/hooks/use-done.svelte.ts:80-83`): an ended licence's 115 is «Ταμείο» — no way to it.
		return readOnly
			? []
			: [
					{
						id: 'view',
						label: m.payments_appointment_receipt_view({}, options),
						href: doneHref(view.documentId),
						testId: 'till-appointment-receipt-view'
					}
				];
	});
</script>

{#snippet press()}
	<ButtonStack {actions} />
{/snippet}

<!-- 🔴 D-W62-G7 (`sale.js:1424-1431` `apReceipt`, `117-appt/shots/w-appt-1440.png`, `m-apptissued.png`): the appointment's
     «Απόδειξη» under what asks for an answer — the outcome's own box (`.a-note.plain`): to cut it («Απόδειξη {ποσό}», dark),
     open («Συνέχεια», dark, its 107), issued (its number, way and hour, «Δείτε την απόδειξη» outlined, its 115). Words only. -->
<div data-testid="till-appointment-receipt" data-state={view.kind} class="mb-4">
	<NoticeCard
		tone="neutral"
		title={view.title}
		lines={view.line ? [view.line] : []}
		action={actions.length > 0 ? press : undefined}
	/>
</div>
