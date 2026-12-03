<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { tillSeriesRemoval } from '$modules/till/lib/series-form';
	import type { TillSeriesDetail } from '../hooks';

	let { locale, detail }: { locale: SupportedLocale; detail: TillSeriesDetail } = $props();

	const options = $derived({ locale });
	const words = $derived(detail.series ? tillSeriesRemoval(detail.series, locale) : null);
</script>

<!-- 🔴 U-255 · D-W61-6D (`till.js` `seSheet`, `103-serie/shots/m-del.png`, `m-delstart.png`, `w-1440-del.png`): the one small
     window of the page — the shared `ActionDialog` (from below under 744, in the middle from it; screen 100's way).
     «Αρχειοθέτηση σειράς;» / «Διαγραφή σειράς;» says what stops, what stays and — from the server's facts alone — which
     series becomes the default of the kind (or that it was the only one) and the one «Νέα απόδειξη» will open with. The two
     buttons one under the other, the strong one first. Nothing changes before the first one. Every word a text node. -->
{#if words}
	<ActionDialog
		bind:open={() => detail.asked, (next) => detail.ask(next)}
		title={words.title}
		wrapTitle
		closeLabel={m.booking_close({}, options)}
		onDismiss={() => detail.ask(false)}
		testId="till-series-dialog"
	>
		<p data-testid="till-series-dialog-body" class="text-body-md text-muted-foreground">
			{words.body}
		</p>
		{#snippet footer()}
			<div class="flex w-full flex-col gap-3">
				<Button
					tone="contrast"
					bordered={false}
					hover={false}
					label={words.action}
					loading={detail.removing}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => void detail.remove()}
					data-testid="till-series-dialog-confirm"
				/>
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_photos_cancel({}, options)}
					textClass="text-body-lg"
					class="w-full"
					onclick={() => detail.ask(false)}
					data-testid="till-series-dialog-cancel"
				/>
			</div>
		{/snippet}
	</ActionDialog>
{/if}
