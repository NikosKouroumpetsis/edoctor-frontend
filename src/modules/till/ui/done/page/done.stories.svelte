<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { tillSaleDoneAgain, tillSaleDonePage } from '$modules/till/lib/sale-done';
	import {
		DONE_AGAIN_SAMPLES,
		DONE_BROWSER_STATION,
		DONE_SAMPLES,
		sampleIssued,
		type DoneSample
	} from '$modules/till/lib/sale-done/done.sample';
	import Again from '../components/again.svelte';
	import View from '../components/view.svelte';

	const links = { till: '/doctor/till', cart: (cartId: string) => `/doctor/till-sale/${cartId}` };

	/**
	 * One state of `q15` as the page draws it — the prototype's 15:08, MARK and a synthetic QR link (`example.test`); 🔴
	 * D-W63-6S this browser's own station is the samples' `DONE_BROWSER_STATION`.
	 */
	const pageOf = (sample: DoneSample, locale: 'el' | 'en' = 'el') =>
		tillSaleDonePage(
			DONE_SAMPLES[sample].issued,
			{
				givenInCents: DONE_SAMPLES[sample].givenInCents,
				ownStationId: DONE_BROWSER_STATION
			},
			locale
		);
	/** «Στείλτε ξανά» open on a state of `q15` (`again`, `againnew`). */
	const againOf = (sample: 'again' | 'againnew') =>
		tillSaleDoneAgain(
			DONE_SAMPLES[sample].issued,
			DONE_AGAIN_SAMPLES[sample].followUp,
			DONE_AGAIN_SAMPLES[sample].draft,
			'el'
		);
	const older = tillSaleDonePage(
		sampleIssued({ issuedAt: Date.parse('2026-11-16T13:08:00.000Z') }),
		{ givenInCents: null },
		'el'
	);

	// 🔴 D-W62-EB (card w62-w14): screen 115's page in every state of `q15`, for its live check beside the test server's issued
	// receipts (read only): light and dark (`theme`), the eight widths (`viewport`). The receipt the browser prints has its own
	// stories (`ui/receipt/page/receipt.stories.svelte`, D-W62-E9; its own slice since D-W63-41, 127's A4 preview too).
	const { Story } = defineMeta({
		title: 'Till/115 Receipt Issued',
		component: View,
		parameters: { layout: 'fullscreen' },
		args: { locale: 'el', view: 'ready', page: pageOf('cash'), links }
	});
</script>

<Story name="Cash" exportName="Cash" args={{ page: pageOf('cash') }} />

<Story name="Cashgiven" exportName="Cashgiven" args={{ page: pageOf('cashgiven') }} />

<Story name="Card" exportName="Card" args={{ page: pageOf('card') }} />

<Story name="Sending" exportName="Sending" args={{ page: pageOf('sending') }} />

<Story name="Deferred" exportName="Deferred" args={{ page: pageOf('deferred') }} />

<Story name="Claimed" exportName="Claimed" args={{ page: pageOf('claimed') }} />

<Story name="Rejected" exportName="Rejected" args={{ page: pageOf('rejected') }} />

<Story name="Smsfail" exportName="Smsfail" args={{ page: pageOf('smsfail') }} />

<Story name="Again" exportName="Again" args={{ page: pageOf('again') }}>
	{#snippet template(args)}
		<View {...args} />
		<Again locale="el" open state="ready" again={againOf('again')} />
	{/snippet}
</Story>

<Story name="Againnew" exportName="Againnew" args={{ page: pageOf('againnew') }}>
	{#snippet template(args)}
		<View {...args} />
		<Again
			locale="el"
			open
			state="ready"
			again={againOf('againnew')}
			phone={DONE_AGAIN_SAMPLES.againnew.draft.phone}
		/>
	{/snippet}
</Story>

<Story name="Sunmi" exportName="Sunmi" args={{ page: pageOf('sunmi') }} />

<!-- 🔴 D-W63-6A (card w63-w6, screen 129, `sale.js:502-516`): a device's print as the web sees it, for its live check. -->
<Story name="Wwait" exportName="Wwait" args={{ page: pageOf('wwait') }} />

<Story name="Wfail" exportName="Wfail" args={{ page: pageOf('wfail') }} />

<Story name="Woff" exportName="Woff" args={{ page: pageOf('woff') }} />

<Story name="Wexpired" exportName="Wexpired" args={{ page: pageOf('wexpired') }} />

<Story name="Wdone" exportName="Wdone" args={{ page: pageOf('wdone') }} />

<!-- 🔴 D-W63-6S (card w63-w6c): a browser's print — this browser's own waiting and printed, another computer's waiting. -->
<Story name="Bown" exportName="Bown" args={{ page: pageOf('bown') }} />

<Story name="Bprinted" exportName="Bprinted" args={{ page: pageOf('bprinted') }} />

<Story name="Belse" exportName="Belse" args={{ page: pageOf('belse') }} />

<Story name="Invoice" exportName="Invoice" args={{ page: pageOf('invoice') }} />

<Story name="Irisr" exportName="Irisr" args={{ page: pageOf('irisr') }} />

<Story name="Older Day" exportName="OlderDay" args={{ page: older }} />

<Story name="Loading" exportName="Loading" args={{ view: 'loading', page: null }} />

<Story name="Failed" exportName="Failed" args={{ view: 'failed', page: null }} />

<Story
	name="Card English"
	exportName="CardEnglish"
	args={{ locale: 'en', page: pageOf('card', 'en') }}
/>
