<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { QrCode } from '$shared/ui/primitives/qr-code';

	// Synthetic links only (`example.test`): a short one, a receipt's link of the provider's length, one of 300 characters.
	const short = 'https://example.test/r/1';
	const receipt = 'https://example.test/receipt/q1?SIG=3A18F6D4B2907E5C3A18F6D4B2907E5C';
	const long = `https://example.test/${'r'.repeat(279)}`;

	// A QR drawn as SVG by our own encoder (D-W62-E6): dark on white in the light and in the dark theme alike.
	const { Story } = defineMeta({
		title: 'Primitives/QrCode',
		component: QrCode,
		tags: ['autodocs'],
		args: { value: receipt, label: 'QR', class: 'size-qr-code' }
	});
</script>

<Story name="Playground" />

<Story name="Lengths">
	{#snippet template()}
		<div class="flex flex-wrap items-center gap-6">
			<QrCode value={short} label="QR" class="size-qr-code" />
			<QrCode value={receipt} label="QR" class="size-qr-code" />
			<QrCode value={long} label="QR" class="size-qr-code" />
		</div>
	{/snippet}
</Story>
