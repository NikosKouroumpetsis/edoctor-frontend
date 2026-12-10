<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';

	let { locale }: { locale: SupportedLocale } = $props();

	const options = $derived({ locale });
</script>

<!-- 🔴 D-W62-58 (`sale.js` `custPane`, `.w-next`; `119-customer.html` «Από πού ανοίγει»): from 1128, beside a list with
     businesses and none chosen, the right column says what it is for — «Ο πελάτης» and «Διαλέξτε μια επιχείρηση από τη
     λίστα.». Never below 1128 (the list is the page), never beside an empty list (U-139.1: one column then). -->
<div
	data-testid="till-customer-choose"
	class="flex min-h-placeholder-lg flex-col items-center justify-center gap-1 px-gutter-sm pt-section text-center"
>
	<p class="text-body-lg font-semibold text-foreground">
		{m.till_setup_customer_title({}, options)}
	</p>
	<p class="text-body-md text-muted-foreground">{m.till_setup_customer_choose({}, options)}</p>
</div>
