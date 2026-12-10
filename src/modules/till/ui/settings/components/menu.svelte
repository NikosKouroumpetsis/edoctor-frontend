<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import {
		isTillSettingsLink,
		tillSettingsLinkLabel,
		tillSettingsRowKey,
		tillSettingsSectionLabel,
		type TillSettingsLinkId,
		type TillSettingsRow,
		type TillSettingsSectionId
	} from '$modules/till/lib/settings';

	let {
		locale,
		groups,
		selectedId,
		backHref,
		hrefOf,
		linkHrefOf,
		needsAttention,
		note
	}: {
		locale: SupportedLocale;
		groups: readonly (readonly TillSettingsRow[])[];
		/** From 950 the section open beside the menu. */
		selectedId: TillSettingsSectionId | null;
		/** «‹» below 950: «Μενού». */
		backHref: string;
		/** A section's page, already resolved in the page's language (a module knows no route). */
		hrefOf: (id: TillSettingsSectionId) => string;
		/** 🔴 D-W62-46: where a row that leads out of the settings goes, already resolved by the screen. */
		linkHrefOf: (id: TillSettingsLinkId) => string;
		/** A section whose step is missing: the dot on its glyph. */
		needsAttention: (id: TillSettingsSectionId) => boolean;
		/** What stands under the lead below 950 (the note of an ended licence). */
		note?: Snippet;
	} = $props();

	const options = $derived({ locale });
	const title = $derived(m.till_settings_title({}, options));
</script>

<!-- 🔴 Wave 6.1 · screen 98 (D-W61-2I, U-252; `review/wave6/till.js` `tsetPage`, `till.css` `.k-tset`,
     `98-settings/shots/m-list.png`, `w-1440.png`; the menu of «Ρυθμίσεις ιατρείου», screen 57's): below 950 the page — «‹»
     to «Μενού», the title, «Όσα ρυθμίζετε μία φορά, και τα είδη σας.», rows of 56 with their glyph (24), their name 16 and
     «›». From 950 the left column: the title 24 and rows of 48 with the 12 corner, the name 15, no «›», no «‹» (U-217) — the
     open one on the grey pill, bold, `aria-current="page"`. The groups are told apart by ONE line, no titles, the same
     space over and under each line (the prototype's own fix, measured at 950 / 1440 / 2560). A step that is missing wears
     the 8 dot on its glyph (`.p-row .ic i`), never before «›». Every row is a link to its section's own address. No colour
     under the pointer (U-100). 🔴 D-W62-46: «Πελατολόγιο» after «Είδη και τιμές» is a row of the same look that leads OUT
     (the doctor's «Πελατολόγιο» at «Επιχειρήσεις», screen 118): never open beside the list, never a dot. -->
<div
	data-testid="till-settings-menu"
	class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
>
	<div class="mx-auto w-full max-w-form split:max-w-none">
		<IconButton
			icon="chevron-back"
			appearance="tint"
			surface="soft"
			size="sm"
			iconSize="md"
			aria-label={m.doctor_my_profile_back({}, options)}
			href={backHref}
			data-testid="till-settings-back"
			class="mb-2 split:hidden"
		/>
		<h1
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:mb-4 split:ml-3.5 split:min-h-0 split:text-heading-md"
		>
			{title}
		</h1>
		<p data-testid="till-settings-lead" class="text-body-md text-muted-foreground split:hidden">
			{m.till_settings_lead({}, options)}
		</p>
		{@render note?.()}
		<nav aria-label={title}>
			<div class="mt-5 flex flex-col gap-2 split:mt-0">
				{#each groups as group, index (group[0] ? tillSettingsRowKey(group[0]) : index)}
					<ul
						data-testid={`till-settings-group-${index}`}
						class={['flex flex-col', index > 0 && 'border-t border-line pt-2']}
					>
						{#each group as row (tillSettingsRowKey(row))}
							{@const link = isTillSettingsLink(row) ? row.link : null}
							{@const section = isTillSettingsLink(row) ? null : row.id}
							{@const selected = section !== null && selectedId === section}
							{@const attention = section !== null && needsAttention(section)}
							<li>
								<!-- The section's address, already resolved (a module knows no route). -->
								<!-- eslint-disable svelte/no-navigation-without-resolve -->
								<a
									href={link ? linkHrefOf(link) : section ? hrefOf(section) : undefined}
									aria-current={selected ? 'page' : undefined}
									data-testid={`till-settings-${tillSettingsRowKey(row)}`}
									data-link={link ? '' : undefined}
									data-selected={selected || undefined}
									data-attention={attention || undefined}
									class={[
										'flex min-h-row w-full flex-row items-center gap-3.5 text-body-lg text-foreground transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70 split:min-h-touch split:rounded-md split:px-3.5 split:text-body-md',
										selected && 'split:bg-chip split:font-semibold'
									]}
								>
									<span class="relative grid size-6 shrink-0 place-items-center">
										<Ionicon name={row.icon} class="icon-lg" />
										{#if attention}
											<span
												aria-hidden="true"
												data-slot="till-settings-dot"
												class="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-accent"
											></span>
										{/if}
									</span>
									<span class="flex-1"
										>{link
											? tillSettingsLinkLabel(link, locale)
											: section
												? tillSettingsSectionLabel(section, locale)
												: ''}</span
									>
									<Ionicon
										name="chevron-forward"
										class="icon-md shrink-0 text-muted-foreground split:hidden"
									/>
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							</li>
						{/each}
					</ul>
				{/each}
			</div>
		</nav>
	</div>
</div>
