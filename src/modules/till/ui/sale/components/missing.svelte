<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { tillSaleMissingBox } from '$modules/till/lib/sale-appointment';
	import type { TillSaleAppointmentItem } from '../hooks';

	let { item, locale }: { item: TillSaleAppointmentItem; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
</script>

<!-- 🔴 D-W62-GA (`sale.js:1508-1510` `apMissCards`, `117-appt/shots/w-cartnoitem-1440.png`): under the items, a warm box for
     each service of the appointment without an item — its name, that the appointment's price stays, «Διαλέξτε είδος»
     (outlined, the window). «Πληρωμή» waits with its reason (D-W62-GA). Words only. -->
{#each item.missing as service (service.serviceId)}
	{@const box = tillSaleMissingBox(service, locale)}
	{#snippet pick()}
		<Button
			tone="outline"
			radius="full"
			hover={false}
			label={m.payments_sale_appointment_pick({}, options)}
			aria-haspopup="dialog"
			onclick={() => item.open(service.serviceId)}
			data-testid="till-sale-missing-pick"
		/>
	{/snippet}
	<div data-testid="till-sale-missing" data-service={service.serviceId} class="mt-4">
		<NoticeCard tone="warm" title={box.title} lines={[box.body]} action={pick} />
	</div>
{/each}
