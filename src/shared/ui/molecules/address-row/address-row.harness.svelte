<script lang="ts">
	import MapPinIcon from '~icons/lucide/map-pin';
	import { AddressRow } from '$shared/ui/molecules/address-row';

	let {
		title,
		line,
		busy = false,
		onclick
	}: { title: string; line?: string; busy?: boolean; onclick: () => void } = $props();
</script>

{#snippet icon()}<MapPinIcon class="icon-lg" data-testid="row-glyph" />{/snippet}

<!-- Tests only: one row with its glyph, as an address search draws it. -->
<AddressRow {title} {line} {icon} {busy} {onclick} testId="row" />
