<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import StaffInvitation from '$modules/auth/ui/staff-invitation';
	import { useStaffInvitationScreen } from '../hooks';

	const screen = useStaffInvitationScreen();
</script>

<!-- 🔴 The address carries a secret in its fragment: the page is sent to nobody and never indexed (the document's headers
     say it too, the route's `load`). -->
<svelte:head>
	<title>{m.auth_staff_invitation_page_title({}, { locale: screen.locale })}</title>
	<meta name="referrer" content="no-referrer" />
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<StaffInvitation locale={screen.locale} homeHref={screen.homeHref} loginHref={screen.loginHref} />
