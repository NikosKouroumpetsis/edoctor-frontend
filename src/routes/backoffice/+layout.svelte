<script lang="ts">
	import { applyAction } from '$app/forms';
	import BackofficeFrame from '$modules/backoffice/ui/frame';

	let { children } = $props();

	// The site's own «not found» in this address, exactly as for one that does not exist: its status, its frame, its words.
	const notFound = () =>
		void applyAction({ type: 'error', error: { status: 404, message: 'Not Found' } });
</script>

<!-- Wave 7.1 · screen 141: the pages of the eDoctor team are a group of routes with a frame of their own (the doctor's way,
     `routes/doctor/(dashboard)`); the site's frame draws none here. -->
<BackofficeFrame onRefused={notFound}>
	{@render children()}
</BackofficeFrame>
