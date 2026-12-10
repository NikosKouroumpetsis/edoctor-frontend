<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { tillSaleFailPage } from '$modules/till/lib/sale-fail';
	import {
		FAIL_CART,
		FAIL_HELD_CART,
		FAIL_SAMPLES,
		type FailSample
	} from '$modules/till/lib/sale-fail/fail.sample';
	import Fail from '../components/fail.svelte';

	const links = {
		till: '/doctor/till',
		cart: `/doctor/till-sale/${FAIL_CART}`,
		pay: `/doctor/till-sale/${FAIL_CART}/pay`,
		fromPay: null
	};

	/** One case of `q14` as the page draws it, at the server's fixed times (15:08 · 15:12 · 15:14 · 15:18). */
	const pageOf = (sample: FailSample, locale: 'el' | 'en' = 'el') =>
		tillSaleFailPage(FAIL_SAMPLES[sample].run, FAIL_SAMPLES[sample].context, locale);

	// 🔴 D-W62-DC (card w62-w13): screen 114's page in every case the web shows, for its live check — the test server has no
	// uncertain payment and no provider is ever called (D-W62-BE). Light and dark (`theme`), the eight widths (`viewport`).
	const { Story } = defineMeta({
		title: 'Till/114 Payment Not Completed',
		component: Fail,
		parameters: { layout: 'fullscreen' },
		args: { page: pageOf('declined'), links }
	});
</script>

<Story name="Declined" exportName="Declined" args={{ page: pageOf('declined') }} />

<Story name="Failed" exportName="Failed" args={{ page: pageOf('failed') }} />

<Story name="Cancelled" exportName="Cancelled" args={{ page: pageOf('cancelled') }} />

<Story name="Timeout" exportName="Timeout" args={{ page: pageOf('timeout') }} />

<Story name="Noanswer" exportName="Noanswer" args={{ page: pageOf('noanswer') }} />

<Story name="Uncertain" exportName="Uncertain" args={{ page: pageOf('uncertain') }} />

<Story name="Uncpaid" exportName="Uncpaid" args={{ page: pageOf('uncpaid') }} />

<Story name="Uncnot" exportName="Uncnot" args={{ page: pageOf('uncnot') }} />

<Story name="Uncsaid" exportName="Uncsaid" args={{ page: pageOf('uncsaid') }} />

<Story name="Asking" exportName="Asking" args={{ page: pageOf('asking') }} />

<Story name="Choose" exportName="Choose" args={{ page: pageOf('choose') }} />

<Story
	name="Held"
	exportName="Held"
	args={{
		page: pageOf('held'),
		links: {
			till: links.till,
			cart: `/doctor/till-sale/${FAIL_HELD_CART}`,
			pay: `/doctor/till-sale/${FAIL_HELD_CART}/pay`,
			fromPay: links.pay
		}
	}}
/>

<Story name="Devwait" exportName="Devwait" args={{ page: pageOf('devwait') }} />

<Story name="Review" exportName="Review" args={{ page: pageOf('review') }} />

<Story name="Lost" exportName="Lost" args={{ page: pageOf('lost') }} />

<Story
	name="Uncertain English"
	exportName="UncertainEnglish"
	args={{ page: pageOf('uncertain', 'en') }}
/>
