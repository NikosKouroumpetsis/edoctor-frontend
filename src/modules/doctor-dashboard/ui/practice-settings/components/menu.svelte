<script lang="ts">
	import LinkIcon from '~icons/lucide/link';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import {
		doctorPracticeSettingsSectionLabel,
		type DoctorPracticeSettingsSection,
		type DoctorPracticeSettingsSectionId
	} from '$modules/doctor-dashboard/lib/practice-settings';

	let {
		locale,
		sections,
		selectedId,
		backHref,
		hrefOf
	}: {
		locale: SupportedLocale;
		sections: readonly DoctorPracticeSettingsSection[];
		/** From 950 the section open beside the menu. */
		selectedId: DoctorPracticeSettingsSectionId | null;
		/** «‹» below 950: «Μενού». */
		backHref: string;
		/** A section's page, already resolved in the page's language (a module knows no route). */
		hrefOf: (section: DoctorPracticeSettingsSection) => string;
	} = $props();

	const options = $derived({ locale });
	const title = $derived(m.doctor_practice_settings_title({}, options));
</script>

<!-- 🔴 D-W53-21 (`64-switch/sw.js` `dsetPage`, `86-offices/shots/m-dset.png`, `w-full-1440.png`; screen 57's menu): below
     950 the page — «‹» to «Μενού», the title, «Όσα ρυθμίζετε μία φορά, και τις ώρες σας.», rows of 56 with their glyph
     (24), their name 16 and «›». From 950 the left column: the title 24 and rows of 48 with the 12 corner, the name 15,
     no «›», no «‹» (U-217) — the open one on the grey pill, bold, `aria-current="page"`. Every row is a link to its
     section's own address. No colour under the pointer (U-100). -->
<div
	data-testid="doctor-practice-settings-menu"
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
			data-testid="doctor-practice-settings-back"
			class="mb-2 split:hidden"
		/>
		<h1
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:mb-4 split:ml-3.5 split:min-h-0 split:text-heading-md"
		>
			{title}
		</h1>
		<p
			data-testid="doctor-practice-settings-lead"
			class="text-body-md text-muted-foreground split:hidden"
		>
			{m.doctor_practice_settings_lead({}, options)}
		</p>
		<nav aria-label={title}>
			<ul class="mt-5 flex flex-col split:mt-0">
				{#each sections as section (section.id)}
					{@const selected = selectedId === section.id}
					<li>
						<!-- The section's address, already resolved (a module knows no route). -->
						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						<a
							href={hrefOf(section)}
							aria-current={selected ? 'page' : undefined}
							data-testid={`doctor-practice-settings-${section.id}`}
							data-selected={selected || undefined}
							class={[
								'flex min-h-row w-full flex-row items-center gap-3.5 text-body-lg text-foreground transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70 split:min-h-touch split:rounded-md split:px-3.5 split:text-body-md',
								selected && 'split:bg-chip split:font-semibold'
							]}
						>
							<span class="grid size-6 shrink-0 place-items-center">
								{#if section.icon === 'house-cross'}
									<HouseCross class="icon-lg" />
								{:else if section.icon === 'link'}
									<LinkIcon aria-hidden="true" data-icon="link" class="icon-lg" />
								{:else}
									<Ionicon name={section.icon} class="icon-lg" />
								{/if}
							</span>
							<span class="flex-1">{doctorPracticeSettingsSectionLabel(section.id, locale)}</span>
							<Ionicon
								name="chevron-forward"
								class="icon-md shrink-0 text-muted-foreground split:hidden"
							/>
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</li>
				{/each}
			</ul>
		</nav>
	</div>
</div>
