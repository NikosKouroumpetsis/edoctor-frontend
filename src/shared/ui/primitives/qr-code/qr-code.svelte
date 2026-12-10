<script lang="ts">
	import { encodeQr } from '$shared/lib/qr';
	import { cn } from '$shared/lib/utils';

	let {
		value,
		label,
		class: className,
		testId
	}: {
		/** What the symbol carries (a link): its UTF-8 bytes at level M. */
		value: string;
		/** Its name for a screen reader (the picture says nothing else). */
		label: string;
		/** The caller's size (a square, e.g. `size-qr-code`). */
		class?: string;
		testId?: string;
	} = $props();

	// The light margin the standard asks around a symbol: four modules on every side; one module is one unit of the box.
	const QUIET_ZONE = 4;
	const ONE_MODULE = 1;

	const symbol = $derived(encodeQr(value));
	const side = $derived(symbol ? symbol.size + QUIET_ZONE * 2 : 0);
	const viewBox = $derived(`${-QUIET_ZONE} ${-QUIET_ZONE} ${side} ${side}`);
	/** Each row's runs of dark modules, one rectangle each (fewer nodes than one per module). */
	const runs = $derived.by(() => {
		const found: { x: number; y: number; width: number }[] = [];
		symbol?.rows.forEach((row, y) => {
			for (const match of row.matchAll(/1+/gu)) {
				found.push({ x: match.index, y, width: match[0].length });
			}
		});
		return found;
	});
</script>

<!-- 🔴 D-W62-E6 (wave 6.2 · screen 115 `sale.css:279-281` `.q-qr`): a QR drawn in the page as SVG — our own encoder, no
     image of a third party. Dark modules on a white square in BOTH themes (a scanner reads dark on light): the square is
     the theme's white of both themes (`media-scrim`), the modules its dark ink (`foreground`, `background` in the dark).
     A text no version holds draws nothing at all — never half a symbol. -->
{#if symbol}
	<svg
		role="img"
		aria-label={label}
		{viewBox}
		shape-rendering="crispEdges"
		data-slot="qr-code"
		data-version={symbol.version}
		data-testid={testId}
		class={cn('block shrink-0', className)}
	>
		<rect x={-QUIET_ZONE} y={-QUIET_ZONE} width={side} height={side} class="fill-media-scrim" />
		<g data-slot="qr-code-modules" class="fill-foreground dark:fill-background">
			{#each runs as run (`${run.y}:${run.x}`)}
				<rect x={run.x} y={run.y} width={run.width} height={ONE_MODULE} />
			{/each}
		</g>
	</svg>
{/if}
