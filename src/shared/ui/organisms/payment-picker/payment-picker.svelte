<script lang="ts" module>
	import type { OfficePaymentOption } from '$shared/lib/office-form';

	/** The words of the five ways, already localized by the caller: each its name and, for some, a line. */
	export type PaymentPickerLabels = {
		/** The group's name for a reader (no heading on the screen says it). */
		group: string;
		options: Record<OfficePaymentOption, { title: string; description?: string }>;
	};
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import CashIcon from '~icons/lucide/banknote';
	import CardIcon from '~icons/lucide/credit-card';
	import IrisIcon from '~icons/lucide/smartphone';
	import StudentIcon from '~icons/lucide/graduation-cap';
	import UnemploymentIcon from '~icons/lucide/id-card';
	import { OFFICE_PAYMENT_OPTIONS, officePaymentOptionsOf } from '$shared/lib/office-form';
	import { SelectableCards } from '$shared/ui/molecules/selectable-cards';

	let {
		labels,
		value,
		onChange,
		testId
	}: {
		labels: PaymentPickerLabels;
		/** The ways chosen; only the five offered are ever read (U-111.2). */
		value: readonly string[];
		/** The ways after a press, only the five offered, in their order. */
		onChange: (next: OfficePaymentOption[]) => void;
		/** The cards' own (`${testId}-${way}`). */
		testId: string;
	} = $props();

	const groupHeading = $props.id();
	const chosen = $derived(officePaymentOptionsOf(value));
	const icons: Record<OfficePaymentOption, Snippet> = {
		CASH: cashIcon,
		CARD: cardIcon,
		IRIS: irisIcon,
		STUDENT_CARD: studentIcon,
		UNEMPLOYMENT_CARD: unemploymentIcon
	};
</script>

{#snippet cashIcon()}<CashIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet cardIcon()}<CardIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet irisIcon()}<IrisIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet studentIcon()}<StudentIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet unemploymentIcon()}<UnemploymentIcon
		aria-hidden="true"
		class="icon-xl shrink-0"
	/>{/snippet}

<!-- 🔴 D-W53-39 (card w53-w2; the sign-up's ways to pay of wave 3, record §6.8, U-111.2, now
     shared): the five ways as cards one under the other (U-110.2 / U-112.1), never an online one. No colour under the
     pointer (U-100). -->
<div data-slot="payment-picker">
	<h2 id={groupHeading} class="sr-only">{labels.group}</h2>
	<SelectableCards
		type="multiple"
		labelledBy={groupHeading}
		hover={false}
		value={chosen}
		onChange={(next) => onChange(officePaymentOptionsOf(Array.isArray(next) ? next : []))}
		options={OFFICE_PAYMENT_OPTIONS.map((way) => ({
			value: way,
			title: labels.options[way].title,
			description: labels.options[way].description,
			icon: icons[way]
		}))}
		{testId}
	/>
</div>
