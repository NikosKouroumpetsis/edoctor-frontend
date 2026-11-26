<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import MapPinIcon from '~icons/lucide/map-pin';
	import { PinMap } from '$shared/ui/organisms/pin-map';

	// D-W53-03: the map with a pin of an address — still (the place under its capsule) or live (the map moves under the
	// pin fixed in the middle). The map draws the site's own style, as the pages do.
	const { Story } = defineMeta({
		title: 'Organisms/PinMap',
		component: PinMap,
		tags: ['autodocs']
	});
</script>

<script lang="ts">
	let moved = $state(false);
</script>

{#snippet pill()}
	<p
		class="flex min-h-control-lg w-full flex-row items-center gap-3 rounded-full bg-card px-5 py-2 text-body-md text-foreground shadow-overlay"
	>
		<MapPinIcon aria-hidden="true" class="icon-md shrink-0" />
		<span class="truncate">Κηφισίας 220, 152 31 Χαλάνδρι</span>
	</p>
{/snippet}

<Story name="Live, the pin in the middle">
	{#snippet template()}
		<div class="w-full max-w-form">
			<PinMap
				center={{ latitude: 38.0274, longitude: 23.7997 }}
				zoom={17}
				marker
				live
				label="Χάρτης με την πινέζα"
				attributionLabel="Πηγές του χάρτη"
				locale="el"
				zoomControls={{ zoomInLabel: 'Μεγέθυνση', zoomOutLabel: 'Σμίκρυνση' }}
				onMoveStart={(move) => (moved = moved || move.byUser)}
				{pill}
				tip={moved ? null : 'Σύρετε τον χάρτη για να μετακινήσετε την πινέζα'}
				testId="live"
			/>
		</div>
	{/snippet}
</Story>

<Story name="Live, a house pin">
	{#snippet template()}
		<div class="w-full max-w-form">
			<PinMap
				center={{ latitude: 38.0274, longitude: 23.7997 }}
				zoom={17}
				marker
				markerIcon="home"
				live
				label="Χάρτης με την πινέζα"
				attributionLabel="Πηγές του χάρτη"
				locale="el"
				zoomControls={{ zoomInLabel: 'Μεγέθυνση', zoomOutLabel: 'Σμίκρυνση' }}
				onMoveStart={(move) => (moved = moved || move.byUser)}
				{pill}
				tip={moved ? null : 'Σύρετε τον χάρτη για να μετακινήσετε την πινέζα'}
				testId="live-house"
			/>
		</div>
	{/snippet}
</Story>

<Story name="Still">
	{#snippet template()}
		<div class="w-full max-w-form">
			<PinMap
				center={{ latitude: 37.9755, longitude: 23.7348 }}
				zoom={10.5}
				marker={false}
				label="Χάρτης"
				attributionLabel="Πηγές του χάρτη"
				locale="el"
				{pill}
				testId="still"
			/>
		</div>
	{/snippet}
</Story>
