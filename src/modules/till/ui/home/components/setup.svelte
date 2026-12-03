<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { Button } from '$shared/ui/primitives/button';
	import { StepProgress } from '$shared/ui/primitives/step-progress';
	import { tillHomeSetupReadyLine, type TillHomeSetupRow } from '$modules/till/lib/home';
	import type { TillSetupStep } from '$modules/till/lib/setup';

	let {
		rows,
		hrefOf,
		setupHref,
		locale,
		office
	}: {
		rows: readonly TillHomeSetupRow[];
		/** Where a row leads: its section of «Ρυθμίσεις ταμείου», or the first set-up («Τρόποι πληρωμής»). */
		hrefOf: (step: TillSetupStep) => string;
		/** «Συνέχεια ρύθμισης»: the first set-up (screen 97). */
		setupHref: string;
		locale: SupportedLocale;
		/** The office of this device's till, with more than one (the choice of the day's line). */
		office?: Snippet;
	} = $props();

	const options = $derived({ locale });
	const done = $derived(rows.filter((row) => row.ready).length);
	const firstMissing = $derived(rows.findIndex((row) => !row.ready));

	function labelOf(step: TillSetupStep): string {
		switch (step) {
			case 'business':
				return m.till_settings_business({}, options);
			case 'offices':
				return m.till_settings_offices({}, options);
			case 'provider':
				return m.till_settings_provider({}, options);
			case 'series':
				return m.till_settings_series({}, options);
			case 'items':
				return m.till_settings_items({}, options);
			case 'pay':
				return m.doctor_office_payment_methods({}, options);
		}
	}
</script>

<!-- 🔴 D-W61-B7 (`till.js` `setupPage`, `till.css` `.k-setup`, `96-home/shots/m-setup.png`, `w-setup-1440.png`): the first set-up in
     the home's place — «Ταμείο», «Ρυθμίστε το ταμείο σας» and what it takes, the progress and «{ν} από {σ} έτοιμα», the six
     rows (✓ and what is done, D-W61-BA; else their number and «Λείπει», the first one dark-ringed), each to its own section (99, 100, 101,
     102, 104; «Τρόποι πληρωμής» to the first set-up, its screen being 6.2's), «Συνέχεια ρύθμισης» to the first set-up (97)
     and what can wait. No colour under the pointer (U-100); every word a text node (U-65.6). -->
<div data-testid="till-home-setup" class="pt-4 tablet:pt-section">
	<h1 class="text-heading-lg font-semibold text-foreground">
		{m.doctor_dashboard_tabs_till({}, options)}
	</h1>
	{@render office?.()}
	<h2 class="mt-2 text-heading-md font-semibold text-foreground">
		{m.till_home_setup_title({}, options)}
	</h2>
	<p class="mt-2 text-body-md text-muted-foreground">
		{m.till_home_setup_lead({ count: rows.length }, options)}
	</p>
	<StepProgress
		steps={1}
		currentStep={0}
		progress={rows.length > 0 ? done / rows.length : 0}
		thickness="lg"
		aria-valuemax={rows.length}
		aria-valuenow={done}
		aria-label={m.till_home_setup_progress({ done, total: rows.length }, options)}
		data-testid="till-home-setup-progress"
		class="mt-5"
	/>
	<p
		data-testid="till-home-setup-done"
		class="mt-2 text-label-lg font-normal text-muted-foreground"
	>
		{m.till_home_setup_progress({ done, total: rows.length }, options)}
	</p>
	<ul class="mt-4 border-t border-line">
		{#each rows as row, index (row.step)}
			<li class="border-b border-line">
				<!-- The caller's address, already resolved in the page's language. -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={hrefOf(row.step)}
					data-testid={`till-home-setup-${row.step}`}
					data-ready={row.ready || undefined}
					class="flex min-h-row w-full min-w-touch flex-row items-center gap-3.5 py-3 text-start outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					<span
						aria-hidden="true"
						class={[
							'grid size-control-xs shrink-0 place-items-center rounded-full border text-label-lg font-semibold',
							row.ready
								? 'border-success/40 bg-success/10 text-success-text'
								: index === firstMissing
									? 'border-foreground text-foreground'
									: 'border-line-2 text-muted-foreground'
						]}
					>
						{#if row.ready}
							<Ionicon name="checkmark" class="icon-sm" />
						{:else}
							{index + 1}
						{/if}
					</span>
					<span class="flex min-w-0 flex-1 flex-col gap-0.5">
						<span class="text-body-lg font-medium text-foreground">{labelOf(row.step)}</span>
						{#if !row.ready}
							<span class="text-label-lg font-semibold text-foreground"
								>{m.till_home_setup_missing({}, options)}</span
							>
						{:else}
							{@const line = tillHomeSetupReadyLine(row, locale)}
							{#if line}
								<span
									data-testid={`till-home-setup-${row.step}-line`}
									class="text-label-lg font-normal text-muted-foreground">{line}</span
								>
							{/if}
						{/if}
					</span>
					<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</li>
		{/each}
	</ul>
	<Button
		label={m.till_home_setup_continue({}, options)}
		href={setupHref}
		tone="contrast"
		radius="full"
		size="lg"
		hover={false}
		textClass="text-body-lg"
		data-testid="till-home-setup-continue"
		class="mt-6 w-full tablet:w-auto tablet:px-cta-inline"
	/>
	<p class="mt-4 text-center text-label-lg font-normal text-muted-foreground tablet:text-start">
		{m.till_home_setup_later({}, options)}
	</p>
</div>
