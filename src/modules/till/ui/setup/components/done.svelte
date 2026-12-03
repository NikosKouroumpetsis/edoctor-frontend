<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { Button } from '$shared/ui/primitives/button';
	import type { TillSetup } from '../hooks';
	import type { TillSetupLinks } from '../types';
	import Frame from './frame.svelte';

	let {
		setup,
		locale,
		brand,
		links
	}: {
		setup: TillSetup;
		locale: SupportedLocale;
		brand?: Snippet;
		links: TillSetupLinks;
	} = $props();

	const options = $derived({ locale });
	// 🔴 D-W61-AD (`setup.js` `done`): what stays optional, «Όποτε θέλετε»; the card's line only for a card or IRIS chosen
	// without its terminal (D-W61-AG).
	const later = $derived([
		m.till_setup_done_printer({}, options),
		...(setup.cardUnstored ? [m.till_setup_done_card({}, options)] : []),
		m.till_setup_done_logo({}, options)
	]);
</script>

{#snippet footer()}
	{#if links.newReceipt}
		<!-- `setup.js` `done` `.k-two`: «Στο ταμείο» underlined at the start, «Νέα απόδειξη» the round accent at the end. -->
		<div class="flex flex-row items-center justify-between gap-4">
			<!-- The address, already resolved by the screen in the page's language. -->
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href={links.till}
				data-testid="till-setup-to-till"
				class="inline-flex min-h-touch min-w-touch items-center text-body-lg font-semibold text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				{m.till_setup_to_till({}, options)}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
			<Button
				label={m.till_setup_new_receipt({}, options)}
				href={links.newReceipt}
				tone="accent"
				radius="full"
				hover={false}
				textClass="text-body-lg"
				data-testid="till-setup-new-receipt"
				class="laptop:px-cta-inline"
			/>
		</div>
	{:else}
		<!-- 🔴 D-W61-08: no «Νέα απόδειξη» while this client has no receipt of its own — «Στο ταμείο» alone, the round accent. -->
		<div class="flex flex-row justify-stretch laptop:justify-end">
			<Button
				label={m.till_setup_to_till({}, options)}
				href={links.till}
				tone="accent"
				radius="full"
				hover={false}
				textClass="text-body-lg"
				data-testid="till-setup-to-till"
				class="w-full laptop:w-auto laptop:px-cta-inline"
			/>
		</div>
	{/if}
{/snippet}

<!-- 🔴 Wave 6.1 · screen 97, the end «Το ταμείο σας είναι έτοιμο» (D-W61-AD; `setup.js` `done`, `97-setup/shots/m-done.png`,
     `w-done-1440.png`): the ✓ in a dark circle, the title, «Μπορείτε να κόψετε την πρώτη σας απόδειξη.», «Όποτε θέλετε, από
     τις «Ρυθμίσεις ταμείου»» and what stays optional; only «Βοήθεια» on top (no «Αποθήκευση και έξοδος», no progress). -->
<Frame
	{setup}
	{locale}
	{brand}
	title={m.till_setup_done_title({}, options)}
	heading={false}
	{footer}
	testId="till-setup-done"
>
	<div class="flex flex-col">
		<span
			aria-hidden="true"
			class="mb-4 flex size-control-md items-center justify-center rounded-full bg-foreground text-card"
		>
			<Ionicon name="checkmark" class="icon-md" />
		</span>
		<h1 class="mb-2 text-heading-lg font-semibold text-foreground tablet:text-heading-xl">
			{m.till_setup_done_title({}, options)}
		</h1>
		<p class="mb-6 text-body-lg text-muted-foreground">{m.till_setup_done_lead({}, options)}</p>
		<h2 class="mb-3 text-body-lg font-semibold text-foreground">
			{m.till_setup_done_later({}, options)}
		</h2>
		<ul
			class="flex list-disc flex-col gap-2 ps-5 text-body-md text-foreground"
			data-testid="till-setup-done-later"
		>
			{#each later as line (line)}
				<li>{line}</li>
			{/each}
		</ul>
	</div>
</Frame>
