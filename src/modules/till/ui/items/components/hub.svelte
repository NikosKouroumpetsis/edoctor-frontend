<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import {
		tillItemsEmptyBody,
		tillItemsUnlinkedLine,
		tillItemsUnlinkedTitle
	} from '$modules/till/lib/items';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import PlusIcon from '~icons/lucide/plus';
	import { useTillItems } from '../hooks';
	import type { TillItemsLinks } from '../types';
	import Archived from './archived.svelte';
	import List from './list.svelte';

	let {
		locale,
		readOnly,
		tillOnly,
		links,
		note,
		onWrite
	}: {
		locale: SupportedLocale;
		readOnly: boolean;
		tillOnly: boolean;
		links: TillItemsLinks;
		note?: Snippet;
		onWrite?: () => void;
	} = $props();

	const options = $derived({ locale });
	const title = $derived(tillSettingsSectionLabel('items', locale));
	const titleId = useId(undefined, 'till-items-title');
	const items = useTillItems({
		locale: () => locale,
		readOnly: () => readOnly,
		tillOnly: () => tillOnly,
		onWrite: () => onWrite?.()
	});
	const unlinked = $derived(items.unlinked);
	const WAIT_ROWS = [0, 1, 2];
</script>

{#snippet plus()}
	<PlusIcon class="icon-sm" />
{/snippet}

{#snippet fromServices(tone: 'contrast' | 'outline', testId: string)}
	<!-- 🔴 D-W61-93 (`till.js` `k-mopen`): «Από τις υπηρεσίες μου» — screen 106, a page of its own (U-102); never for the
	     till's licence alone (nothing of the profile is his) or with an ended licence. -->
	<Button
		{tone}
		bordered={tone === 'outline'}
		radius="full"
		hover={false}
		label={m.till_from_services_title({}, options)}
		href={links.fromServices}
		textClass="text-body-md"
		data-testid={testId}
	/>
{/snippet}

{#snippet createItems()}
	<!-- 🔴 D-W61-93 (`till.js` `miss`): «Δημιουργία ειδών» of the note — the same screen 106. -->
	<Button
		tone="outline"
		radius="full"
		hover={false}
		label={m.till_from_services_create({}, options)}
		href={links.fromServices}
		textClass="text-body-md"
		data-testid="till-items-unlinked-create"
	/>
{/snippet}

{#snippet emptyActions()}
	<!-- `till.js` `.k-pbtns`: 🔴 D-W61-93 «Από τις υπηρεσίες μου» first and dark for the doctor with a profile; 🔴 D-W61-7A
	     «Έτοιμα είδη» — dark for the till's licence alone, light beside the profile's way; 🔴 D-W61-88 «Νέο είδος» light
	     after it; 🔴 D-W61-8E no «Έτοιμα είδη» under «Απαλλαγή από ΦΠΑ σε όλα» with services that carry VAT. -->
	<div class="flex flex-row flex-wrap gap-x-2.5 gap-y-3">
		{#if !tillOnly}
			{@render fromServices('contrast', 'till-items-empty-from-services')}
		{/if}
		{#if items.seedable}
			<Button
				tone={tillOnly ? 'contrast' : 'outline'}
				bordered={!tillOnly}
				radius="full"
				hover={false}
				label={m.till_items_seed({}, options)}
				loading={items.seeding}
				onclick={() => void items.seed()}
				textClass="text-body-md"
				data-testid="till-items-seed"
			/>
		{/if}
		<Button
			tone="outline"
			radius="full"
			hover={false}
			label={m.till_item_new({}, options)}
			href={links.newItem}
			textClass="text-body-md"
			data-testid="till-items-new"
		/>
	</div>
{/snippet}

<!-- 🔴 Wave 6.1 · screen 104 «Είδη και τιμές» (U-245, U-260, U-261; D-W61-77 … 7E, 88, 8E; `review/wave6/till.js` `itBody`,
     `till.css` `.k-it`; `104-items/shots/m-list.png`, `m-unlinked.png`, `m-empty.png`, `m-empty-only.png`, `m-expired.png`,
     `w-1440*.png`): the fifth section of «Ρυθμίσεις ταμείου», the second of its second group — below 950 a page of its own
     with «‹» to the list and the tabs, from 950 the right column, no «‹» (U-217). The items are the doctor's, not an
     office's: no choice of an office. The title and its line, 🔴 D-W61-7C the note of an ended licence, 🔴 D-W61-7B the
     services of the profile without an item by name (never for the till's licence alone, D-W61-7E) with «Δημιουργία ειδών»,
     🔴 D-W61-88 «+ Νέο είδος» and 🔴 (D-W61-93) «Από τις υπηρεσίες μου» beside it, then the items, each the link of its
     page (screen 105) — or none yet, «Από τις υπηρεσίες μου» and «Έτοιμα είδη» (D-W61-7A). Every word of the server a text
     node (U-65.6). -->
<section
	aria-labelledby={titleId}
	data-testid="till-items"
	data-view={items.view}
	data-readonly={readOnly || undefined}
	data-till-only={tillOnly || undefined}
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
			href={links.settings}
			data-testid="till-items-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{title}
		</h2>
		<p data-testid="till-items-lead" class="text-body-md text-muted-foreground">
			{m.till_items_lead({}, options)}
		</p>
		{#if readOnly && note}
			<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
			<div class="mt-4 split:hidden">{@render note()}</div>
		{/if}

		{#if items.view === 'failed'}
			<div class="mt-4">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => items.retry()}
					testId="till-items-error"
					actionTestId="till-items-retry"
				/>
			</div>
		{:else if items.view === 'loading'}
			<div
				data-testid="till-items-loading"
				aria-busy="true"
				aria-labelledby={titleId}
				class="mt-4 grid gap-3"
			>
				{#each WAIT_ROWS as wait (wait)}
					<div aria-hidden="true">
						<Skeleton class="h-row w-full rounded-md" />
					</div>
				{/each}
			</div>
		{:else if items.view === 'empty'}
			<!-- 🔴 D-W61-7A (`till.js` `.a-note.k-rnote`): no item yet — the doctor with a profile's words or the till's licence
			     alone's (🔴 D-W61-8E cut before the ready-made ones when there are none to offer), «Έτοιμα είδη» and «Νέο
			     είδος» (🔴 D-W61-7C none with an ended licence). What was archived stays reachable under it. -->
			<NoticeCard
				tone="warm"
				title={m.till_items_empty_title({}, options)}
				lines={[tillItemsEmptyBody(tillOnly, locale, items.seedable)]}
				action={readOnly ? undefined : emptyActions}
				testId="till-items-empty"
				class="mt-4"
			/>
			<Archived {locale} {items} {readOnly} />
		{:else}
			{#if unlinked.length > 0}
				<!-- 🔴 D-W61-7B (`till.js` `.a-note.plain.k-rnote`): the services of the profile without an item, by name — 🔴
				     (D-W61-93) and «Δημιουργία ειδών» to screen 106. -->
				<NoticeCard
					tone="neutral"
					title={tillItemsUnlinkedTitle(unlinked.length, locale)}
					lines={[tillItemsUnlinkedLine(unlinked, locale)]}
					action={createItems}
					testId="till-items-unlinked"
					class="mt-4"
				/>
			{/if}
			{#if !readOnly}
				<!-- 🔴 D-W61-88 (`till.js` `.k-ibtns` `.w-arnew`): «+ Νέο είδος», dark, over the search — a page of its own (U-102);
				     🔴 (D-W61-93, `.k-ibtn`) «Από τις υπηρεσίες μου» light beside it. -->
				<div class="mt-4 flex flex-row flex-wrap gap-x-2.5 gap-y-3">
					<Button
						tone="contrast"
						bordered={false}
						radius="full"
						hover={false}
						leading={plus}
						label={m.till_item_new({}, options)}
						href={links.newItem}
						textClass="text-body-md"
						data-testid="till-items-new"
					/>
					{#if !tillOnly}
						{@render fromServices('outline', 'till-items-from-services')}
					{/if}
				</div>
			{/if}
			<List {locale} {items} {readOnly} {tillOnly} itemHref={links.item} />
		{/if}
	</div>
</section>
