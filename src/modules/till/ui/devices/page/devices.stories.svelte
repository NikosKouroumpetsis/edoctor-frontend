<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { m } from '$paraglide/messages.js';
	import type { TillDevice } from '$modules/till/api/devices';
	import { tillDevicesMeTitle, tillDevicesModel } from '$modules/till/lib/devices';
	import List from '../components/list.svelte';

	/** The prototype's devices of the seat (`print.js` `DV.o1`) at 11:30 of 11 December — synthetic, names of nobody. */
	const NOW = Date.parse('2026-12-11T09:30:00.000Z');
	const SEAT: TillDevice[] = [
		{
			id: '0199c000-0000-7000-8000-0000000000a1',
			name: 'iPhone 15',
			browser: false,
			system: 'ios',
			deviceKey: null,
			printsReceipts: false,
			printer: null,
			printers: 0,
			lastSeenAt: '2026-12-11T09:20:00.000Z',
			lastPrint: null,
			printerAttention: false
		},
		{
			id: '0199c000-0000-7000-8000-0000000000a2',
			name: 'Sunmi V3H ρεσεψιόν',
			browser: false,
			system: 'android',
			deviceKey: null,
			printsReceipts: false,
			printer: { label: 'Ενσωματωμένος εκτυπωτής', paper: 57 },
			printers: 1,
			lastSeenAt: '2026-12-11T09:02:00.000Z',
			lastPrint: { at: '2026-12-11T09:02:00.000Z', failed: true },
			printerAttention: true
		},
		{
			id: '0199c000-0000-7000-8000-0000000000a3',
			name: 'Samsung Galaxy A54 · γραφείο',
			browser: false,
			system: 'android',
			deviceKey: null,
			printsReceipts: false,
			printer: { label: 'Εκτυπωτής Bluetooth', paper: 80 },
			printers: 1,
			lastSeenAt: '2026-12-10T16:40:00.000Z',
			lastPrint: { at: '2026-12-10T16:40:00.000Z', failed: false },
			printerAttention: false
		}
	];
	const LENOVO: TillDevice = {
		id: '0199c000-0000-7000-8000-0000000000a7',
		name: 'Lenovo Tab M10',
		browser: false,
		system: 'android',
		deviceKey: null,
		printsReceipts: false,
		printer: null,
		printers: 0,
		lastSeenAt: '2026-09-12T07:00:00.000Z',
		lastPrint: null,
		printerAttention: false
	};
	const model = (
		devices: TillDevice[],
		browserLabel: string,
		elsewhere: string | null = null,
		locale: 'el' | 'en' = 'el'
	) =>
		tillDevicesModel({
			devices,
			stationId: null,
			elsewhere,
			browserLabel,
			many: true,
			now: NOW,
			locale
		});

	// 🔴 D-W62-CA (wave 6.2) · card w63-w1: the states of 124's sections a browser on the test server does not show by
	// itself — «Αυτός ο browser» of a phone (U-301.1: the user agent of an iPhone), this browser in another office (the
	// 96's), a printer that needs a look, a device not used for long. Light and dark, the widths of the frame.
	const { Story } = defineMeta({
		title: 'Till/124 Devices',
		parameters: { layout: 'fullscreen' }
	});
</script>

{#snippet frame(handheld: boolean, view: ReturnType<typeof model>, locale: 'el' | 'en' = 'el')}
	<main class="mx-auto w-full max-w-form px-gutter-sm pb-section">
		<List
			{locale}
			meTitle={tillDevicesMeTitle(handheld, locale)}
			model={view}
			hrefOf={(id) => (id ? `#${id}` : undefined)}
		/>
		<div class="mt-4 border-t border-line pt-4">
			<p class="text-body-sm text-muted-foreground">{m.till_devices_foot({}, { locale })}</p>
		</div>
	</main>
{/snippet}

<Story name="This Computer" exportName="ThisComputer">
	{#snippet template()}
		{@render frame(false, model(SEAT, 'Chrome σε Mac'))}
	{/snippet}
</Story>

<Story name="This Browser On A Phone" exportName="ThisBrowserOnAPhone">
	{#snippet template()}
		{@render frame(true, model(SEAT, 'Safari σε iPhone'))}
	{/snippet}
</Story>

<Story name="Issues Receipts Elsewhere" exportName="IssuesReceiptsElsewhere">
	{#snippet template()}
		{@render frame(false, model([LENOVO], 'Chrome σε Mac', 'Λεωφ. Κηφισίας 120'))}
	{/snippet}
</Story>

<Story name="No Device Here" exportName="NoDeviceHere">
	{#snippet template()}
		{@render frame(false, model([], 'Chrome σε Mac', 'Λεωφ. Κηφισίας 120'))}
	{/snippet}
</Story>

<Story name="English" exportName="English">
	{#snippet template()}
		{@render frame(false, model(SEAT, 'Chrome on Mac', null, 'en'), 'en')}
	{/snippet}
</Story>
