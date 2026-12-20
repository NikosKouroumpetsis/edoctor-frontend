<script lang="ts">
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import type { TillAttentionProvider } from '$modules/till/api/documents';
	import {
		tillAttentionActionLabel,
		tillAttentionPaymentAction,
		tillAttentionHomeWords,
		tillAttentionProviderWords,
		tillAttentionRowWords,
		type TillAttentionAction,
		type TillAttentionContext,
		type TillAttentionEntry
	} from '$modules/till/lib/attention';
	import { useTillPaymentPlace, type TillAttentionActions } from '../hooks';
	import type { TillAttentionLinks } from '../types';

	let {
		entry,
		provider,
		context,
		place,
		links,
		actions,
		locale,
		testIdPrefix
	}: {
		entry: TillAttentionEntry;
		provider: TillAttentionProvider | null;
		context: TillAttentionContext;
		/** 96's two cards keep their own words for a refused one and a card payment (`home`); 135 its own (`page`). */
		place: 'home' | 'page';
		links: Omit<TillAttentionLinks, 'till'>;
		actions: TillAttentionActions;
		locale: SupportedLocale;
		/** `till-home-attention` on 96, `till-attention` on 135: the card `<prefix>-<kind>`, its button `…-<button>`. */
		testIdPrefix: string;
	} = $props();

	const row = $derived(entry.row);
	const kind = $derived(row?.kind ?? 'provider');
	const words = $derived(
		row
			? place === 'home'
				? tillAttentionHomeWords(row, context)
				: tillAttentionRowWords(row, context)
			: provider
				? tillAttentionProviderWords(provider, context)
				: null
	);
	const testId = $derived(`${testIdPrefix}-${kind}`);
	// 🔴 D-W64-7C (w64-w7c): a sale's payment with no receipt of its own — «Το παραστατικό» (131) in place of «Δήλωση» /
	// «Δείτε την πληρωμή», once its place is read (a refund opens 133 by this document, nothing to read).
	const placeRead = useTillPaymentPlace(() =>
		row?.attempt && !row.attempt.refund && (entry.action === 'open' || entry.action === 'declare')
			? row.attempt.id
			: null
	);
	const action = $derived(tillAttentionPaymentAction(entry.action, placeRead.place));
	const label = $derived(tillAttentionActionLabel(action, locale));
	// 96's names of its first two buttons (D-W62-ED «…-card-open», w64-w5b «…-rejected-fix») stay the names of all.
	const SUFFIX: Record<TillAttentionAction, string> = {
		connect: 'connect',
		fix: 'fix',
		document: 'document',
		open: 'open',
		declare: 'declare',
		send: 'send',
		devices: 'devices'
	};

	// 🔴 w64-w5b (D-W64-5A, U-102) · D-W64-2E: «Διόρθωση» and «Το παραστατικό» open 134 / 131 one step on — their «‹»
	// comes back here (96 or 135); a new tab keeps the link.
	const fixSteps = useHistorySteps('tillFix');
	const documentSteps = useHistorySteps('tillDocument');
	function stepTo(event: MouseEvent, steps: typeof fixSteps, href: string) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(href, 1);
	}

	const href = $derived.by(() => {
		if (!row) return links.provider;
		switch (action) {
			case 'fix':
				return links.fix(row.id);
			case 'document':
				return links.document(row.id);
			case 'devices':
				return links.devices(row.officeId);
			case 'connect':
				return links.provider;
			default:
				return undefined;
		}
	});
</script>

<!-- 🔴 D-W61-B6 · D-W64-61 … 67 (`docs.js` `attnPage` `card`, `till.css` `.k-card`, `135-attention/shots/w-1440-full.png`): ONE
     card of «Θέλουν προσοχή» — 96's card (the line-2 border, the 12 corner, 16 inside): the warm dot (none for «Για
     ενημέρωση»), its title, ONE line «λόγος · ποιος · πότε», and its ONE button under them; the provider's card with the
     dark border and the dark «Σύνδεση παρόχου» first (D-W64-63). No colour under the pointer (U-100); every word a text node
     (U-65.6). -->
{#if words}
	<li
		data-testid={testId}
		data-id={entry.key}
		data-action={action}
		class={[
			'rounded-md border bg-card p-4',
			kind === 'provider' ? 'border-foreground' : 'border-line-2'
		]}
	>
		<div class="flex min-w-0 flex-col gap-0.5">
			<p class="flex flex-row items-baseline gap-2 text-body-lg font-semibold text-foreground">
				{#if kind !== 'info'}
					<span
						aria-hidden="true"
						data-slot="till-attention-dot"
						class="size-2 shrink-0 self-center rounded-full bg-warning ring-2 ring-warning/20"
					></span>
				{/if}
				<span class="min-w-0">{words.title}</span>
			</p>
			{#if words.line}
				<p class="text-label-lg font-normal text-muted-foreground">{words.line}</p>
			{/if}
		</div>
		<div class="mt-3 flex flex-row">
			{#if row && (action === 'open' || action === 'declare')}
				<Button
					tone="outline"
					radius="full"
					hover={false}
					{label}
					loading={actions.opening === row.id}
					onclick={() => void actions.open(row)}
					data-testid={`${testId}-${SUFFIX[action]}`}
				/>
			{:else if row && action === 'send'}
				<Button
					tone="outline"
					radius="full"
					hover={false}
					{label}
					loading={actions.sending === row.id}
					onclick={() => void actions.send(row)}
					data-testid={`${testId}-${SUFFIX.send}`}
				/>
			{:else if href}
				<Button
					tone={kind === 'provider' ? 'contrast' : 'outline'}
					radius="full"
					hover={false}
					{label}
					{href}
					onclick={(event: MouseEvent) =>
						row && action === 'fix'
							? stepTo(event, fixSteps, href)
							: row && action === 'document'
								? stepTo(event, documentSteps, href)
								: undefined}
					data-testid={`${testId}-${SUFFIX[action]}`}
				/>
			{/if}
		</div>
	</li>
{/if}
