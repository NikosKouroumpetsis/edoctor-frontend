<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { RoundLink } from '$shared/ui/molecules/round-link';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { cn } from '$shared/lib/utils';
	import {
		TILL_SALE_AMOUNT_LENGTH,
		TILL_SALE_PAY_EMAIL_MAX_LENGTH,
		TILL_SALE_PAY_MOBILE_MAX_LENGTH,
		TILL_SALE_PAY_REFERENCE_MAX_LENGTH
	} from '$modules/till/config';
	import { tillProviderBlockNotice } from '$modules/till/lib/attention';
	import { TillSaleFailView } from '$modules/till/ui/run';
	import { useTillSalePay, type TillSale } from '../hooks';
	import type { TillSaleLinks } from '../types';
	import ChoiceRows from './choice-rows.svelte';
	import PayBar from './pay-bar.svelte';

	let {
		sale,
		locale,
		links,
		offline
	}: {
		sale: TillSale;
		locale: SupportedLocale;
		links: TillSaleLinks;
		offline: boolean;
	} = $props();

	const options = $derived({ locale });
	const pay = useTillSalePay({
		sale: () => sale,
		locale: () => locale,
		links: () => links,
		offline: () => offline
	});
	const view = $derived(pay.view);
	// 🔴 w64-w6c (D-W64-6H): the block's notice — «Ο πάροχος δεν δέχεται αποδείξεις», its reason since when, «Η απόδειξη μένει
	// ανοιχτή και εκδίδεται μόλις λυθεί.»; a block not read yet is «anything else» (`lib/attention`, ONE place).
	const blockNotice = $derived(
		tillProviderBlockNotice(
			sale.providerBlock ?? { reason: 'other', since: null },
			'issue',
			sale.now,
			locale
		)
	);
	const h2 = 'text-body-lg font-semibold text-foreground';
</script>

