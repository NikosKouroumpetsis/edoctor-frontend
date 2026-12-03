<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { tillLicenceNote } from '$modules/till/lib/licence';
	import type { TillLicenceNoteProps } from '../types';

	let {
		locale,
		endsAt,
		place = 'settings',
		accountHref,
		testId,
		class: className
	}: TillLicenceNoteProps = $props();

	const note = $derived(tillLicenceNote(endsAt, locale, place));
</script>

<!-- 🔴 Wave 6.1 · D-W61-2K · U-245.7 (`review/wave6/till.js` `tsNote`, `98-settings/shots/m-list-expired.png`,
     `w-1440-expired.png`): at the top of every page of the till while its licence is ended — «Η άδεια ταμείου έληξε στις
     …», «Οι ρυθμίσεις φαίνονται, αλλά δεν αλλάζουν μέχρι να ανανεωθεί η άδεια.» and its way on, «Λογαριασμός γιατρού»
     (screen 94; the notice of «Σήμερα»'s look and button, D-W53-108.8). Every word a text node (U-65.6). -->
{#if note}
	{#snippet toAccount()}
		<Button
			tone="outline"
			hover={false}
			label={m.doctor_practice_settings_account({}, { locale })}
			href={accountHref}
			data-testid={`${testId}-account`}
		/>
	{/snippet}
	<NoticeCard
		tone="warm"
		title={note.title}
		lines={note.lines}
		action={toAccount}
		{testId}
		class={className}
	/>
{/if}
