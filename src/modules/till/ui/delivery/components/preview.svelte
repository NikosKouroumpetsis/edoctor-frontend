<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { isTillDeliveryWay } from '$modules/till/lib/delivery';
	import type { TillDeliveryPage } from '../hooks';
	import Mail from './mail.svelte';
	import Sms from './sms.svelte';

	let {
		locale,
		page,
		headingClass
	}: { locale: SupportedLocale; page: TillDeliveryPage; headingClass: string } = $props();

	const options = $derived({ locale });
</script>

<!-- 🔴 D-W63-56 · D-W63-58 (`print.js` `sendBody` `prev`, `print.css` `.y-lkprev`, `.y-lkpaper`, `.y-smsnote`;
     `128-send/shots/w-1440.png`, `w-1440-sms.png`, `w-1440-provider.png`): «Τι παίρνει ο ασθενής» — «Email» / «SMS» (the open
     ways alone; one open, no tabs), the message on the chip's fill: the email or the SMS of the office's latest receipt (its
     sample before the first), from the server's data; the SMS the provider sends is told, never drawn (its text is the
     provider's). The line under it names the office. -->
<section data-testid="till-delivery-preview" data-tab={page.tab ?? undefined}>
	<h3 class={headingClass}>{m.till_delivery_preview({}, options)}</h3>
	{#if page.tabs.length > 1}
		<PillTabs
			variant="solid"
			tabs={page.tabs}
			value={page.tab ?? undefined}
			onChange={(value) => {
				if (isTillDeliveryWay(value)) page.pickTab(value);
			}}
			aria-label={m.till_delivery_preview({}, options)}
			testId="till-delivery-tabs"
			testIdPrefix="till-delivery-tab"
			class="mt-2"
		/>
	{/if}
	<div
		data-testid="till-delivery-paper"
		class="mt-3 grid place-items-center overflow-hidden rounded-md bg-chip px-3 py-5"
	>
		{#if page.tab === 'sms' && page.smsSender === 'PROVIDER'}
			<p
				data-testid="till-delivery-sms-note"
				class="max-w-receipt-mail-preview text-center text-body-sm text-muted-foreground"
			>
				{m.till_delivery_sms_provider_note({}, options)}
			</p>
		{:else if page.previewFailed}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => page.retryPreview()}
				testId="till-delivery-preview-error"
				actionTestId="till-delivery-preview-retry"
			/>
		{:else if page.tab === 'email' && page.mail}
			<Mail {locale} mail={page.mail} />
		{:else if page.tab === 'sms' && page.smsText}
			<Sms {locale} text={page.smsText} unitsLine={page.smsUnitsLine} />
		{:else}
			<div data-testid="till-delivery-preview-loading" aria-busy="true">
				<Skeleton
					class={[
						'h-pane-skeleton',
						page.tab === 'sms' ? 'w-receipt-sms' : 'w-receipt-mail-preview'
					].join(' ')}
				/>
			</div>
		{/if}
	</div>
	{#if page.office}
		<p data-testid="till-delivery-preview-foot" class="mt-3 text-body-sm text-muted-foreground">
			{m.till_delivery_preview_foot({ office: page.office.title }, options)}
		</p>
	{/if}
</section>
