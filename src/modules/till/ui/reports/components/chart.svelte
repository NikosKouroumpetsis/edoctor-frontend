<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { step } from '$shared/design/tokens';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { TillReportUnit } from '$modules/till/api/reports';
	import {
		TILL_REPORT_CHART_WIDTH,
		tillReportChart,
		type TillReportBar
	} from '$modules/till/lib/reports';

	let {
		bars,
		unit,
		locale
	}: { bars: readonly TillReportBar[]; unit: TillReportUnit; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
	// The box is measured (never the window): the chart's own units are its CSS pixels.
	let boxWidth = $state(0);
	let tipWidth = $state(0);
	const chart = $derived(tillReportChart(bars, boxWidth || TILL_REPORT_CHART_WIDTH, locale));
	const labelGap = step(2);
	const labelDrop = step(1);
	const ringWidth = step(0.5);

	// 🔴 D-W64-88 (`docs.js` `repTip`): the box over the bar the pointer, a press or the keyboard is on — one at a time.
	let shown = $state<string | null>(null);
	const tip = $derived(chart.shapes.find((shape) => shape.bar.key === shown) ?? null);
	const tipLeft = $derived(
		tip ? Math.max(0, Math.min(chart.width - tipWidth, tip.centre - tipWidth / 2)) : 0
	);

	function show(key: string) {
		shown = key;
	}
	function hide(key: string) {
		if (shown === key) shown = null;
	}
	function onLeave(event: PointerEvent, key: string) {
		if (event.pointerType !== 'touch') hide(key);
	}
	function onKey(event: KeyboardEvent, key: string) {
		if (event.key !== 'Enter' && event.key !== ' ') return;
		event.preventDefault();
		show(key);
	}
</script>

<!-- 🔴 D-W64-88 · U-128 (`docs.js` `chart`, `docs.css` `.z-chart`, `137-reports/shots/w-1440-tip.png`, `m-tip.png`): ONE bar
     chart in plain SVG (no library) — four gridlines with their euros, today's bar in the words' colour with its figure on
     top, the others grey (the muted words' colour, lighter: ≥ 3:1 on both themes), their top corners round; a day / month
     after today a word without a bar. Each bar's slot is its target: the pointer, a press or the keyboard (its focus ringed
     in the words' colour, `ring`) shows «{ποσό}» over «{ημέρα} · {ν} αποδείξεις»; each slot says the same to assistive
     tech. «Ως πίνακας» says it all in rows (WCAG 2.5.8: the equivalent of the narrow slots). -->
<div bind:clientWidth={boxWidth} data-testid="till-reports-chart" class="relative mt-3">
	<svg
		viewBox={`0 0 ${chart.width} ${chart.height}`}
		role="group"
		aria-label={unit === 'day'
			? m.till_reports_chart_days({}, options)
			: m.till_reports_chart_months({}, options)}
		class="block h-auto w-full overflow-visible"
	>
		{#each chart.grid as line (line.key)}
			<line
				x1={chart.left}
				x2={chart.width}
				y1={line.y}
				y2={line.y}
				class={line.key === '0' ? 'stroke-line-2' : 'stroke-line'}
			/>
			<text
				x={chart.left - labelGap}
				y={line.y + labelDrop}
				text-anchor="end"
				class="fill-muted-foreground text-label-md font-normal tabular-nums">{line.label}</text
			>
		{/each}
		{#each chart.shapes as shape (shape.bar.key)}
			{#if shape.path}
				<path
					d={shape.path}
					data-slot="till-reports-bar-shape"
					data-current={shape.bar.current || undefined}
					class={shape.bar.current
						? 'fill-foreground'
						: 'fill-muted-foreground/75 dark:fill-muted-foreground/55'}
				/>
			{/if}
			{#if shape.bar.cap}
				<text
					x={shape.centre}
					y={shape.capY}
					text-anchor="middle"
					data-testid="till-reports-bar-cap"
					class="fill-foreground text-label-md font-semibold">{shape.bar.cap}</text
				>
			{/if}
			{#if shape.bar.axis}
				<text
					x={shape.centre}
					y={shape.axisY}
					text-anchor="middle"
					class={[
						'fill-muted-foreground text-label-md font-normal tabular-nums',
						shape.bar.amountInCents === null && 'opacity-50'
					]}>{shape.bar.axis}</text
				>
			{/if}
			{#if shape.bar.amountInCents !== null}
				<rect
					role="button"
					tabindex="0"
					x={shape.slotX}
					y={chart.top}
					width={shape.slotWidth}
					height={chart.plot}
					stroke-width={ringWidth}
					aria-label={shape.bar.label}
					data-slot="till-reports-bar"
					data-testid="till-reports-bar"
					data-key={shape.bar.key}
					data-current={shape.bar.current || undefined}
					class="cursor-pointer fill-transparent outline-none focus-visible:stroke-ring"
					onpointerenter={() => show(shape.bar.key)}
					onpointerleave={(event) => onLeave(event, shape.bar.key)}
					onclick={() => show(shape.bar.key)}
					onfocus={() => show(shape.bar.key)}
					onblur={() => hide(shape.bar.key)}
					onkeydown={(event) => onKey(event, shape.bar.key)}
				/>
			{/if}
		{/each}
	</svg>
	{#if tip}
		<div
			bind:clientWidth={tipWidth}
			aria-hidden="true"
			data-testid="till-reports-tip"
			class="pointer-events-none absolute top-0 z-10 -translate-y-full rounded-md border border-line-2 bg-card px-2.5 py-1.5 whitespace-nowrap shadow-overlay"
			style:left={`${tipLeft}px`}
		>
			<b
				data-testid="till-reports-tip-value"
				class="block text-body-sm font-semibold text-foreground">{tip.bar.value}</b
			>
			<span
				data-testid="till-reports-tip-line"
				class="block text-label-md font-normal text-muted-foreground">{tip.bar.tip}</span
			>
		</div>
	{/if}
</div>
