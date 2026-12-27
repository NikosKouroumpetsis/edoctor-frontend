<script lang="ts">
	import type { ResolvedPathname } from '$app/types';
	import { goto } from '$app/navigation';
	import { m } from '$paraglide/messages.js';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { splitStaffDoctorsSearch } from '$modules/backoffice/lib/doctors';
	import Card from '../components/card.svelte';
	import { useHome } from '../hooks';
	import type { BackofficeHomeProps } from '../types';

	let { locale, doctorsHref, doctorHref }: BackofficeHomeProps = $props();

	const options = $derived({ locale });
	const home = useHome({ locale: () => locale });
	let words = $state('');

	function search(event: SubmitEvent) {
		event.preventDefault();
		// Only a name goes into the address; a mobile, a tax number or an email goes along in the page's own state.
		const { address, state } = splitStaffDoctorsSearch(words);
		void goto(doctorsHref({ q: address }) as ResolvedPathname, { state });
	}
</script>

<svelte:head>
	<title>{m.backoffice_frame_home({}, options)} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

{#snippet doneGlyph()}
	<StateGlyph name="checkmark-circle-outline" />
{/snippet}
{#snippet errorGlyph()}
	<StateGlyph name="cloud-offline-outline" />
{/snippet}

<!-- Wave 7.1 · screen 141 «Αρχική» (`shots/{d,t,w,m}-home.png`): who is here and which day it is, one search that opens the
     doctors' list with the words, and a card for each thing that waits — two side by side from 950. A card comes with its
     own screen: the payments and the content for review are none yet. -->
<main
	data-testid="backoffice-home"
	data-view={home.view}
	class="mx-auto flex w-full max-w-listing flex-col px-gutter-sm pt-section pb-section tablet:pt-reading-gap"
>
	<h1 class="text-heading-lg font-semibold text-foreground tablet:text-heading-xl">
		{home.greeting}
	</h1>
	<p data-testid="backoffice-home-today" class="mt-1.5 text-body-md text-muted-foreground">
		{home.today}
	</p>
	<form role="search" onsubmit={search} class="mt-5">
		<SearchField
			shape="pill"
			bind:value={words}
			name="q"
			maxlength={100}
			autocomplete="off"
			autocapitalize="none"
			spellcheck="false"
			placeholder={m.backoffice_home_search({}, options)}
			aria-label={m.backoffice_home_search_label({}, options)}
			clearLabel={m.common_clear_search({}, options)}
			onClear={() => (words = '')}
			testId="backoffice-home-search"
		/>
	</form>

	{#if home.view === 'cards'}
		<div class="mt-section grid grid-cols-1 items-start gap-5 split:grid-cols-2">
			{#each home.cards as card (card.key)}
				<Card
					{card}
					allHref={doctorsHref({ filter: card.key })}
					hrefOf={(doctorId) => doctorHref(doctorId, { filter: card.key })}
				/>
			{/each}
		</div>
	{:else if home.view === 'loading'}
		<div
			role="status"
			aria-busy="true"
			aria-label={m.backoffice_frame_loading({}, options)}
			data-testid="backoffice-home-loading"
			class="mt-section grid grid-cols-1 gap-5 split:grid-cols-2"
		>
			{#each ['waiting', 'expiring'] as key (key)}
				<div class="flex flex-col gap-4 rounded-lg border border-line-2 p-5">
					<Skeleton class="h-6 w-1/2 rounded-md" />
					{#each [1, 2, 3] as row (row)}
						<div class="flex flex-row items-center gap-3">
							<Skeleton class="size-avatar-md shrink-0 rounded-full" />
							<Skeleton class="h-control-md w-full rounded-md" />
						</div>
					{/each}
				</div>
			{/each}
		</div>
	{:else if home.view === 'failed'}
		<EmptyState
			titleAs="h2"
			title={m.backoffice_home_failed_title({}, options)}
			description={m.backoffice_home_failed_body({}, options)}
			actionLabel={m.backoffice_frame_retry({}, options)}
			onActionPress={home.retry}
			actionTone="contrast"
			icon={errorGlyph}
			class="pt-section-lg"
			testId="backoffice-home-failed"
			actionTestId="backoffice-home-retry"
		/>
	{:else}
		<EmptyState
			titleAs="h2"
			title={m.backoffice_home_empty_title({}, options)}
			description={m.backoffice_home_empty_body({}, options)}
			icon={doneGlyph}
			class="pt-section-lg"
			testId="backoffice-home-empty"
		/>
	{/if}
</main>
