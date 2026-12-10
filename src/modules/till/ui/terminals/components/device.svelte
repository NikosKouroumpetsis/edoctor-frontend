<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { KeyValueList, type KeyValueItem } from '$shared/ui/molecules/key-value-list';
	import { Button } from '$shared/ui/primitives/button';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillCardStation } from '$modules/till/api/terminals';
	import { tillPaymentProviderName } from '$modules/till/lib/pay-methods';
	import { tillStationPlatformName } from '$modules/till/lib/terminals';

	let {
		locale,
		station,
		readOnly,
		onRemove,
		onClose
	}: {
		locale: SupportedLocale;
		/** The device of the window (`null` closed). */
		station: TillCardStation | null;
		/** 🔴 D-W62-01: an ended licence — the facts, no «Αφαίρεση». */
		readOnly: boolean;
		onRemove: () => void;
		onClose: () => void;
	} = $props();

	type Words = { id: string; name: string; card: string; facts: KeyValueItem[]; how: string };

	const options = $derived({ locale });
	/** What the window says of a device — its name, its card's facts, where its card is set (the page's words). */
	const asked = $derived.by((): Words | null => {
		if (!station) return null;
		const platform = tillStationPlatformName(station.platform);
		const system = platform
			? [{ id: 'platform', label: m.till_terminals_platform({}, options), value: platform }]
			: [];
		const facts = station.card
			? [
					{
						id: 'provider',
						label: m.till_terminals_provider({}, options),
						value: tillPaymentProviderName(station.card.provider)
					},
					{ id: 'tid', label: m.till_terminals_tid({}, options), value: station.card.tid },
					...system
				]
			: [
					{
						id: 'card',
						label: m.payments_method_pos({}, options),
						value: m.till_terminals_no_card({}, options)
					},
					...system
				];
		return {
			id: station.id,
			name: station.name,
			card: station.card?.provider ?? 'none',
			facts,
			how: station.card
				? m.till_terminals_device_how({}, options)
				: m.till_terminals_device_take({}, options)
		};
	});
	// The window keeps its words while it leaves (its device closed, its way out still in sight).
	let last = $state<Words | null>(null);
	$effect(() => {
		if (asked) last = asked;
	});
	const shown = $derived(asked ?? last);
	const removable = $derived(station !== null && station.card !== null && !readOnly);
</script>

<!-- 🔴 D-W62-2E · U-291 (`sale.js` `tmSheet` `dev`; `121-terminals/shots/w-dev-1440.png`, `m-dev.png`, `m-devnone.png`): a
     device of the office — the shared `ActionDialog` (from below under 744, in the middle from it), its name the title;
     its card's facts («Πάροχος», «TID», «Λειτουργικό»; without a card «Κάρτα: Χωρίς κάρτα»); where a card is set («Αλλάζει
     από την ίδια τη συσκευή: …», or «Για να πάρει κάρτα, ανοίξτε το eDoctor σε αυτή τη συσκευή. …»); 🔴 U-255
     «Αφαίρεση κάρτας από τη συσκευή» underlined in the colour of a deletion (its question first), never with an ended
     licence; «Κλείσιμο». The web has no «Αυτή η συσκευή» (D-W62-2E). Every word a text node (U-65.6). -->
<ActionDialog
	bind:open={() => station !== null, (next) => !next && onClose()}
	title={shown?.name ?? ''}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => onClose()}
	testId="till-terminals-device-dialog"
>
	{#if shown}
		<div data-station={shown.id} data-card={shown.card}>
			<KeyValueList items={shown.facts} testId="till-terminals-device-facts" />
			<p data-testid="till-terminals-device-how" class="mt-3 text-body-md text-muted-foreground">
				{shown.how}
			</p>
			{#if removable}
				<!-- 🔴 U-255.1: underlined, in the colour of a deletion; U-255.2: the question first. -->
				<div class="mt-4">
					<TextButton
						label={m.till_terminals_remove_card({}, options)}
						tone="accent"
						underline
						textClass="text-body-md underline-offset-3"
						onclick={() => onRemove()}
						data-testid="till-terminals-device-remove"
					/>
				</div>
			{/if}
		</div>
	{/if}
	{#snippet footer()}
		<Button
			tone="outline"
			hover={false}
			label={m.booking_close({}, options)}
			textClass="text-body-lg"
			class="w-full"
			onclick={() => onClose()}
			data-testid="till-terminals-device-close"
		/>
	{/snippet}
</ActionDialog>
