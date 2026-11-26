<script lang="ts" module>
	/** The three fields of an address that are typed: one street line, the postal code, the town. */
	export type AddressFieldsValues = { streetLine: string; postalCode: string; city: string };

	/** Every word of the group, already localized by the caller (U-03.5). */
	export type AddressFieldsLabels = {
		country: string;
		/** The country's one value, read only («Ελλάδα»). */
		countryValue: string;
		street: string;
		postalCode: string;
		city: string;
		/** Said under the group while the postal code is typed but is not five digits. */
		postalCodeError: string;
	};
</script>

<script lang="ts">
	import {
		ADDRESS_CITY_MAX_LENGTH,
		ADDRESS_POSTAL_CODE_MAX_LENGTH,
		ADDRESS_STREET_LINE_MAX_LENGTH,
		isValidPostalCode,
		keepPostalCodeInput
	} from '$shared/lib/address-search';
	import { TextField } from '$shared/ui/molecules/text-field';

	let {
		values,
		labels,
		onChange,
		testId
	}: {
		values: AddressFieldsValues;
		labels: AddressFieldsLabels;
		/** One field changed: its new words (the postal code already kept to digits and a space). */
		onChange: (edits: Partial<AddressFieldsValues>) => void;
		/** The prefix of the group's test ids: `<id>-address-fields`, `<id>-street`, `<id>-postal-code`, `<id>-city`. */
		testId: string;
	} = $props();

	const postalCodeWrong = $derived(
		values.postalCode.trim() !== '' && !isValidPostalCode(values.postalCode)
	);

	/** The field shows only what it keeps (digits and a space): a refused key leaves no letter behind (U-65.6). */
	function showKeptPostalCode(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = keepPostalCodeInput(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}

	const joined = 'rounded-none';
	// W8-Δ5: one joined group — no field keeps its own gap below (`pb-1`), so each edge lies on the next one's (`-mt-px`);
	// the field in error comes over its neighbours so its whole edge shows, and the one in focus over that (Delta 2).
	const member = 'pb-0 focus-within:z-20';
</script>

<!-- Record §6.7.3 (Airbnb's 9.32.11), 🔴 D-W53-03 (one group for every address, moved from the sign-up's confirmation):
     the joined fields — the country (read only), the street and number in one line (D-W3-04: the server splits it), the
     postal code (digits and a space only, 5 digits), the town. One joined group, edge on edge, no gap between (W8-Δ5).
     🔴 U-65.6: each stops at the server's limit and shows back as text. -->
<div class="flex flex-col" data-slot="address-fields" data-testid={`${testId}-address-fields`}>
	<TextField
		label={labels.country}
		value={labels.countryValue}
		size="lg"
		readonly
		aria-readonly="true"
		tabindex={-1}
		class={member}
		inputClass="rounded-b-none text-muted-foreground"
	/>
	<TextField
		label={labels.street}
		value={values.streetLine}
		size="lg"
		autocomplete="address-line1"
		maxlength={ADDRESS_STREET_LINE_MAX_LENGTH}
		class={member}
		inputClass={`-mt-px ${joined}`}
		onChangeText={(streetLine) => onChange({ streetLine })}
		data-testid={`${testId}-street`}
	/>
	<TextField
		label={labels.postalCode}
		bind:value={
			() => values.postalCode,
			(typed: string) => onChange({ postalCode: keepPostalCodeInput(typed) })
		}
		size="lg"
		inputmode="numeric"
		autocomplete="postal-code"
		maxlength={ADDRESS_POSTAL_CODE_MAX_LENGTH}
		invalid={postalCodeWrong}
		class={postalCodeWrong ? `${member} z-10` : member}
		inputClass={`-mt-px ${joined}`}
		oninput={showKeptPostalCode}
		data-testid={`${testId}-postal-code`}
	/>
	<TextField
		label={labels.city}
		value={values.city}
		size="lg"
		autocomplete="address-level2"
		maxlength={ADDRESS_CITY_MAX_LENGTH}
		class="focus-within:z-20"
		inputClass="-mt-px rounded-t-none"
		onChangeText={(city) => onChange({ city })}
		data-testid={`${testId}-city`}
	/>
	{#if postalCodeWrong}
		<p
			role="alert"
			class="mt-2.5 text-label-lg font-medium text-danger-text"
			data-testid={`${testId}-postal-code-error`}
		>
			{labels.postalCodeError}
		</p>
	{/if}
</div>
