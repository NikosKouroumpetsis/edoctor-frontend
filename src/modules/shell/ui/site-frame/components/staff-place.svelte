<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { IoniconName } from '$shared/ui/icons/ionicon';
	import { MenuRow } from '$shared/ui/molecules/menu-row';
	import { Button } from '$shared/ui/primitives/button';
	import type { StaffPlace } from '../lib/frame';
	import type { AccountEntry, FrameMessageOptions } from '../types';

	let {
		place,
		entries,
		messageOptions,
		onSignOut
	}: {
		/** `menu`: «Προφίλ», the same rows as the menu from 744; `notice`: any other page of a patient's account. */
		place: StaffPlace;
		entries: AccountEntry[];
		messageOptions: FrameMessageOptions;
		onSignOut: () => void;
	} = $props();

	const icons: Partial<Record<AccountEntry['key'], IoniconName>> = {
		backoffice: 'briefcase-outline',
		help: 'help-circle-outline',
		'sign-out': 'log-out-outline'
	};
	const title = $derived(
		place === 'menu'
			? m.profile_page_title({}, messageOptions)
			: m.auth_staff_account_title({}, messageOptions)
	);
</script>

<svelte:head>
	<title>{title} | eDoctor</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- Wave 7.1 · screen 140: a member of the eDoctor team on a page of a patient's account. -->
<main
	data-testid={`staff-place-${place}`}
	class="min-h-page bg-card px-gutter-sm pt-3 pb-results-list-end tablet:pt-section tablet:pb-pane-inset-lg"
>
	{#if place === 'menu'}
		<div class="mx-auto flex w-full max-w-form flex-col">
			<h1
				class="flex min-h-touch items-center text-heading-md font-semibold text-foreground tablet:text-heading-xl"
			>
				{title}
			</h1>
			<div class="mt-5 flex flex-col">
				{#each entries as entry (entry.key)}
					<MenuRow
						icon={icons[entry.key] ?? 'person-outline'}
						label={entry.label}
						href={entry.kind === 'link' ? entry.href : undefined}
						onclick={entry.kind === 'sign-out' ? onSignOut : undefined}
						chevron={entry.kind === 'link'}
						testId={`staff-menu-${entry.key}`}
					/>
				{/each}
			</div>
		</div>
	{:else}
		<div
			class="mx-auto flex w-full max-w-form flex-col items-center gap-3 pt-section text-center tablet:pt-pane-inset-lg"
		>
			<h1 class="text-heading-md font-semibold text-foreground tablet:text-heading-lg">{title}</h1>
			<p class="text-body-lg text-muted-foreground">
				{m.auth_staff_account_body({}, messageOptions)}
			</p>
			<Button
				label={m.auth_staff_account_sign_out({}, messageOptions)}
				data-testid="staff-notice-sign-out"
				class="mt-3"
				textClass="text-body-lg"
				onclick={onSignOut}
			/>
		</div>
	{/if}
</main>
