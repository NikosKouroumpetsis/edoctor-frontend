<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { PaymentPicker } from '$shared/ui/organisms/payment-picker';

	const labels = {
		group: 'Τρόποι πληρωμής',
		options: {
			CASH: { title: 'Μετρητά', description: 'Την ημέρα της επίσκεψης.' },
			CARD: { title: 'Κάρτα', description: 'Χρεωστική ή πιστωτική.' },
			IRIS: { title: 'IRIS', description: 'Με το κινητό.' },
			STUDENT_CARD: { title: 'Φοιτητική κάρτα' },
			UNEMPLOYMENT_CARD: { title: 'Κάρτα ανεργίας' }
		}
	};

	// D-W53-39: the five ways as cards one under the other.
	const { Story } = defineMeta({
		title: 'Organisms/PaymentPicker',
		component: PaymentPicker,
		tags: ['autodocs']
	});
</script>

<script lang="ts">
	let chosen = $state<string[]>(['CASH', 'CARD']);
	let none = $state<string[]>([]);
</script>

<Story name="Two chosen">
	{#snippet template()}
		<div class="w-full max-w-form">
			<PaymentPicker {labels} value={chosen} onChange={(next) => (chosen = next)} testId="two" />
		</div>
	{/snippet}
</Story>

<Story name="None">
	{#snippet template()}
		<div class="w-full max-w-form">
			<PaymentPicker {labels} value={none} onChange={(next) => (none = next)} testId="none" />
		</div>
	{/snippet}
</Story>
