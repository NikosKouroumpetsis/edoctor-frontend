<script lang="ts">
	import { useId } from '$shared/lib/headless';
	import { Switch } from '$shared/ui/primitives/switch';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import ChevronDownIcon from '~icons/lucide/chevron-down';
	import ChevronUpIcon from '~icons/lucide/chevron-up';
	import type { TillPayMethodKind } from '$modules/till/lib/pay-methods';

	let {
		kind,
		label,
		line,
		place,
		on,
		locked,
		arrows,
		first,
		last,
		upLabel,
		downLabel,
		onToggle,
		onMove,
		link = null
	}: {
		kind: TillPayMethodKind;
		label: string;
		/** The muted line under the name (`null` none). */
		line: string | null;
		/** Its number in «Στην πληρωμή» (`null` a way that is not shown). */
		place: number | null;
		on: boolean;
		/** The switch takes no press: a card / IRIS without a terminal, or an ended licence. */
		locked: boolean;
		/** «Αλλαγή σειράς»: «Πιο πάνω» / «Πιο κάτω» in the switch's place. */
		arrows: boolean;
		first: boolean;
		last: boolean;
		upLabel: string;
		downLabel: string;
		onToggle: () => void;
		onMove: (by: -1 | 1) => void;
		/**
		 * 🔴 D-W62-2D (`sale.js` `.a-link.q-pmlink`): «Τερματικά καρτών» under the line of a card / IRIS without a terminal —
		 * the section with this office, already resolved by the screen; `null` none.
		 */
		link?: { label: string; href: string } | null;
	} = $props();

	const lineId = useId(undefined, 'till-pay-method-line');
	const arrowClass =
		'grid size-touch shrink-0 place-items-center rounded-full border border-line bg-card text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40';
</script>

<!-- 🔴 D-W62-14 (`sale.js` `payMethodsBody` `row`, `sale.css` `.q-pmrow`, `.q-pmn`, `.q-pmarr`, `.q-pmmv`): one way of the
     menu — in «Στην πληρωμή» its number in the grey circle (the shared scale's 32, as 96's numbered steps), its name
     15 / 600 over its muted 13 line, the switch in the page's ink on the right (or, with «Αλλαγή σειράς», «Πιο πάνω» /
     «Πιο κάτω» as two 48 circles, the first never up, the last never down); in «Δεν φαίνονται» no number and a muted
     name; 🔴 D-W62-2D a card / IRIS without a terminal links «Τερματικά καρτών» under its line. A line under each row.
     No colour under the pointer (U-100); every word a text node (U-65.6). -->
<li
	data-testid={`till-pay-method-${kind}`}
	data-on={on || undefined}
	data-locked={locked || undefined}
	class="flex flex-row items-center gap-3 border-b border-line"
>
	{#if place !== null}
		<span
			data-slot="till-pay-method-place"
			class="grid size-control-xs shrink-0 place-items-center rounded-full bg-chip text-body-sm font-semibold text-foreground"
			>{place}</span
		>
	{/if}
	<div class="flex min-w-0 flex-1 flex-row items-center justify-between gap-4 py-3.5">
		<span class="grid min-w-0 gap-0.5">
			<span
				data-slot="till-pay-method-name"
				class={['text-body-md font-semibold', on ? 'text-foreground' : 'text-muted-foreground']}
				>{label}</span
			>
			{#if line}
				<span
					id={lineId}
					data-slot="till-pay-method-line"
					class="text-label-lg text-muted-foreground">{line}</span
				>
			{/if}
			{#if link}
				<span class="mt-1">
					<TextButton
						label={link.label}
						tone="foreground"
						underline
						textClass="text-body-sm"
						href={link.href}
						data-testid={`till-pay-method-${kind}-terminals`}
					/>
				</span>
			{/if}
		</span>
		{#if arrows}
			<span class="flex shrink-0 flex-row gap-2">
				<button
					type="button"
					aria-label={upLabel}
					disabled={first}
					onclick={() => onMove(-1)}
					data-testid={`till-pay-method-${kind}-up`}
					class={arrowClass}
				>
					<ChevronUpIcon class="icon-md" aria-hidden="true" />
				</button>
				<button
					type="button"
					aria-label={downLabel}
					disabled={last}
					onclick={() => onMove(1)}
					data-testid={`till-pay-method-${kind}-down`}
					class={arrowClass}
				>
					<ChevronDownIcon class="icon-md" aria-hidden="true" />
				</button>
			</span>
		{:else}
			<Switch
				bind:checked={() => on, () => {}}
				disabled={locked}
				size="lg"
				tone="contrast"
				showCheck={false}
				hover={false}
				aria-label={label}
				aria-describedby={line ? lineId : undefined}
				onCheckedChange={() => onToggle()}
				data-testid={`till-pay-method-${kind}-switch`}
			/>
		{/if}
	</div>
</li>
