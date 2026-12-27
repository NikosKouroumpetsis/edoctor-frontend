<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import { visitInitials } from '$shared/ui/molecules/visit-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Avatar, AvatarFallback, AvatarImage } from '$shared/ui/primitives/avatar';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { StaffDoctorCard } from '$modules/backoffice/api/doctors';
	import {
		staffDoctorName,
		staffDoctorPlace,
		staffDoctorTags
	} from '$modules/backoffice/lib/doctors';

	let {
		card,
		locale,
		publicHref,
		work
	}: {
		card: StaffDoctorCard;
		locale: SupportedLocale;
		/** The doctor's page as every visitor sees it; `null` while it is not open to them. */
		publicHref: string | null;
		/** «Συνέχεια εγγραφής» or «Ρύθμιση γιατρού», in words and resolved; `null` for a banned account, which takes neither. */
		work: { label: string; href: string } | null;
	} = $props();

	const options = $derived({ locale });
	const name = $derived(staffDoctorName(card, locale));
	const place = $derived(staffDoctorPlace(card));
</script>

<!-- The head of the card, screen 73's (the circle 72, the name, a line, the tags): the photo or the first letters, the name,
     the specialty and the city, where the account stands, and «Δημόσιο προφίλ» only while a visitor can open it. -->
<div data-testid="doctor-head" class="mb-6 flex flex-row items-start gap-4">
	<Avatar size="xl" class="size-row-lg" aria-hidden="true">
		{#if card.avatarUrl}
			<AvatarImage src={card.avatarUrl} alt="" />
		{/if}
		<AvatarFallback class="text-heading-md text-foreground">
			{card.name ? visitInitials(card.name) : '–'}
		</AvatarFallback>
	</Avatar>
	<div class="flex min-w-0 flex-1 flex-col items-start">
		<h1
			data-testid="doctor-name"
			class="text-heading-md font-semibold wrap-anywhere text-foreground tablet:text-heading-lg"
		>
			{name}
		</h1>
		{#if place}
			<p data-testid="doctor-place" class="mt-1 text-body-md text-muted-foreground">{place}</p>
		{/if}
		<div data-testid="doctor-tags" class="mt-2 flex flex-row flex-wrap gap-1.5">
			{#each staffDoctorTags(card, locale) as tag (tag.id)}
				<StatusPill pill={tag} testId={`doctor-tag-${tag.id}`} />
			{/each}
		</div>
		{#if work}
			<Button
				label={work.label}
				href={work.href}
				tone="outline"
				radius="full"
				hover={false}
				data-testid="doctor-work"
				class="mt-4"
			/>
		{/if}
		{#if publicHref}
			<TextButton
				label={m.backoffice_doctor_public({}, options)}
				aria-label={m.backoffice_doctor_public_label({}, options)}
				tone="foreground"
				underline
				textClass="text-body-sm underline-offset-3"
				href={publicHref}
				target="_blank"
				rel="noopener"
				data-testid="doctor-public"
				class="-mb-3"
			/>
		{/if}
	</div>
</div>
