<script lang="ts" module>
	/** Every word of the search, already localized by the caller (U-03.5). */
	export type AddressSearchLabels = {
		/** The field's own name for assistive tech, and its placeholder. */
		field: string;
		placeholder: string;
		/** The row below two letters: the device's position («Χρήση τρέχουσας τοποθεσίας»). */
		here: string;
		/** Over the suggestions («Προτεινόμενα»). */
		suggestions: string;
		/** The row that types the address by hand («Μη αυτόματη εισαγωγή διεύθυνσης»). */
		manual: string;
		/** The credit under the suggestions, as seen («Google Maps») and as heard («Προτάσεις από Google Maps»). */
		attribution: string;
		attributionLabel: string;
		/** No place found, and the search out of service. */
		none: string;
		failed: string;
	};
</script>

<script lang="ts">
	import MapPinIcon from '~icons/lucide/map-pin';
	import NavigationIcon from '~icons/lucide/navigation';
	import PencilIcon from '~icons/lucide/pencil';
	import {
		ADDRESS_QUERY_MAX_LENGTH,
		type AddressSearchView,
		type AddressSuggestion
	} from '$shared/lib/address-search';
	import { AddressRow } from '$shared/ui/molecules/address-row';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { Spinner } from '$shared/ui/primitives/spinner';

	let {
		query = $bindable(''),
		view,
		picking,
		locating,
		notice = null,
		labels,
		onHere,
		onPick,
		onManual,
		testId
	}: {
		/** The typed words (the search's own memory keeps them, cut at 120). */
		query: string;
		/** What shows under the field (the search's `view`). */
		view: AddressSearchView;
		/** A suggestion's details are on their way. */
		picking: boolean;
		/** The device is asked for its position: the row's tile spins. */
		locating: boolean;
		/** A line said after the list (a place outside the country, a position refused), already localized. */
		notice?: string | null;
		labels: AddressSearchLabels;
		onHere: () => void;
		onPick: (suggestion: AddressSuggestion) => void;
		onManual: () => void;
		/**
		 * The prefix of the test ids: `<id>-field`, `<id>-here`, `<id>-suggestions`, `<id>-<placeId>`, `<id>-manual`,
		 * `<id>-empty`, `<id>-attribution`, `<id>-notice`.
		 */
		testId: string;
	} = $props();
</script>

{#snippet locateIcon()}<NavigationIcon class="icon-lg" />{/snippet}
{#snippet pinIcon()}<MapPinIcon class="icon-lg" />{/snippet}
{#snippet pencilIcon()}<PencilIcon class="icon-lg" />{/snippet}

<!-- Record §6.7.2 (U-109.2), 🔴 D-W53-03 (one search for every address, moved from the sign-up): the field (at most 120);
     below two letters the device's position (its point only, D-W3-12); from two letters, 300 ms after the last key, the
     suggestions with up to five places — their words are data, shown as text —, the manual row and the credit under
     them (no map here, record §6.6); none or a failure says so and keeps the manual row. No colour under the pointer
     (U-100). -->
<div data-slot="address-search">
	<div role="search" class="mb-2">
		<SearchField
			bind:value={query}
			shape="pill"
			placeholder={labels.placeholder}
			aria-label={labels.field}
			maxlength={ADDRESS_QUERY_MAX_LENGTH}
			autocomplete="off"
			spellcheck={false}
			inputClass="min-h-control-lg"
			onClear={() => (query = '')}
			testId={`${testId}-field`}
		/>
	</div>

	<div class="flex flex-col" aria-busy={view.kind === 'waiting' || picking}>
		{#if view.kind === 'idle'}
			<AddressRow
				title={labels.here}
				icon={locateIcon}
				busy={locating}
				onclick={onHere}
				testId={`${testId}-here`}
			/>
		{:else if view.kind === 'waiting'}
			<div class="flex justify-center py-6"><Spinner tone="muted" /></div>
		{:else}
			{#if view.kind === 'suggestions'}
				<p class="mt-4 mb-1 text-body-sm font-semibold text-muted-foreground">
					{labels.suggestions}
				</p>
				<ul class="flex flex-col" data-testid={`${testId}-suggestions`}>
					{#each view.suggestions as suggestion (suggestion.placeId)}
						<li>
							<AddressRow
								title={suggestion.mainText}
								line={suggestion.secondaryText}
								icon={pinIcon}
								busy={false}
								onclick={() => onPick(suggestion)}
								testId={`${testId}-${suggestion.placeId}`}
							/>
						</li>
					{/each}
				</ul>
			{:else}
				<p
					class="py-4 text-body-sm text-muted-foreground"
					role="status"
					data-testid={`${testId}-empty`}
				>
					{view.kind === 'none' ? labels.none : labels.failed}
				</p>
			{/if}
			<AddressRow
				title={labels.manual}
				icon={pencilIcon}
				busy={false}
				onclick={onManual}
				testId={`${testId}-manual`}
			/>
			{#if view.kind === 'suggestions'}
				<!-- Review w3-w4 R1 NIT-3: a paragraph takes no name (ARIA 1.2); a reader hears the whole line instead. -->
				<p
					class="mt-2 text-right text-label-md text-muted-foreground"
					data-testid={`${testId}-attribution`}
				>
					<span class="sr-only">{labels.attributionLabel}</span>
					<span aria-hidden="true">{labels.attribution}</span>
				</p>
			{/if}
		{/if}
		{#if notice}
			<p
				role="alert"
				class="mt-2 text-label-lg font-medium text-danger-text"
				data-testid={`${testId}-notice`}
			>
				{notice}
			</p>
		{/if}
	</div>
</div>
