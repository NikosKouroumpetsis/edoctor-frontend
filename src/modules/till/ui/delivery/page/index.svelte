<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import Preview from '../components/preview.svelte';
	import { useTillDelivery } from '../hooks';
	import type { TillDeliveryProps } from '../types';

	let { locale, places, placesFailed, onRetryPlaces, readOnly, links, note }: TillDeliveryProps =
		$props();

	const options = $derived({ locale });
	const page = useTillDelivery({
		locale: () => locale,
		places: () => places,
		placesFailed: () => placesFailed,
		readOnly: () => readOnly,
		links: () => links,
		onRetryPlaces: () => onRetryPlaces()
	});
	const title = $derived(tillSettingsSectionLabel('delivery', locale));
	const frame = $derived({
		backHref: links.settings,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217 · U-243.1: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-delivery-back'
	});
	const headingClass = 'text-label-lg font-semibold text-muted-foreground';
	const WAIT_ROWS = [0, 1, 2];
</script>

{#snippet toAccount()}
	<!-- 🔴 D-W63-55: the account's page of its email (94 «Email επικοινωνίας»). -->
	<Button
		tone="outline"
		radius="full"
		hover={false}
		label={m.doctor_application_row_email({}, options)}
		href={links.accountEmail}
		textClass="text-body-md"
		data-testid="till-delivery-to-account"
	/>
{/snippet}

{#snippet smsWords()}
	<span class="flex min-w-0 flex-1 flex-col">
		<span class="text-body-lg break-words text-foreground"
			>{m.doctor_practice_settings_notifications({}, options)}</span
		>
		<span data-slot="till-delivery-units" class="text-body-sm break-words text-muted-foreground"
			>{page.unitsLine}</span
		>
	</span>
{/snippet}

<!-- 🔴 Wave 6.3 · screen 128 «Αποστολή με email και SMS» (U-304; D-W63-50 … 58; `review/wave6/print.js` `sendBody`,
     `print.css` `.y-ds`, `.y-lk`; `128-send/shots/w-1440*.png`, `w-768.png`, `w-mweb.png`, `m-*.png`): the third row of the
     fourth group of «Ρυθμίσεις ταμείου» — 127's frame and language, a page WITHOUT a bar (each switch saves by itself):
     below 950 with «‹» to the list, inside the tabs below 744; from 950 in the middle of the right column, no «‹» (U-217,
     U-243.1). The title and its line, the note of an ended licence (everything reads, nothing changes, no test; the preview
     still works); «Τρόποι» (Email / SMS, one switch each for every office; «Μόνο τυπωμένη» with both off; printing is each
     device's), «SMS» as the server says who sends it (eDoctor: the units left, 93 a link when it is the doctor's — D-W63-57;
     none left: «Τελείωσαν τα SMS»; the provider: «Από τον πάροχο»), «Email» (its sender, «Δοκιμή στο email σας»); «Τι
     παίρνει ο ασθενής» under them, and from 1128 BESIDE them (127's `laptop`), held under the bar. Every word a text node
     (U-65.6); no colour under the pointer (U-100). -->
{#if page.view === 'failed'}
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-delivery-closed"
	>
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => page.retry()}
			testId="till-delivery-error"
			actionTestId="till-delivery-retry"
		/>
	</StepScreen>
{:else if page.view === 'loading'}
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-delivery-wait"
	>
		<div data-testid="till-delivery-loading" aria-busy="true" aria-label={title} class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		{title}
		subtitle={m.till_delivery_lead({}, options)}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-delivery"
	>
		<div
			data-testid="till-delivery-body"
			data-office={page.office?.id}
			data-readonly={readOnly || undefined}
			data-print-only={page.printOnly || undefined}
		>
			{#if readOnly && note}
				<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
				<div class="mb-6 split:hidden">{@render note()}</div>
			{/if}
			<div class="mt-6 laptop:flex laptop:items-start laptop:gap-receipt-preview-gap">
				<div data-testid="till-delivery-settings" class="min-w-0 laptop:flex-1">
					<!-- 🔴 D-W63-51 (`print.js` `ways`, `.k-psw.q-tmsw`): the two switches of the doctor, a line over and under each. -->
					<section data-testid="till-delivery-ways">
						<h3 class={headingClass}>{m.till_delivery_ways({}, options)}</h3>
						<div class="mt-2 border-t border-line">
							<SwitchCard
								title={m.payments_delivery_method_email({}, options)}
								line={page.line('email')}
								checked={page.ways.email}
								disabled={page.busy}
								look="row"
								onChange={(next) => void page.toggle('email', next)}
								testId="till-delivery-way-email"
							/>
						</div>
						<div class="mt-4 border-t border-line">
							<SwitchCard
								title={m.payments_delivery_method_sms({}, options)}
								line={page.line('sms')}
								checked={page.ways.sms}
								disabled={page.busy}
								look="row"
								onChange={(next) => void page.toggle('sms', next)}
								testId="till-delivery-way-sms"
							/>
						</div>
						{#if page.printOnly}
							<NoticeCard
								tone="warm"
								title={m.till_delivery_print_only_title({}, options)}
								lines={[m.till_delivery_print_only_body({}, options)]}
								testId="till-delivery-print-only"
								class="mt-4"
							/>
						{/if}
						<p class="mt-4 text-body-sm text-muted-foreground">
							{m.till_delivery_print_foot({}, options)}
						</p>
					</section>

					{#if page.ways.sms}
						<section data-testid="till-delivery-sms" data-sender={page.smsSender} class="mt-6">
							<h3 class={headingClass}>{m.payments_delivery_method_sms({}, options)}</h3>
							{#if page.smsSender === 'PROVIDER'}
								<div data-testid="till-delivery-sms-provider" class="mt-2">
									<p class="text-body-lg text-foreground">
										{m.till_delivery_sms_provider({}, options)}
									</p>
									<p class="text-label-lg text-muted-foreground">
										{m.till_delivery_sms_provider_line({}, options)}
									</p>
								</div>
							{:else}
								{#if page.smsSpent}
									<NoticeCard
										tone="warm"
										title={m.till_delivery_sms_spent_title({}, options)}
										lines={[m.till_delivery_sms_spent_body({}, options)]}
										testId="till-delivery-sms-spent"
										class="mt-2"
									/>
								{/if}
								<!-- 🔴 D-W63-57 (`print.js` `smsSec`, `.p-rows .k-irow`): «Ειδοποιήσεις και SMS» with the units left — 93's
								     link («›») only when 93 is the doctor's; the till's licence alone reads it without one. -->
								<div data-testid="till-delivery-units-row" class="mt-2">
									{#if links.notifications}
										<!-- The page's address, already resolved by the screen in the page's language. -->
										<!-- eslint-disable svelte/no-navigation-without-resolve -->
										<a
											href={links.notifications}
											data-testid="till-delivery-notifications"
											class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
										>
											{@render smsWords()}
											<Ionicon
												name="chevron-forward"
												class="icon-md shrink-0 text-muted-foreground"
											/>
										</a>
										<!-- eslint-enable svelte/no-navigation-without-resolve -->
									{:else}
										<div
											data-testid="till-delivery-units"
											class="flex min-h-row w-full flex-row items-center gap-3.5 py-2"
										>
											{@render smsWords()}
										</div>
									{/if}
								</div>
							{/if}
						</section>
					{/if}

					{#if page.ways.email}
						<section data-testid="till-delivery-email" class="mt-6">
							<h3 class={headingClass}>{m.payments_delivery_method_email({}, options)}</h3>
							<div data-testid="till-delivery-email-value" class="mt-2">
								{#if page.fromName}
									<p class="text-body-lg break-words text-foreground">
										{m.till_delivery_email_from({ name: page.fromName }, options)}
									</p>
								{:else if page.office}
									<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
								{/if}
								<p class="text-label-lg text-muted-foreground">
									{m.till_delivery_email_line({}, options)}
								</p>
							</div>
							{#if page.testShown}
								{#if page.testLine}
									<p
										data-testid="till-delivery-test-line"
										aria-live="polite"
										class="mt-3 text-body-sm text-muted-foreground"
									>
										{page.testLine}
									</p>
								{/if}
								{#if page.noEmail}
									<NoticeCard
										tone="warm"
										title={m.till_delivery_no_email({}, options)}
										action={toAccount}
										role="status"
										testId="till-delivery-no-email"
										class="mt-3"
									/>
								{/if}
								<Button
									tone="outline"
									radius="md"
									hover={false}
									label={m.till_delivery_test({}, options)}
									loading={page.testing}
									disabled={page.busy}
									onclick={() => void page.test()}
									textClass="text-body-md"
									class="mt-3"
									data-testid="till-delivery-test"
								/>
							{/if}
						</section>
					{/if}
				</div>
				{#if page.office && page.tabs.length > 0}
					<div
						class="mt-6 laptop:sticky laptop:top-receipt-preview-top laptop:mt-0 laptop:w-receipt-preview laptop:shrink-0"
					>
						<Preview {locale} {page} {headingClass} />
					</div>
				{/if}
			</div>
		</div>
	</StepScreen>
{/if}
