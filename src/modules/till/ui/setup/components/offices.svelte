<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Tick } from '$shared/ui/icons/tick';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { SelectableCard } from '$shared/ui/molecules/selectable-cards';
	import { TextField } from '$shared/ui/molecules/text-field';
	import {
		checkboxBoxSizes,
		checkboxBoxStates,
		checkboxTones
	} from '$shared/ui/primitives/checkbox';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { TILL_BRANCH_NUMBER_LENGTH, TILL_TAX_OFFICE_MAX_LENGTH } from '$modules/till/config';
	import { tillBranchNumberTyped, type TillOfficePlace } from '$modules/till/lib/offices';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import { useTillSetupOffices, type TillSetup } from '../hooks';
	import { scrollToFirstProblem } from '../lib';
	import Frame from './frame.svelte';

	let {
		setup,
		locale,
		brand,
		tillOnly,
		places,
		placesFailed,
		onRetryPlaces
	}: {
		setup: TillSetup;
		locale: SupportedLocale;
		brand?: Snippet;
		/** The till's licence alone: the address and a new office are his in «Έδρα και ιατρεία» (U-248.3). */
		tillOnly: boolean;
		places: readonly TillOfficePlace[] | null;
		placesFailed: boolean;
		onRetryPlaces: () => void;
	} = $props();

	const options = $derived({ locale });
	const step = useTillSetupOffices({
		setup: () => setup,
		locale: () => locale,
		places: () => places
	});
	const offices = $derived(step.offices);
	const one = $derived(offices !== null && offices.length === 1);
	const chosenIds = $derived(
		(offices ?? [])
			.filter((office) => step.state.values[office.id]?.chosen)
			.map((office) => office.id)
	);
	const tone = checkboxTones.foreground;
	const helpClass = 'text-label-lg font-normal text-muted-foreground';
	let body = $state<HTMLElement | null>(null);

	/** The office's second line: its town, «· έδρα» on the seat among more than one chosen (`setup.js` `card`). */
	function townLine(officeId: string, town: string): string {
		return step.state.seat === officeId && (one || chosenIds.length > 1)
			? m.till_setup_offices_seat_line({ address: town }, options)
			: town;
	}

	/** The field keeps only what it holds (a letter typed or pasted leaves nothing behind). */
	function keepDigits(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillBranchNumberTyped(event.currentTarget.value);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}

	/** «Επόμενο» and «Αποθήκευση και έξοδος»: the tills written as 100 writes them; `true` once they are. */
	async function commit(): Promise<boolean> {
		const stored = await step.save();
		if (!stored) await scrollToFirstProblem(body);
		return stored;
	}

	async function next() {
		if (await commit()) setup.goNext('offices');
	}
</script>

