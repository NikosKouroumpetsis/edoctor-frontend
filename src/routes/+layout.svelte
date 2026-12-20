<script lang="ts">
	import { QueryProvider } from '$shared/providers';
	import BookingDraftHost from '$modules/appointments/ui/booking-draft';
	import AuthHost from '$modules/auth/ui/host';
	import DoctorStandingHost from '$modules/doctor-dashboard/ui/standing-host';
	import OnboardingDraftHost from '$modules/doctor-onboarding/ui/draft-host';
	import MessagesUnreadHost from '$modules/messages/ui/unread-host';
	import NotificationsUnreadHost from '$modules/notifications/ui/unread-host';
	import { forgetPendingFavorite } from '$modules/search-doctors/lib/favorites';
	import PopularSearches from '$modules/search-doctors/ui/popular-searches';
	import SiteFrame from '$modules/shell/ui/site-frame';
	import './layout.css';
	import favicon from '$shared/design/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<QueryProvider>
	<AuthHost onSignInAbandoned={forgetPendingFavorite}>
		<!-- 🔴 D-W45-17 (wave 4.5, screen 63): the ONE read of «a notification is new», beside the messages' own. -->
		<NotificationsUnreadHost>
			<!-- 🔴 D-W51-10 (wave 5.1, screen 64): the ONE read of the account's doctor standing and the switch of mode,
			     beside the dots' reads, above both frames. -->
			<DoctorStandingHost>
				<!-- 🔴 D-W64-K1 (U-324): the messages' badge under the standing — its doctor's side is asked only of an account
				     the server gave the marketplace (the till's licence alone asks nothing). -->
				<MessagesUnreadHost>
					<!-- 🔴 U-112.2: the booking's and the sign-up's drafts above every page, inside the session (a sign-out
					     empties them). -->
					<BookingDraftHost>
						<OnboardingDraftHost>
							<SiteFrame>
								{#snippet popularSearches()}
									<PopularSearches />
								{/snippet}
								{@render children()}
							</SiteFrame>
						</OnboardingDraftHost>
					</BookingDraftHost>
				</MessagesUnreadHost>
			</DoctorStandingHost>
		</NotificationsUnreadHost>
	</AuthHost>
</QueryProvider>
