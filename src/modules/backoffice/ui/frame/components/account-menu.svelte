<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { step } from '$shared/design/tokens';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import {
		DropdownMenu,
		DropdownMenuContent,
		DropdownMenuItem,
		DropdownMenuSeparator,
		DropdownMenuTrigger
	} from '$shared/ui/primitives/dropdown-menu';
	import type { BackofficeMenuRow, BackofficeMenuRowId } from '$modules/backoffice/lib/menu';

	let {
		groups,
		locale,
		name,
		role,
		hrefOf,
		onSignOut
	}: {
		/** The menu's rows in their groups (`buildBackofficeMenuGroups`). */
		groups: BackofficeMenuRow[][];
		locale: SupportedLocale;
		/** The member's name and role over the rows; without a name, the role alone. */
		name: string | null;
		role: string | null;
		/** Each row's page, in the page's language. */
		hrefOf: (row: Exclude<BackofficeMenuRowId, 'sign-out'>) => string;
		onSignOut: () => void;
	} = $props();

	let open = $state(false);
	const initial = $derived(name?.slice(0, 1).toUpperCase() ?? null);
	const itemClass =
		'min-h-touch rounded-none px-4.5 py-2.5 text-body-sm hover:bg-background focus:bg-background';
</script>

<!-- Wave 7.1 · screen 141 (`shots/d-menu.png`): the site's menu pill (☰ and the initial as ONE button) and, under it, who is
     signed in with the role, the team's pages this role opens, «Ο λογαριασμός μου» and «Αποσύνδεση». -->
<DropdownMenu bind:open>
	<DropdownMenuTrigger
		aria-label={m.backoffice_frame_account_menu({}, { locale })}
		data-testid="backoffice-account-menu"
		class="group min-h-touch rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
	>
		<span
			class="relative flex flex-row items-center gap-2.5 rounded-full border border-border bg-muted-foreground/8 py-1 pr-1 pl-3 text-foreground transition-[background-color,box-shadow] duration-standard ease-standard group-hover:bg-card group-hover:shadow-raised group-data-[state=open]:bg-card group-data-[state=open]:shadow-raised"
		>
			<Ionicon name="menu" class="icon-sm" />
			{#if initial}
				<span
					class="grid size-avatar-sm place-items-center overflow-hidden rounded-full bg-primary text-body-sm font-semibold text-primary-foreground"
				>
					{initial}
				</span>
			{:else}
				<span
					class="grid size-avatar-sm place-items-center overflow-hidden rounded-full bg-muted-foreground text-card"
				>
					<Ionicon name="person" class="icon-md" />
				</span>
			{/if}
		</span>
	</DropdownMenuTrigger>
	<DropdownMenuContent
		align="end"
		sideOffset={step(1)}
		data-testid="backoffice-account-menu-content"
		class="w-account-menu-w rounded-lg border-0 px-0 py-2 shadow-floating"
	>
		{#if name || role}
			<div data-testid="backoffice-account-who" class="px-4.5 pt-2 pb-2.5">
				{#if name}
					<p class="text-body-md font-semibold wrap-anywhere text-foreground">{name}</p>
				{/if}
				{#if role}
					<p class="text-label-lg font-normal text-muted-foreground">{role}</p>
				{/if}
			</div>
			<DropdownMenuSeparator class="my-2" />
		{/if}
		{#each groups as group, index (group[0]?.id ?? index)}
			{#if index > 0}
				<DropdownMenuSeparator class="my-2" />
			{/if}
			{#each group as row (row.id)}
				{#if row.id === 'sign-out'}
					<DropdownMenuItem
						onclick={onSignOut}
						data-testid="backoffice-account-entry-sign-out"
						class={itemClass}>{row.label}</DropdownMenuItem
					>
				{:else}
					<DropdownMenuItem
						href={hrefOf(row.id)}
						data-testid={`backoffice-account-entry-${row.id}`}
						class={itemClass}>{row.label}</DropdownMenuItem
					>
				{/if}
			{/each}
		{/each}
	</DropdownMenuContent>
</DropdownMenu>
