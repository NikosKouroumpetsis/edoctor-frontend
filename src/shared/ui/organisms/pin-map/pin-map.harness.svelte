<script lang="ts">
	import type { MapViewCenter, MapViewMove } from '$shared/ui/organisms/map-view';
	import { PinMap } from '$shared/ui/organisms/pin-map';

	let {
		marker = true,
		markerIcon = 'add',
		live = false,
		tip = null,
		onMoveStart,
		onMoveEnd
	}: {
		marker?: boolean;
		markerIcon?: 'add' | 'home';
		live?: boolean;
		tip?: string | null;
		onMoveStart?: (move: MapViewMove) => void;
		onMoveEnd?: (center: MapViewCenter, move: MapViewMove) => void;
	} = $props();
</script>

{#snippet pill()}<p data-testid="pill">Κηφισίας 220, 152 31 Χαλάνδρι</p>{/snippet}

<!-- Tests only: the map with a pin, its capsule handed in. -->
<PinMap
	center={{ latitude: 38.0274, longitude: 23.7997 }}
	zoom={17}
	{marker}
	{markerIcon}
	{live}
	label="Χάρτης με την πινέζα"
	attributionLabel="Πηγές του χάρτη"
	locale="el"
	zoomControls={live ? { zoomInLabel: 'Μεγέθυνση', zoomOutLabel: 'Σμίκρυνση' } : undefined}
	{onMoveStart}
	{onMoveEnd}
	{pill}
	{tip}
	testId="map"
/>
