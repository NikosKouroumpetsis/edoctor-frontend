<script lang="ts">
	import CheckIcon from '~icons/lucide/check';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { Spinner } from '$shared/ui/primitives/spinner';
	import { DOCTOR_ONBOARDING_SPECIALTY_SEARCH_MAX_LENGTH } from '$modules/doctor-onboarding/config';
	import { filterDoctorProfessionOptions } from '$modules/doctor-onboarding/lib/professions';
	import { readSpecialtyQuery } from '$modules/doctor-onboarding/lib/validation';
	import { useDoctorProfessions } from '../hooks/use-professions.svelte';

	let {
		locale,
		signedIn,
		chosen,
		onChoose
	}: {
		locale: SupportedLocale;
		/** The catalogue is a signed-in read (B-6). */
		signedIn: boolean;
		/** The specialty that has its ✓, `null` none. */
		chosen: string | null;
		onChoose: (professionalId: string) => void;
	} = $props();

	const options = $derived({ locale });
	const professions = useDoctorProfessions(
		() => locale,
		() => signedIn
	);
	let query = $state('');
	const shown = $derived(filterDoctorProfessionOptions(professions.options, query));
</script>

<!-- 35 · the specialties (record §6.2.4): the search (accents and case aside: «καρδ» ⇒ the three cardiologies), then every
     specialty one under the other, the chosen one with its ✓. Every name is the server's data, shown as text (U-65.6); no
     colour under the pointer (U-100). One list for the sign-up and for the team's correction (wave 7.2, screen 151). -->
<div role="search" class="mb-2">
	<SearchField
		value={query}
		shape="pill"
		placeholder={m.doctor_onboarding_specialty_search_placeholder({}, options)}
		aria-label={m.doctor_onboarding_specialty_search_label({}, options)}
		maxlength={DOCTOR_ONBOARDING_SPECIALTY_SEARCH_MAX_LENGTH}
		autocomplete="off"
		spellcheck={false}
		inputClass="min-h-control-lg"
		onChangeText={(next) => (query = readSpecialtyQuery(next))}
		onClear={() => (query = '')}
		testId="doctor-onboarding-specialty-search"
	/>
</div>
{#if professions.failed}
	<InlineNotice
		variant="danger"
		message={m.doctor_onboarding_frame_load_error({}, options)}
		actionLabel={m.doctor_onboarding_frame_retry({}, options)}
		onAction={professions.retry}
		testId="doctor-onboarding-specialty-error"
	/>
{:else if professions.loading}
	<div class="flex justify-center py-section"><Spinner tone="muted" /></div>
{:else if shown.length === 0}
	<p
		class="py-4 text-body-sm text-muted-foreground"
		role="status"
		data-testid="doctor-onboarding-specialty-none"
	>
		{m.doctor_onboarding_specialty_no_results({}, options)}
	</p>
{:else}
	<ul
		aria-label={m.doctor_onboarding_specialty_list_label({}, options)}
		class="flex flex-col"
		data-testid="doctor-onboarding-specialty-rows"
	>
		{#each shown as option (option.professionalId)}
			<li class="border-b border-border">
				<button
					type="button"
					aria-pressed={option.professionalId === chosen}
					data-testid={`doctor-onboarding-specialty-${option.professionalId}`}
					class="flex min-h-touch w-full flex-row items-center justify-between gap-3 py-2 text-left text-body-md text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:font-semibold"
					onclick={() => onChoose(option.professionalId)}
				>
					<span class="min-w-0">{option.label}</span>
					{#if option.professionalId === chosen}
						<CheckIcon aria-hidden="true" class="icon-md shrink-0" />
					{/if}
				</button>
			</li>
		{/each}
	</ul>
{/if}
