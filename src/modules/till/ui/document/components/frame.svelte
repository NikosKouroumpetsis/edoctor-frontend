<script lang="ts">
	import type { Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { m } from '$paraglide/messages.js';
	import { breakpoints } from '$shared/design/tokens';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';

	let {
		locale,
		till,
		pillsBelow = false,
		children
	}: {
		locale: SupportedLocale;
		/** «Ταμείο» (96), the screen's address. */
		till: string;
		/**
		 * 🔴 D-W64-A8 (screen 139, `139-person/shots/m-who-pt.png`, `w-768.png`): the pills below 1128 too — the list for one
		 * person stands under them at every width (a document alone does not).
		 */
		pillsBelow?: boolean;
		/** The page's `SplitView`, which fills what the bar and the pills leave (`laptop:flex-1 laptop:min-h-0`). */
		children: Snippet;
	} = $props();

	const options = $derived({ locale });
	// From 1128 alone, as the list beside it: below it the page stands alone with «‹».
	const wide = new MediaQuery(`(min-width: ${breakpoints.laptop}px)`, false);

	// 🔴 D-W64-1D: the pills of 96 — «Παραστατικά» chosen; «Ταμείο» is 96's own address.
	const pills = $derived([
		{ label: m.doctor_dashboard_tabs_till({}, options), value: 'till' },
		{ label: m.till_documents_pill({}, options), value: 'docs' }
	]);
	function choosePill(value: string) {
		// The screen's address, already resolved (a module knows no route).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		if (value === 'till') void goto(till);
	}
</script>

<!-- 🔴 w64-w3e F6 (`131-doc/shots/w-1440-full.png`, `132-credit/shots/w-1440.png`, `docs.js` `docsTab`, `docs.css:9-12`):
     from 1128 96's pills where 130 has them — in the middle under the bar, over the list and what it opened, a line under
     them — and the two columns in the rest of the screen, each scrolling on its own. Below 1128 the page alone, no pills.
     Beside 131 and beside 132 alike. -->
<div
	data-testid="till-document-frame"
	class="laptop:mx-auto laptop:flex laptop:h-split laptop:w-full laptop:max-w-wide laptop:flex-col"
>
	{#if wide.current || pillsBelow}
		<div
			data-testid="till-document-pills"
			class="flex shrink-0 flex-row justify-center border-b border-border/60 px-gutter-sm pt-4 pb-2.5"
		>
			<PillTabs
				variant="solid"
				tabs={pills}
				value="docs"
				onChange={choosePill}
				aria-label={m.doctor_dashboard_tabs_till({}, options)}
				testIdPrefix="till-document-pill"
			/>
		</div>
	{/if}
	{@render children()}
</div>
