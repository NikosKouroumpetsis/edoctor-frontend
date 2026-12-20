<script lang="ts">
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import {
		TillNewCustomer,
		type TillCustomerLinks,
		type TillNewCustomerEnd
	} from '$modules/till/ui/customer';
	import type { TillFixFlow } from '../hooks';

	let {
		locale,
		fix,
		backHref
	}: {
		locale: SupportedLocale;
		fix: TillFixFlow;
		/** «Άλλος πελάτης», the page it opened from (its address in the page's language). */
		backHref: string;
	} = $props();

	const customerLinks = $derived<TillCustomerLinks>({
		list: backHref,
		card: () => backHref,
		step: () => backHref,
		patient: () => backHref,
		documents: () => backHref,
		document: () => backHref
	});

	/**
	 * 🔴 D-W64-51 · D-W64-52 (111's flow of the tax number, `keeps`): the business found in the registry or typed by hand is
	 * kept among the doctor's first, then the invoice takes it by its id — the correction's ONE write; one the doctor holds
	 * already is taken as it is.
	 */
	const end = $derived<TillNewCustomerEnd>({
		keeps: true,
		eyebrow: fix.page?.eyebrow ?? null,
		backHref,
		found: async () => 'failed',
		byHand: async () => 'failed',
		held: async (traderId) =>
			(await fix.chooseOther(traderId, null)) === 'done' ? 'done' : 'failed'
	});
</script>

<!-- 🔴 Wave 6.4 · screen 134 «Νέος πελάτης με ΑΦΜ» (D-W64-51, «όπως στην πώληση»): 111's flow of the tax number — the registry
     of Greece or VIES, «Στοιχεία με το χέρι», a number the doctor holds already — ending in the correction of the invoice. -->
<TillNewCustomer {locale} readOnly={false} links={customerLinks} prefill="" {end} />
