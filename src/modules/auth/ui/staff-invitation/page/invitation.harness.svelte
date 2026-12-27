<script lang="ts">
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import AuthHost from '$modules/auth/ui/host';
	import StaffInvitation from './index.svelte';

	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: 0 } }
	});
</script>

<!-- Tests only: the page as the site's tree gives it, inside the session. -->
<QueryClientProvider {client}>
	<AuthHost>
		<StaffInvitation locale="el" homeHref="/backoffice" loginHref="/login" />
	</AuthHost>
</QueryClientProvider>
