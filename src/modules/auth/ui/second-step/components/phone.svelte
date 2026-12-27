<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { Button } from '$shared/ui/primitives/button';
	import { QrCode } from '$shared/ui/primitives/qr-code';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { formatSetupKey } from '$modules/auth/lib/second-step';
	import type { SecondStepPhoneProps } from '../types';

	let { setup, failed = false, onRetry, locale }: SecondStepPhoneProps = $props();

	const options = $derived({ locale });
</script>

<!-- `d-setup.png`: the QR in its frame, then the key for a phone that does not scan. The QR is drawn in the page by our own
     encoder, so the key goes to nobody else. -->
{#if setup}
	<div class="flex flex-col items-center gap-3" data-testid="second-step-phone">
		<div class="rounded-lg border border-border bg-media-scrim p-3">
			<QrCode
				value={setup.otpauthUri}
				label={m.auth_second_step_setup_qr_label({}, options)}
				class="size-qr"
				testId="second-step-qr"
			/>
		</div>
		<p class="text-center text-body-sm text-muted-foreground">
			{m.auth_second_step_setup_key_hint({}, options)}
		</p>
		<p
			data-testid="second-step-key"
			translate="no"
			class="rounded-md bg-chip px-3 py-2 text-center text-body-lg font-semibold wrap-anywhere text-foreground tabular-nums select-all"
		>
			{formatSetupKey(setup.secret)}
		</p>
	</div>
{:else if failed}
	<div
		role="alert"
		class="flex flex-col items-center gap-3 text-center"
		data-testid="second-step-phone-failed"
	>
		<p class="text-body-md text-foreground">{m.auth_second_step_setup_failed({}, options)}</p>
		<Button
			tone="outline"
			label={m.auth_second_step_setup_retry({}, options)}
			data-testid="second-step-phone-retry"
			onclick={() => onRetry?.()}
		/>
	</div>
{:else}
	<div
		role="status"
		aria-busy="true"
		aria-label={m.auth_second_step_setup_loading({}, options)}
		class="flex flex-col items-center gap-3"
		data-testid="second-step-phone-loading"
	>
		<Skeleton class="size-qr" />
		<Skeleton class="h-touch w-full max-w-narrow" />
	</div>
{/if}
