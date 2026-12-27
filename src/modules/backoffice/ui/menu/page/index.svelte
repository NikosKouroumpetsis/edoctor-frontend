<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { getSessionOptional } from '$shared/state/session';
	import { MenuRow } from '$shared/ui/molecules/menu-row';
	import { buildBackofficeMenuGroups } from '$modules/backoffice/lib/menu';
	import type { BackofficeMenuProps } from '../types';

	let { locale, hrefOf }: BackofficeMenuProps = $props();

	const options = $derived({ locale });
	const session = getSessionOptional();
	const groups = $derived(buildBackofficeMenuGroups(session?.staff?.role, locale));
	let signingOut = $state(false);

	// One press, one sign-out: the row takes no second one while the first is on its way.
	async function signOut() {
		if (signingOut) return;
		signingOut = true;
		try {
			await session?.signOut();
		} finally {
			signingOut = false;
		}
	}
</script>

<svelte:head>
	<title>{m.backoffice_frame_menu({}, options)} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<!-- Wave 7.1 · screen 141 (`shots/m-menu.png`): the last tab of the phone's capsule, the rows of the bar's own menu by the
     member's role — the doctor's «Μενού» (screen 76), without a card. From 744 the same page in the middle. -->
<main
	data-testid="backoffice-menu"
	class="min-h-page px-gutter-sm pt-3 pb-section tablet:pt-section tablet:pb-pane-inset-lg"
>
	<div class="mx-auto flex w-full max-w-form flex-col">
		<h1
			class="flex min-h-touch items-center text-heading-md font-semibold text-foreground tablet:text-heading-xl"
		>
			{m.backoffice_frame_menu({}, options)}
		</h1>
		<div class="mt-2 flex flex-col gap-2">
			{#each groups as group, index (group[0]?.id ?? index)}
				<div class={['flex flex-col', index > 0 && 'border-t border-line pt-2']}>
					{#each group as row (row.id)}
						{#if row.id === 'sign-out'}
							<MenuRow
								icon={row.icon}
								label={row.label}
								chevron={false}
								disabled={signingOut}
								onclick={() => void signOut()}
								testId="backoffice-menu-sign-out"
							/>
						{:else}
							<MenuRow
								icon={row.icon}
								label={row.label}
								href={hrefOf(row.id)}
								testId={`backoffice-menu-${row.id}`}
							/>
						{/if}
					{/each}
				</div>
			{/each}
		</div>
	</div>
</main>
