<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';

	let {
		open,
		locale,
		onStay,
		onLeave
	}: { open: boolean; locale: SupportedLocale; onStay: () => void; onLeave: () => void } = $props();

	const options = $derived({ locale });
</script>

<!-- Leaving a step of the sign-up with something typed and not saved (screen 150): the strong button keeps the words. -->
<ActionDialog
	bind:open={() => open, (next) => !next && onStay()}
	title={m.backoffice_setup_leave_title({}, options)}
	closeLabel={m.common_close({}, options)}
	onDismiss={onStay}
	testId="doctor-work-leave"
>
	<p class="text-body-md text-muted-foreground">{m.backoffice_setup_leave_body({}, options)}</p>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.backoffice_setup_leave_stay({}, options)}
				class="w-full"
				onclick={onStay}
				data-testid="doctor-work-leave-stay"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.backoffice_setup_leave_go({}, options)}
				class="w-full"
				onclick={onLeave}
				data-testid="doctor-work-leave-go"
			/>
		</div>
	{/snippet}
</ActionDialog>
