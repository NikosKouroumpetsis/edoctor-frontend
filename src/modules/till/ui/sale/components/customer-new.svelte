<script lang="ts">
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { tillSaleSeriesLine } from '$modules/till/lib/sale';
	import {
		TillNewCustomer,
		type TillCustomerLinks,
		type TillNewCustomerByHand,
		type TillNewCustomerEnd
	} from '$modules/till/ui/customer';
	import type { TillSale } from '../hooks';
	import type { TillSaleLinks } from '../types';

	let { sale, locale, links }: { sale: TillSale; locale: SupportedLocale; links: TillSaleLinks } =
		$props();

	const standing = getDoctorStandingOptional();
	const readOnly = $derived(standing?.tillReadOnly ?? false);
	const back = $derived(links.customerBusiness);
	const customerLinks = $derived<TillCustomerLinks>({
		list: back,
		card: () => back,
		step: () => back,
		patient: () => back,
		documents: () => back,
		document: () => back
	});

	/** 🔴 D-W62-A4: the details typed by hand, trimmed, for this receipt only (the optional ones `null` when empty). */
	function byHand(details: TillNewCustomerByHand) {
		return sale.chooseBusiness({
			kind: 'manual',
			details: {
				taxNumber: details.taxNumber,
				name: details.name.trim(),
				address: details.address.trim(),
				postalCode: details.postalCode.trim(),
				city: details.city.trim(),
				taxOffice: details.taxOffice.trim() || null,
				activity: details.activity.trim() || null
			}
		});
	}

	const end = $derived<TillNewCustomerEnd>({
		eyebrow: tillSaleSeriesLine(sale.cart?.series ?? null, locale),
		backHref: back,
		found: (receiptId, keep) => sale.chooseBusiness({ kind: 'registry', receiptId, keep }, keep),
		byHand,
		held: (traderId, how) => sale.chooseBusiness({ kind: 'trader', traderId }, how !== 'held')
	});
</script>

<TillNewCustomer {locale} {readOnly} links={customerLinks} prefill="" {end} />
