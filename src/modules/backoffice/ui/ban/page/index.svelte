<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { getSessionOptional } from '$shared/state/session';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { staffAccountLine } from '$modules/backoffice/lib/doctors';
	import { canRevoke } from '$modules/backoffice/lib/rights';
	import DetailRow from '$modules/backoffice/ui/detail-row';
	import ReasonDialog from '$modules/backoffice/ui/reason-dialog';
	import { useBan } from '../hooks';
	import type { BanProps } from '../types';

	let { locale, card }: BanProps = $props();

	const options = $derived({ locale });
	const session = getSessionOptional();
	const mayBan = $derived(canRevoke(session?.staff?.role));
	const ban = useBan({ account: () => card, locale: () => locale });
	const reason = $derived(
		card.ban?.reason ? m.backoffice_ban_reason({ reason: card.ban.reason }, options) : null
	);
</script>

<!-- Wave 7.2 · screen 149 «Λογαριασμός», the last section of a doctor's card: whether the account may sign in, since when,
     by whom and why — and for the admin and the semi admin the ban in the colour of what cannot be undone lightly, or its
     lifting. Both ask for a reason. -->
<DetailRow
	title={m.backoffice_ban_title({}, options)}
	lines={[staffAccountLine(card, locale), card.banned ? reason : null]}
	testId="doctor-account"
>
	{#if mayBan}
		<TextButton
			label={card.banned
				? m.backoffice_ban_lift_action({}, options)
				: m.backoffice_ban_action({}, options)}
			tone={card.banned ? 'foreground' : 'danger'}
			underline
			textClass="text-body-sm underline-offset-3"
			onclick={() => ban.ask(card.banned)}
			data-testid={card.banned ? 'doctor-account-lift' : 'doctor-account-ban'}
			class="mt-2 -mb-3.5"
		/>
	{/if}
</DetailRow>

<ReasonDialog
	bind:open={
		() => ban.open,
		(next) => {
			if (!next) ban.dismiss();
		}
	}
	{locale}
	title={ban.lifting
		? m.backoffice_ban_lift_title({}, options)
		: m.backoffice_ban_dialog_title({}, options)}
	body={ban.lifting
		? m.backoffice_ban_lift_body({}, options)
		: m.backoffice_ban_dialog_body({}, options)}
	confirmLabel={ban.lifting
		? m.backoffice_ban_lift_confirm({}, options)
		: m.backoffice_ban_dialog_confirm({}, options)}
	reasonLabel={m.backoffice_doctor_reason({}, options)}
	pending={ban.pending}
	failure={ban.failure}
	onConfirm={(words) => ban.confirm(words)}
	testId="doctor-ban"
/>
