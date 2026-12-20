<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { TillFixFlow } from '../hooks';
	import Dialogs from './dialogs.svelte';
	import Rows from './rows.svelte';

	let { locale, fix }: { locale: SupportedLocale; fix: TillFixFlow } = $props();

	const options = $derived({ locale });
	const page = $derived(fix.page);
	const back = $derived(fix.back);
</script>

<svelte:head>
	<title>{`${page?.title ?? m.till_fix_title({}, options)} | ${m.brand_name({}, options)}`}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- 🔴 Wave 6.4 · screen 134 «Διόρθωση απορριφθέντος» (D-W64-51 … 5C; `review/wave6/docs.js` `fxBody`, `134-fix/shots/m-card.png`,
     `w-1440.png`, `w-768.png`, `w-mweb.png`): «‹» below 1128, «{είδος} · {αριθμός}», «Διόρθωση»; the reason in plain words
     (warm: its title and what it means — never a code, U-65.6); the card (the amount, «{αριθμός} · {ημέρα}, {ώρα}», the way
     and the customer); «Τι θέλετε να κάνετε» — the corrections the server takes now, the suggested one first with
     «Προτείνεται», its foot; «Ακύρωση της απόδειξης» last and quiet (U-255: underlined, its window). With a MARK (D-W64-56)
     the reason alone. One column of 560; every word a text node, no colour on hover. -->
<main
	data-testid="till-fix"
	data-view={fix.view}
	data-reason={fix.issued?.document.rejection?.reason ?? undefined}
	class="px-gutter-sm pt-5 pb-section tablet:pt-section tablet:pb-section-lg laptop:px-0 laptop:pt-0"
>
	<div class="mx-auto w-full max-w-form">
		<IconButton
			icon="chevron-back"
			appearance="tint"
			surface="soft"
			size="sm"
			iconSize="md"
			aria-label={m.till_fix_back({}, options)}
			href={back.href}
			onclick={(event: MouseEvent) => back.onPress(event)}
			data-testid="till-fix-back"
			class="mb-2 laptop:hidden"
		/>
		{#if fix.view === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => fix.retry()}
				testId="till-fix-error"
			/>
		{:else if fix.view === 'loading' || !page}
			<div data-testid="till-fix-loading" aria-busy="true" class="mt-5 grid gap-4">
				<Skeleton class="h-placeholder-xl w-full rounded-lg" />
				<Skeleton class="h-control-md w-1/2 rounded-md" />
			</div>
		{:else}
			<p data-testid="till-fix-eyebrow" class="text-label-lg font-semibold text-muted-foreground">
				{page.eyebrow}
			</p>
			<h1 data-testid="till-fix-title" class="mt-1 text-heading-lg text-foreground">
				{page.title}
			</h1>
			<NoticeCard
				tone="warm"
				title={page.reason.title}
				lines={page.reason.body ? [page.reason.body] : []}
				testId="till-fix-reason"
				class="mt-4"
			/>
			<section
				data-testid="till-fix-card"
				class="mt-4 rounded-xl border border-line px-5 pt-5 pb-4"
			>
				<b
					data-testid="till-fix-amount"
					class="block text-display-xs font-semibold text-foreground tabular-nums">{page.amount}</b
				>
				<span data-testid="till-fix-code" class="mt-1 block text-body-md text-foreground"
					>{page.number}</span
				>
				<span data-testid="till-fix-line" class="block text-body-md text-muted-foreground"
					>{page.line}</span
				>
			</section>
			{#if page.rows.length > 0}
				<section data-testid="till-fix-what" class="mt-section">
					<h2 class="text-heading-sm font-semibold text-foreground">
						{m.till_fix_what({}, options)}
					</h2>
					<Rows
						{locale}
						rows={page.rows}
						disabled={fix.busy}
						onChoose={(id) => void fix.choose(id)}
					/>
					{#if page.foot}
						<p data-testid="till-fix-foot" class="mt-3 text-body-sm text-muted-foreground">
							{page.foot}
						</p>
					{/if}
				</section>
			{/if}
			{#if page.cancel}
				<!-- 🔴 D-W64-55 · U-255.1 (`docs.js` `fxBody` `cancel`): the last, quiet, underlined in the colour of a destructive
				     link, with its line; its window says what it does. -->
				<div data-testid="till-fix-cancel-open-row" class="mt-section">
					<TextButton
						label={page.cancel.label}
						tone="accent"
						underline
						textClass="text-body-md underline-offset-3"
						disabled={fix.busy}
						onclick={() => fix.openCancel()}
						data-testid="till-fix-cancel-open"
					/>
					<p data-testid="till-fix-cancel-line" class="mt-1 text-body-sm text-muted-foreground">
						{page.cancel.line}
					</p>
				</div>
			{/if}
		{/if}
	</div>
</main>
<Dialogs {locale} {fix} />
