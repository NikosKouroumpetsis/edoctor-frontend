<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { useIdle } from '../hooks';
	import type { IdleGuardProps } from '../types';

	let { locale, onOver, onMove, onSignOut }: IdleGuardProps = $props();

	const options = $derived({ locale });
	const idle = useIdle({ onOver: () => onOver(), onMove: (movedAt) => onMove(movedAt) });
	const words = (seconds: number) =>
		seconds === 1
			? m.backoffice_idle_body_one({}, options)
			: m.backoffice_idle_body({ seconds }, options);
</script>

<!-- Wave 7.1 · screen 141 (`prototype/7.1/src/bo.js` `D.idle`): «Είστε ακόμη εδώ;» for the last minute of the 30 without
     movement, over whatever page is open. Closing it, by any way, is an answer: somebody is here. A screen reader hears the
     sentence once; the countdown itself is for the eyes. -->
<ActionDialog
	open={idle.asking}
	title={m.backoffice_idle_title({}, options)}
	closeLabel={m.common_close({}, options)}
	onDismiss={idle.stay}
	testId="backoffice-idle"
>
	<p role="alert" class="sr-only">{words(idle.firstSeconds)}</p>
	<p
		aria-hidden="true"
		data-testid="backoffice-idle-body"
		class="text-body-md text-muted-foreground tabular-nums"
	>
		{words(idle.seconds)}
	</p>
	{#snippet footer()}
		<Button
			tone="outline"
			hover={false}
			label={m.account_menu_sign_out({}, options)}
			textClass="text-body-lg"
			class="flex-1"
			onclick={() => {
				if (idle.answer()) onSignOut();
			}}
			data-testid="backoffice-idle-sign-out"
		/>
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={m.backoffice_idle_stay({}, options)}
			textClass="text-body-lg"
			class="flex-1"
			onclick={idle.stay}
			data-testid="backoffice-idle-stay"
		/>
	{/snippet}
</ActionDialog>
