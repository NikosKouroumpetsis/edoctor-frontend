<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { Button } from '$shared/ui/primitives/button';
	import type { TillOffices } from '../hooks';

	let {
		locale,
		offices,
		readOnly,
		class: className
	}: {
		locale: SupportedLocale;
		offices: TillOffices;
		readOnly: boolean;
		class?: string;
	} = $props();

	const options = $derived({ locale });
	const title = $derived(m.till_offices_waiting_title({}, options));
</script>

<!-- 🔴 D-W61-3D (`till.js` `ofcList` `k-onote`, `100-offices/shots/m-list-wait.png`, `w-1440-wait.png`): the seat whose office
     was deleted — the warm note on top, «Η έδρα σας δεν έχει ιατρείο», what it means, the offices that can take it one under
     the other (U-112: the street, the postal code and the town under it) on the page's white, and «Ορισμός έδρας». With an
     ended licence the choice is shown and takes no press, no button (D-W61-3F). Every word a text node (U-65.6). -->
{#snippet choose()}
	{#if offices.candidates.length > 0}
		<div class="rounded-md bg-card">
			<RadioRows
				label={title}
				value={offices.picked}
				options={offices.candidates.map((office) => ({
					value: office.id,
					label: office.title,
					detail: office.town
				}))}
				frame="always"
				disabled={readOnly}
				onChange={(next) => offices.choose(next)}
				testId="till-offices-wait-pick"
			/>
		</div>
	{/if}
	{#if !readOnly}
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={m.till_offices_place_seat({}, options)}
			loading={offices.placing}
			disabled={offices.picked === null}
			textClass="text-body-lg"
			class="mt-3"
			onclick={() => void offices.placeSeat()}
			data-testid="till-offices-wait-place"
		/>
	{/if}
	{#if offices.failure}
		<p
			role="alert"
			data-testid="till-offices-wait-failure"
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{offices.failure}
		</p>
	{/if}
{/snippet}

<NoticeCard
	tone="warm"
	{title}
	lines={[m.till_offices_waiting_body({}, options)]}
	action={choose}
	testId="till-offices-waiting"
	class={className}
/>
