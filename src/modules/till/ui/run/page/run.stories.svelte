<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { tillSaleRunPage } from '$modules/till/lib/sale-run';
	import View from '../components/view.svelte';
	import { RUN_CART, RUN_SAMPLES, type RunSample } from '$modules/till/lib/sale-run/run.sample';

	const links = {
		till: '/doctor/till',
		cart: `/doctor/till-sale/${RUN_CART}`,
		pay: `/doctor/till-sale/${RUN_CART}/pay`,
		run: (id: string) => `/doctor/till-sale/${RUN_CART}/payments/${id}`,
		done: (id: string) => `/doctor/till-sale/done/${id}`,
		held: (cart: string, id: string) => `/doctor/till-sale/${cart}/payments/${id}?from=${RUN_CART}`,
		fromPay: null
	};

	/** One state of `q13` as the page draws it, its count fixed (161″ · 212″) so every picture is the same. */
	const pageOf = (sample: RunSample, misses = 0, locale: 'el' | 'en' = 'el') =>
		tillSaleRunPage(
			RUN_SAMPLES[sample],
			{ leftMs: RUN_SAMPLES[sample].leftMs, keepWaiting: false, misses, readOnly: false },
			locale
		);

	// 🔴 D-W62-CA (card w62-w12): screen 113's page in every state, for its live check on the web — the test server has no
	// payment that runs and no provider is ever called (D-W62-BE). Light and dark (`theme`), the eight widths (`viewport`).
	const { Story } = defineMeta({
		title: 'Till/113 Card In Progress',
		component: View,
		parameters: { layout: 'fullscreen' },
		args: { locale: 'el', view: 'ready', page: pageOf('send'), links }
	});
</script>

<Story name="Send" exportName="Send" args={{ page: pageOf('send') }} />

<Story name="Wait" exportName="Wait" args={{ page: pageOf('wait') }} />

<Story name="Ask" exportName="Ask" args={{ page: pageOf('ask') }} />

<Story name="Answer" exportName="Answer" args={{ page: pageOf('answer') }} />

<Story name="Pick" exportName="Pick" args={{ page: pageOf('pick') }} />

<Story name="Nopick" exportName="Nopick" args={{ page: pageOf('nopick') }} />

<Story name="Open" exportName="Open" args={{ page: pageOf('open') }} />

<Story name="Openprint" exportName="Openprint" args={{ page: pageOf('openprint') }} />

<Story name="Iphone" exportName="Iphone" args={{ page: pageOf('iphone') }} />

<Story name="Iris" exportName="Iris" args={{ page: pageOf('iris') }} />

<Story
	name="Offline"
	exportName="Offline"
	args={{ page: pageOf('wait', 3), offline: pageOf('wait', 3).offline }}
/>

<Story name="Ended" exportName="Ended" args={{ page: pageOf('ended') }} />

<Story name="Loading" exportName="Loading" args={{ view: 'loading', page: null }} />

<Story
	name="Wait English"
	exportName="WaitEnglish"
	args={{ locale: 'en', page: pageOf('wait', 0, 'en') }}
/>
