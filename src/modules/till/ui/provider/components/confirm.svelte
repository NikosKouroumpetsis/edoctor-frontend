<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillProviderAsked } from '../types';

	let {
		locale,
		asked,
		busy,
		onConfirm,
		onClose
	}: {
		locale: SupportedLocale;
		/** The window open (`null` closed): «Αποσύνδεση παρόχου;» or «Διαγραφή κωδικών μητρώου;». */
		asked: TillProviderAsked | null;
		/** Its first button's write on its way: the button says so, the window stays. */
		busy: boolean;
		onConfirm: () => void;
		onClose: () => void;
	} = $props();

	const options = $derived({ locale });
	// The window keeps its words while it leaves (its question closed, its way out still in sight).
	let last = $state<TillProviderAsked>('disconnect');
	$effect(() => {
		if (asked) last = asked;
	});
	const mode = $derived(asked ?? last);
	const words = $derived(
		mode === 'disconnect'
			? {
					title: m.till_provider_disconnect_title({}, options),
					body: m.till_provider_disconnect_body({}, options),
					confirm: m.till_provider_disconnect({}, options)
				}
			: {
					title: m.till_registry_delete_title({}, options),
					body: m.till_registry_delete_body({}, options),
					confirm: m.till_registry_delete({}, options)
				}
	);
</script>

<!-- 🔴 D-W61-4I · U-255.2 (`till.js` `pvSheet`, `101-provider/shots/m-off.png`, `m-gsisdel.png`, `w-1440-off.png`): the one
     small window of the section — the shared `ActionDialog` (from below under 744, in the middle from it; screens 87 / 100's
     way). «Αποσύνδεση παρόχου;» says what stops and what stays; «Διαγραφή κωδικών μητρώου;» likewise. The two buttons one
     under the other, the strong one first (the prototype's sheet). Nothing changes before the first one. -->
<ActionDialog
	bind:open={() => asked !== null, (next) => !next && onClose()}
	title={words.title}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => onClose()}
	testId="till-provider-dialog"
>
	<p
		data-testid="till-provider-dialog-body"
		data-mode={mode}
		class="text-body-md text-muted-foreground"
	>
		{words.body}
	</p>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={words.confirm}
				loading={busy}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => onConfirm()}
				data-testid="till-provider-dialog-confirm"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_photos_cancel({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => onClose()}
				data-testid="till-provider-dialog-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
