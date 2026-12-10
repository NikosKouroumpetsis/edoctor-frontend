<script lang="ts">
	import type { Snippet } from 'svelte';
	import CashIcon from '~icons/lucide/banknote';
	import CardIcon from '~icons/lucide/credit-card';
	import IrisIcon from '~icons/lucide/smartphone';
	import BankIcon from '~icons/lucide/landmark';
	import CheckIcon from '~icons/lucide/file-check';
	import LaterIcon from '~icons/lucide/clock';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import {
		SelectableCards,
		type SelectableCardsOption
	} from '$shared/ui/molecules/selectable-cards';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import {
		TILL_SETUP_MORE_WAYS,
		TILL_SETUP_WAYS,
		type TillSetupWay
	} from '$modules/till/lib/setup';
	import { useTillSetupPay, type TillSetup } from '../hooks';
	import { scrollToFirstProblem } from '../lib';
	import Frame from './frame.svelte';

	let {
		setup,
		locale,
		brand
	}: {
		setup: TillSetup;
		locale: SupportedLocale;
		brand?: Snippet;
	} = $props();

	const options = $derived({ locale });
	const step = useTillSetupPay({ setup: () => setup, locale: () => locale });
	const groupId = $props.id();
	let body = $state<HTMLElement | null>(null);

	/** A card's words and glyph (`setup.js` `PAY`, `PAY_MORE`): the sign-up's cards, the card's line where it is set. */
	function cardOf(way: TillSetupWay): SelectableCardsOption {
		switch (way) {
			case 'cash':
				return {
					value: way,
					title: m.doctor_detail_office_payment_cash({}, options),
					description: m.doctor_onboarding_payments_cash_hint({}, options),
					icon: cashIcon
				};
			case 'pos':
				return {
					value: way,
					title: m.doctor_detail_office_payment_card({}, options),
					description: m.till_setup_pay_card_line({}, options),
					icon: cardIcon
				};
			case 'iris':
				return {
					value: way,
					title: m.doctor_detail_office_payment_iris({}, options),
					description: m.doctor_onboarding_payments_iris_hint({}, options),
					icon: irisIcon
				};
			case 'deposit':
				return { value: way, title: m.till_setup_pay_deposit({}, options), icon: bankIcon };
			case 'check':
				return { value: way, title: m.till_setup_pay_check({}, options), icon: checkIcon };
			case 'credit':
				return {
					value: way,
					title: m.till_setup_pay_credit({}, options),
					description: m.till_setup_pay_credit_line({}, options),
					icon: laterIcon
				};
		}
	}

	const cards = $derived<SelectableCardsOption[]>(
		(step.moreOpen ? [...TILL_SETUP_WAYS, ...TILL_SETUP_MORE_WAYS] : TILL_SETUP_WAYS).map(cardOf)
	);

	/** «Ολοκλήρωση» and «Αποθήκευση και έξοδος»: the menus stored; `true` once they are. */
	async function commit(): Promise<boolean> {
		const stored = await step.save();
		if (!stored) await scrollToFirstProblem(body);
		return stored;
	}

	async function next() {
		if (await commit()) setup.goNext('pay');
	}
</script>

{#snippet cashIcon()}<CashIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet cardIcon()}<CardIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet irisIcon()}<IrisIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet bankIcon()}<BankIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet checkIcon()}<CheckIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet laterIcon()}<LaterIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}

<!-- 🔴 Wave 6.1 · screen 97, step 6 «Πώς πληρώνουν στο ταμείο;» (D-W61-AC, D-W61-AG; `setup.js` `pay`, `97-setup/shots/
     m-pay.png`, `m-pay-more.png`, `w-pay-1440.png`): the sign-up's cards one under the other (U-112), each with its glyph —
     «Μετρητά», «Κάρτα» with where its terminal is set, «IRIS»; «Περισσότεροι τρόποι» (underlined) adds «Κατάθεση σε
     λογαριασμό» (D-W62-1B), «Επιταγή», «Επί πιστώσει»; at least one; «Ξεκινήσαμε από όσα δηλώσατε…»; «Ολοκλήρωση». No colour under the
     pointer (U-100). -->
<Frame
	{setup}
	{locale}
	{brand}
	step="pay"
	title={m.till_setup_pay_title({}, options)}
	subtitle={m.till_setup_pay_lead({}, options)}
	next={{
		label: m.till_setup_finish({}, options),
		disabled: !step.ready,
		loading: step.saving,
		onClick: () => void next()
	}}
	commit={step.ready ? commit : undefined}
	testId="till-setup-pay"
>
	<div bind:this={body}>
		{#if !step.loaded}
			<div aria-busy="true" class="grid gap-3" data-testid="till-setup-pay-wait">
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
			</div>
		{:else}
			<h2 id={groupId} class="sr-only">{m.till_setup_pay_title({}, options)}</h2>
			<SelectableCards
				type="multiple"
				labelledBy={groupId}
				hover={false}
				value={step.ways}
				onChange={(next) => step.choose(Array.isArray(next) ? next : [])}
				options={cards}
				testId="till-setup-pay-ways"
			/>
			{#if !step.moreOpen}
				<div class="mt-4">
					<TextButton
						label={m.till_setup_pay_more({}, options)}
						tone="foreground"
						underline
						onclick={() => step.openMore()}
						data-testid="till-setup-pay-more"
					/>
				</div>
			{/if}
			<p
				data-testid="till-setup-pay-help"
				class="mt-4 text-label-lg font-normal text-muted-foreground"
			>
				{m.till_setup_pay_from_profile({}, options)}
			</p>
		{/if}
		{#if step.failure}
			<p
				role="alert"
				data-testid="till-setup-pay-failure"
				class="mt-3 text-label-lg font-medium text-danger-text"
			>
				{step.failure}
			</p>
		{/if}
	</div>
</Frame>