{#snippet toDelivery()}
	<!-- 🔴 D-W63-52: the way on — «Αποστολή με email και SMS» (screen 128). -->
	<Button
		tone="outline"
		hover={false}
		radius="full"
		label={m.till_settings_delivery({}, options)}
		href={links.delivery}
		data-testid="till-sale-pay-delivery-closed-action"
	/>
{/snippet}

{#snippet toProvider()}
	<Button
		tone="outline"
		hover={false}
		radius="full"
		label={m.till_provider_connect({}, options)}
		href={links.provider}
		data-testid="till-sale-pay-blocked-action"
	/>
{/snippet}

<!-- 🔴 D-W62-D4 · D9: a charge whose answer never came is told here, in 112's address, by 114's page («Συνέχεια»). -->
{#if pay.lostPage}
	<TillSaleFailView
		page={pay.lostPage}
		busy={pay.busy}
		links={{ till: links.till, cart: links.cart, pay: links.pay, fromPay: null }}
		onContinue={() => void pay.resume()}
	/>
{:else}
	<main
		data-testid="till-sale-pay"
		data-view={pay.state}
		data-method={view?.method ?? undefined}
		class="px-gutter-sm pt-3 pb-page-bar tablet:pt-section tablet:pb-section-lg"
	>
		<div class="mx-auto w-full tablet:max-w-form split:w-fit split:max-w-none">
			<div class="tablet:hidden">
				<RoundLink
					href={links.cart}
					label={m.payments_sale_add_back({}, options)}
					icon="chevron-back"
					testId="till-sale-pay-back"
				/>
			</div>
			{#if view?.eyebrow}
				<p
					data-testid="till-sale-pay-eyebrow"
					class="mt-3 text-label-lg font-semibold text-muted-foreground tablet:mt-0"
				>
					{view.eyebrow}
					{#if view.number}<b
							data-testid="till-sale-pay-number"
							class="font-bold text-foreground tabular-nums">{view.number}</b
						>{/if}
				</p>
			{/if}
			<h1 class="mt-1 text-heading-lg text-foreground">{m.payments_payment_title({}, options)}</h1>

			{#if pay.state === 'failed'}
				<div class="mt-5">
					<InlineNotice
						variant="danger"
						message={m.doctor_dashboard_load_error({}, options)}
						actionLabel={m.doctor_dashboard_retry({}, options)}
						onAction={() => pay.retry()}
						testId="till-sale-pay-error"
					/>
				</div>
			{:else if pay.state === 'loading' || !view}
				<div data-testid="till-sale-pay-loading" aria-busy="true" class="mt-5 grid gap-4">
					<Skeleton class="h-placeholder-xl w-full rounded-lg" />
					<Skeleton class="h-control-md w-1/2 rounded-md" />
				</div>
			{:else}
				<p data-testid="till-sale-pay-amount" class="mt-2 grid gap-0.5 tablet:hidden">
					<b class="text-display-xs font-semibold text-foreground tabular-nums">{view.amount}</b>
					<span data-testid="till-sale-pay-summary" class="text-body-sm text-muted-foreground"
						>{view.summary}</span
					>
				</p>
				<div
					data-testid="till-sale-pay-columns"
					class="mt-6 flex flex-col gap-6 split:grid split:grid-checkout split:items-start"
				>
					<div class="min-w-0 split:col-start-1 split:row-start-1">
						{#if view.blocked}
							<NoticeCard
								tone="warm"
								title={blockNotice.title}
								lines={[blockNotice.line]}
								action={toProvider}
								testId="till-sale-pay-blocked"
								class="mb-5"
							/>
						{:else if view.cardDown}
							<NoticeCard
								tone="neutral"
								title={m.payments_sale_pay_card_down_title({}, options)}
								lines={[m.payments_sale_pay_card_down_body({}, options)]}
								testId="till-sale-pay-card-down"
								class="mb-5"
							/>
						{/if}
						<section data-testid="till-sale-pay-method">
							<h2 class={h2}>{m.payments_sale_pay_method_title({}, options)}</h2>
							<div class="mt-3">
								<ChoiceRows
									label={m.payments_sale_pay_method_title({}, options)}
									rows={view.methods}
									dense
									onChoose={(id) => pay.chooseMethod(id)}
									testId="till-sale-pay-methods"
									rowTestIdPrefix="till-sale-pay-method"
								/>
							</div>
							{#if view.cash}
								<div class="mt-4">
									<TextField
										label={m.payments_sale_pay_given_label({}, options)}
										size="lg"
										inputmode="decimal"
										autocomplete="off"
										maxlength={TILL_SALE_AMOUNT_LENGTH}
										bind:value={() => pay.draft.given, (next: string) => pay.typeGiven(next)}
										data-testid="till-sale-pay-given-field"
									/>
									<p
										data-testid="till-sale-pay-given-note"
										aria-live="polite"
										class={cn(
											'mx-0.5 mt-0.5 min-h-5 text-body-sm',
											view.given?.short ? 'text-danger-text' : 'text-muted-foreground'
										)}
									>
										{view.given?.text ?? ''}
									</p>
								</div>
							{/if}
							{#if view.reference}
								<div class="mt-4">
									<TextField
										label={m.payments_sale_pay_reference_label({}, options)}
										size="lg"
										autocomplete="off"
										maxlength={TILL_SALE_PAY_REFERENCE_MAX_LENGTH}
										bind:value={
											() => pay.draft.reference, (next: string) => pay.typeReference(next)
										}
										data-testid="till-sale-pay-reference-field"
									/>
									<p
										data-testid="till-sale-pay-reference-note"
										class="mx-0.5 mt-0.5 text-body-sm text-muted-foreground"
									>
										{m.payments_sale_pay_reference_hint({}, options)}
									</p>
								</div>
							{/if}
							{#if view.where}
								<h3 class="mt-5 mb-2 text-body-md font-semibold text-foreground">
									{view.where.title}
								</h3>
								<ChoiceRows
									label={view.where.title}
									rows={view.where.rows}
									dense
									onChoose={(id) => pay.choosePlace(id)}
									testId="till-sale-pay-where"
									rowTestIdPrefix="till-sale-pay-where"
								/>
							{/if}
						</section>
						<!-- 🔴 D-W63-27: no way left to send it (the browser does not print, no SMS, no Email) — no section; the
						     receipt goes out by 115's QR. 🔴 D-W63-52 (screen 128): nothing prints and the doctor keeps Email and SMS
						     off — «Εκτύπωση» unavailable, the note and its way to 128, «Πληρωμή» locked. -->
						{#if view.deliveries.length > 0}
							<section data-testid="till-sale-pay-delivery" class="mt-6">
								<h2 class={h2}>{m.payments_sale_pay_delivery_title({}, options)}</h2>
								<div class="mt-3">
									<ChoiceRows
										label={m.payments_sale_pay_delivery_title({}, options)}
										rows={view.deliveries}
										dense
										onChoose={(id) => pay.chooseDelivery(id)}
										testId="till-sale-pay-deliveries"
										rowTestIdPrefix="till-sale-pay-delivery"
									/>
								</div>
								{#if view.deliveryClosed}
									<NoticeCard
										tone="warm"
										title={m.payments_sale_pay_delivery_none({}, options)}
										action={toDelivery}
										testId="till-sale-pay-delivery-closed"
										class="mt-4"
									/>
								{/if}
								{#if view.field?.kind === 'sms'}
									<div class="mt-4">
										<TextField
											label={m.payments_sale_pay_delivery_mobile({}, options)}
											size="lg"
											inputmode="tel"
											autocomplete="off"
											maxlength={TILL_SALE_PAY_MOBILE_MAX_LENGTH}
											error={view.field.error ?? undefined}
											bind:value={() => pay.draft.sms, (next: string) => pay.typeSms(next)}
											data-testid="till-sale-pay-sms-field"
										/>
									</div>
								{:else if view.field?.kind === 'email'}
									<div class="mt-4">
										<TextField
											label={m.payments_delivery_method_email({}, options)}
											size="lg"
											inputmode="email"
											autocomplete="off"
											maxlength={TILL_SALE_PAY_EMAIL_MAX_LENGTH}
											error={view.field.error ?? undefined}
											bind:value={() => pay.draft.email, (next: string) => pay.typeEmail(next)}
											data-testid="till-sale-pay-email-field"
										/>
									</div>
								{/if}
							</section>
						{/if}
						{#if view.foot}
							<p data-testid="till-sale-pay-foot" class="mt-5 text-body-sm text-muted-foreground">
								{view.foot}
							</p>
						{/if}
					</div>
					<div
						class="hidden tablet:block split:sticky split:top-card-sticky-top split:col-start-2 split:row-start-1"
					>
						<section
							data-testid="till-sale-pay-total"
							class="rounded-xl border border-line p-6 shadow-overlay"
						>
							<h2 class="text-title-sm text-foreground">
								{m.payments_sale_total_payable({}, options)}
							</h2>
							<p
								data-testid="till-sale-pay-total-amount"
								class="mt-1 text-heading-lg text-foreground tabular-nums"
							>
								{view.amount}
							</p>
							<p
								data-testid="till-sale-pay-total-summary"
								class="text-body-sm text-muted-foreground"
							>
								{view.summary}
							</p>
							<Button
								tone="accent"
								radius="full"
								hover={false}
								label={view.action.label}
								disabled={view.action.disabled}
								loading={pay.busy}
								onclick={() => void pay.press()}
								textClass="text-body-lg"
								class="mt-5 w-full"
								data-testid="till-sale-pay-action"
							/>
							{#if view.reason}
								<p
									data-testid="till-sale-pay-why"
									class="mt-2 text-label-lg font-normal text-muted-foreground"
								>
									{view.reason}
								</p>
							{/if}
						</section>
					</div>
				</div>
				<PayBar {pay} {view} />
			{/if}
		</div>
	</main>
{/if}
