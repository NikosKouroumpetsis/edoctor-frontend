<script lang="ts">
	import Invitation from '$modules/backoffice/ui/invitation';
	import Invite from '$modules/backoffice/ui/invite';
	import Member from '$modules/backoffice/ui/member';
	import Role from '$modules/backoffice/ui/role';
	import Team from '$modules/backoffice/ui/team';
	import { useBackofficeTeamScreen } from '../hooks';
	import type { BackofficeTeamScreenProps } from '../types';

	let { data }: BackofficeTeamScreenProps = $props();

	const screen = useBackofficeTeamScreen(() => data);
	const address = $derived(screen.address);
</script>

<!-- Wave 7.1 · screen 142 «Ομάδα» inside the backoffice's frame: the team, and what the address names beside it from 950
     (below, in its place) — «Νέο μέλος», a member, the member's role, an invitation. The screen composes the slices, one
     per address (`#key`), each starting its own state as a route of its own would. -->
<Team locale={screen.locale} {address} links={screen.links}>
	{#snippet pane()}
		{#if address.view === 'new'}
			<Invite locale={screen.locale} links={screen.links} />
		{:else if address.view === 'member'}
			{#key address.tenantUserId}
				<Member
					locale={screen.locale}
					tenantUserId={address.tenantUserId}
					links={{ list: screen.links.list, role: screen.role(address.tenantUserId) }}
				/>
			{/key}
		{:else if address.view === 'role'}
			{#key address.tenantUserId}
				<Role
					locale={screen.locale}
					tenantUserId={address.tenantUserId}
					links={{
						list: screen.links.list,
						member: screen.links.member(address.tenantUserId)
					}}
				/>
			{/key}
		{:else if address.view === 'invitation'}
			{#key address.invitationId}
				<Invitation
					locale={screen.locale}
					invitationId={address.invitationId}
					links={{ list: screen.links.list }}
				/>
			{/key}
		{/if}
	{/snippet}
</Team>
