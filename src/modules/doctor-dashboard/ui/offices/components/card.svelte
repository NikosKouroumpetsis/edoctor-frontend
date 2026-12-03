<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import type { DoctorOfficeCard } from '$modules/doctor-dashboard/lib/offices';

	let {
		locale,
		card,
		added = false,
		href,
		badge,
		detail,
		testId
	}: {
		locale: SupportedLocale;
		card: DoctorOfficeCard;
		/** Added a moment ago: the dark edge of the prototype's `.w-ofcard.new`. */
		added?: boolean;
		/** 🔴 D-W53-40: the office's own page (screen 87), resolved in the page's language. */
		href: string;
		/**
		 * 🔴 D-W61-39 (screen 100 «Έδρα και ιατρεία», the SAME card): the word of the chip in «Κύριο»'s place («Έδρα»), `null`
		 * none; left out, «Κύριο» on the main office (screen 86).
		 */
		badge?: string | null;
		/**
		 * 🔴 D-W61-39: the third line in the week's place (`till.js` `ofcLine`: «Δ.Ο.Υ. … · Εγκατάσταση Ν», or what the office
		 * lacks, pink); left out, the week of screen 86.
		 */
		detail?: { text: string; attention: boolean };
		/** The card's test id; `doctor-office-<id>` by default. */
		testId?: string;
	} = $props();

	const options = $derived({ locale });
	const chip = $derived(
		badge === undefined ? (card.primary ? m.doctor_offices_primary({}, options) : null) : badge
	);
</script>

<!-- 🔴 D-W53-22 (`64-switch/sw.js` `ofCard`, `sw.css` `.w-ofcard`, `86-offices/shots/m-full.png`): one office — the first
     photo (or the house with a cross on the grey tile), «Κύριο» on the first one added (U-231.2), the street and its number
     16 / 600, «Τ.Κ. πόλη · όροφος» 14 muted, and the week in one line or the pink «Χωρίς ώρες: δεν σας κλείνουν ραντεβού
     εδώ». 🔴 D-W53-40 (`sw.js` `of-open`): the whole card is a link to its office (screen 87), with «›» at its end. 🔴
     D-W61-39 (screen 100): the same card with «Έδρα» in «Κύριο»'s place and the till's line in the week's. No colour under
     the pointer (U-100); every word of the server a text node (U-65.6). -->
<li
	data-testid={testId ?? `doctor-office-${card.id}`}
	data-primary={card.primary || undefined}
	data-added={added || undefined}
>
	<!-- The office's address, already resolved in the page's language (a module knows no route). -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		{href}
		data-slot="doctor-office-card"
		class={[
			'flex min-h-touch w-full flex-row items-center gap-3.5 rounded-lg border border-line bg-card py-3 pr-3.5 pl-3 text-foreground transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70',
			added && 'border-foreground ring-1 ring-foreground ring-inset'
		]}
	>
		<span
			aria-hidden="true"
			class="grid size-tile shrink-0 place-items-center overflow-hidden rounded-md bg-chip text-muted-foreground"
		>
			{#if card.photoUrl}
				<img src={card.photoUrl} alt="" class="size-full object-cover" loading="lazy" />
			{:else}
				<HouseCross class="icon-lg" />
			{/if}
		</span>
		<span class="flex min-w-0 flex-1 flex-col gap-0.5">
			{#if chip}
				<span
					data-slot="doctor-office-primary"
					class="mb-1 self-start rounded-full bg-chip px-2.5 text-label-md font-semibold text-foreground"
				>
					{chip}
				</span>
			{/if}
			<span data-slot="doctor-office-title" class="text-body-lg font-semibold">{card.title}</span>
			<span data-slot="doctor-office-line" class="text-body-sm text-muted-foreground"
				>{card.line}</span
			>
			{#if detail}
				<span
					data-slot="doctor-office-detail"
					data-attention={detail.attention || undefined}
					class={['text-body-sm', detail.attention ? 'text-accent' : 'text-foreground']}
					>{detail.text}</span
				>
			{:else if card.hours}
				<span data-slot="doctor-office-hours" class="text-body-sm text-foreground"
					>{card.hours}</span
				>
			{:else}
				<span data-slot="doctor-office-no-hours" class="text-body-sm text-accent">
					{m.doctor_offices_no_hours({}, options)}
				</span>
			{/if}
		</span>
		<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</li>
