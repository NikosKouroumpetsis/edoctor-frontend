<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { FileDrop } from '$shared/ui/molecules/file-drop';

	const { Story } = defineMeta({
		title: 'Molecules/FileDrop',
		component: FileDrop,
		tags: ['autodocs'],
		args: {
			title: 'Σύρετε εδώ μια εικόνα',
			hint: 'ή',
			browseLabel: 'διαλέξτε αρχείο',
			accept: 'image/png,image/jpeg,image/webp',
			onFiles: () => {}
		}
	});
</script>

<Story name="Playground" />

<Story name="With A Line Under It">
	{#snippet template(args)}
		<div class="w-full max-w-form">
			<FileDrop {...args} />
			<p class="mt-2 text-body-sm text-muted-foreground">
				PNG, JPEG ή WebP, έως 2 MB, πλάτος τουλάχιστον 200 pixel.
			</p>
		</div>
	{/snippet}
</Story>

<Story
	name="English"
	args={{ title: 'Drop an image here', hint: 'or', browseLabel: 'choose a file' }}
/>

<Story name="Disabled" args={{ disabled: true }} />
