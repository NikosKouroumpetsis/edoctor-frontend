<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { DiffBox } from '$shared/ui/molecules/diff-box';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import type { StaffLicenseQuoteItem } from '$modules/backoffice/api/licenses';
	import { staffLicenseLabel, staffQuoteSpan } from '$modules/backoffice/lib/licenses';
	import type { LicenseQuoteState } from '../types';

	let {
		locale,
		state,
		quote,
		failure,
		onRetry
	}: {
		locale: SupportedLocale;
		state: LicenseQuoteState;
		/** The server's days, one line for each licence asked for. */
		quote: readonly StaffLicenseQuoteItem[];
		/** Why there are none. */
		failure: string | null;
		/** `null` when asking again changes nothing: another day does. */
		onRetry: (() => void) | null;
	} = $props();

	const options = $derived({ locale });
	const titleId = $props.id();
	const rows = $derived(
		quote.map((item) => ({
			id: item.category,
			label: staffLicenseLabel(item.category, locale),
			value: staffQuoteSpan(item, locale)
		}))
	);
</script>

<!-- 🔴 «Θα ισχύει από … έως …»: the SERVER's days for exactly what is chosen, never counted here. The place stands from the
     start, so a reader of the screen hears them when they come. Every word a text node (U-65.6). -->
<section aria-labelledby={titleId} class="mt-6">
	<h3 id={titleId} class="text-body-lg font-semibold text-foreground">
		{m.backoffice_license_form_result({}, options)}
	</h3>
	<div
		aria-live="polite"
		aria-busy={state === 'loading'}
		data-state={state}
		data-testid="backoffice-license-form-result"
	>
		{#if state === 'ready'}
			<DiffBox {rows} class="mt-3" testId="backoffice-license-form-days" />
		{:else if state === 'loading'}
			<p class="mt-1 text-body-md text-muted-foreground">
				{m.backoffice_license_form_result_wait({}, options)}
			</p>
		{:else if state === 'none'}
			<p class="mt-1 text-body-md text-muted-foreground">
				{m.backoffice_license_form_result_none({}, options)}
			</p>
		{:else if failure}
			<div class="mt-2">
				{#if onRetry}
					<InlineNotice
						variant="danger"
						message={failure}
						actionLabel={m.backoffice_part_retry({}, options)}
						onAction={onRetry}
						testId="backoffice-license-form-result-failure"
						actionTestId="backoffice-license-form-result-retry"
					/>
				{:else}
					<InlineNotice
						variant="danger"
						message={failure}
						testId="backoffice-license-form-result-failure"
					/>
				{/if}
			</div>
		{/if}
	</div>
</section>