<!-- `setup.css` `.k-box`, the sign-up's `.d-box`: the card's own box at its end — ticked (the dark box) or empty. -->
{#snippet boxOn()}
	<span
		aria-hidden="true"
		data-state="checked"
		class={cn(checkboxBoxStates, tone.box, checkboxBoxSizes.md, tone.corner, 'shrink-0')}
	>
		<Tick strokeWidth={3.4} class={cn('icon-check-mark', tone.mark)} />
	</span>
{/snippet}
{#snippet boxOff()}
	<span
		aria-hidden="true"
		data-state="unchecked"
		class={cn(checkboxBoxStates, tone.box, checkboxBoxSizes.md, tone.corner, 'shrink-0')}
	></span>
{/snippet}

<!-- 🔴 D-W61-A8 (`setup.js` `more`): what opens under a chosen office — «Δ.Ο.Υ.», and for an office that is not the seat
     «Αριθμός εγκατάστασης» with «Όπως είναι στο myAADE…» and «Ορισμός ως έδρα» (underlined). -->
{#snippet fields(officeId: string)}
	{@const values = step.state.values[officeId]}
	{@const problems = step.problemsOf(officeId)}
	<div class="flex flex-col gap-3" data-testid={`till-setup-office-fields-${officeId}`}>
		<TextField
			label={m.till_offices_tax_office({}, options)}
			size="lg"
			autocomplete="off"
			maxlength={TILL_TAX_OFFICE_MAX_LENGTH}
			readonly={step.saving}
			error={problems.taxOffice ? m.till_offices_tax_office_missing({}, options) : undefined}
			bind:value={
				() => values?.taxOffice ?? '', (next: string) => step.typeTaxOffice(officeId, next)
			}
			data-testid={`till-setup-office-tax-office-${officeId}`}
		/>
		{#if !one && step.state.seat !== officeId && chosenIds.length > 1}
			<TextField
				label={m.till_offices_number({}, options)}
				size="lg"
				inputmode="numeric"
				autocomplete="off"
				maxlength={TILL_BRANCH_NUMBER_LENGTH}
				readonly={step.saving}
				helperText={m.till_offices_number_help({}, options)}
				error={problems.number === 'taken'
					? m.till_offices_number_taken({}, options)
					: problems.number === 'missing'
						? m.till_offices_number_missing({}, options)
						: undefined}
				bind:value={() => values?.number ?? '', (next: string) => step.typeNumber(officeId, next)}
				oninput={keepDigits}
				data-testid={`till-setup-office-number-${officeId}`}
			/>
			<div class="-mt-1">
				<TextButton
					label={m.till_offices_make_seat({}, options)}
					tone="foreground"
					underline
					disabled={step.saving}
					onclick={() => step.makeSeat(officeId)}
					data-testid={`till-setup-office-seat-${officeId}`}
				/>
			</div>
		{/if}
	</div>
{/snippet}

<!-- 🔴 Wave 6.1 · screen 97, step 2 (D-W61-A8; `setup.js` `offices`, `97-setup/shots/m-offices.png`, `m-offices-multi.png`,
     `m-offices-only.png`, `w-offices-1440.png`): ONE office — «Η έδρα σας», its address (never typed, U-250.2) with «· έδρα»
     and only «Δ.Ο.Υ.»; MORE — «Σε ποια ιατρεία κόβετε αποδείξεις;», each office a card one under the other (U-112) with its
     own box, a chosen one opening its fields under it; the line of where the address changes, by the account (U-248). -->
<Frame
	{setup}
	{locale}
	{brand}
	step="offices"
	title={one || offices === null
		? m.till_setup_offices_one_title({}, options)
		: m.till_setup_offices_many_title({}, options)}
	subtitle={one || offices === null
		? m.till_setup_offices_one_lead({}, options)
		: m.till_setup_offices_many_lead({}, options)}
	next={{ disabled: !step.complete, loading: step.saving, onClick: () => void next() }}
	commit={step.complete ? commit : undefined}
	testId="till-setup-offices"
>
	<div bind:this={body}>
		{#if offices === null && placesFailed}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={onRetryPlaces}
				testId="till-setup-offices-error"
			/>
		{:else if offices === null}
			<div aria-busy="true" class="grid gap-3" data-testid="till-setup-offices-wait">
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
			</div>
		{:else if one}
			{@const office = offices[0]}
			<div data-testid="till-setup-offices-one" class="rounded-md bg-muted px-5 py-4">
				<p class="text-title-xs font-semibold text-foreground">{office.title}</p>
				<p class="text-body-sm text-muted-foreground">{townLine(office.id, office.town)}</p>
			</div>
			<div class="mt-3.5">{@render fields(office.id)}</div>
		{:else}
			<div
				role="group"
				aria-label={m.till_setup_offices_many_title({}, options)}
				data-testid="till-setup-offices-cards"
				class="flex flex-col gap-3"
			>
				{#each offices as office (office.id)}
					{@const chosen = chosenIds.includes(office.id)}
					<SelectableCard
						role="checkbox"
						title={office.title}
						description={townLine(office.id, office.town)}
						icon={chosen ? boxOn : boxOff}
						hover={false}
						selected={chosen}
						disabled={step.saving}
						onclick={() => step.toggle(office.id)}
						testId={`till-setup-office-${office.id}`}
						class="min-h-touch w-full"
					/>
					{#if chosen}
						<div class="pb-2">{@render fields(office.id)}</div>
					{/if}
				{/each}
			</div>
		{/if}
		{#if step.failure}
			<p
				role="alert"
				data-setup-problem
				data-testid="till-setup-offices-failure"
				class="mt-3 text-label-lg font-medium text-danger-text"
			>
				{step.failure}
			</p>
		{/if}
		<p data-testid="till-setup-offices-foot" class={['mt-3.5', helpClass]}>
			{tillOnly
				? m.till_setup_offices_foot_till(
						{ section: tillSettingsSectionLabel('offices', locale) },
						options
					)
				: m.till_setup_offices_foot({}, options)}
		</p>
	</div>
</Frame>
