<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { BackofficeFrameLink } from '../types';

	let { links, locale }: { links: BackofficeFrameLink[]; locale: SupportedLocale } = $props();

	const linkClass =
		'relative inline-flex min-h-touch min-w-touch items-center justify-center rounded-md px-2 text-body-sm font-medium text-foreground/80 outline-none focus-visible:ring-3 focus-visible:ring-ring/50';
	// The current tab as the doctor's bar draws it: 600 in the text colour, a 2 line under it.
	const currentClass =
		'font-semibold text-foreground after:absolute after:inset-x-2 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-foreground';
</script>

<!-- Wave 7.1 · screen 141: the team's tabs in the bar's middle from 744, only those whose screen exists. -->
<nav
	aria-label={m.backoffice_frame_tabs({}, { locale })}
	data-slot="backoffice-nav"
	class="flex flex-1 flex-row items-center justify-center gap-6"
>
	{#each links as link (link.key)}
		<!-- The address, already resolved in the page's language. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={link.href}
			aria-current={link.current ? 'page' : undefined}
			data-testid={`backoffice-nav-${link.key}`}
			class={cn(linkClass, link.current && currentClass)}
		>
			{link.label}
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/each}
</nav>
