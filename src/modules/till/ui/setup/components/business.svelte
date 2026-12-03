<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { tillQueryKeys } from '$modules/till/api/keys';
	import { isTillBusinessComplete, type TillBusinessPrefill } from '$modules/till/lib/business';
	import { TillBusinessFields, useTillBusiness } from '$modules/till/ui/business';
	import type { TillSetup } from '../hooks';
	import { scrollToFirstProblem } from '../lib';
	import Frame from './frame.svelte';

	let {
		setup,
		locale,
		brand,
		prefill,
		specialty
	}: {
		setup: TillSetup;
		locale: SupportedLocale;
		brand?: Snippet;
		prefill: TillBusinessPrefill | null;
		specialty: string | null;
	} = $props();

	const options = $derived({ locale });
	// 🔴 D-W61-A7: the form of screen 99, its rules and its writes — quiet: the wizard moves on instead of a toast.
	const business = useTillBusiness({
		locale: () => locale,
		prefill: () => prefill,
		readOnly: () => false,
		quiet: true
	});
	const complete = $derived(business.state === 'ready' && isTillBusinessComplete(business.values));
	let body = $state<HTMLElement | null>(null);

	/** «Επόμενο» and «Αποθήκευση και έξοδος»: the issuer stored as «Αποθήκευση» stores it; `true` when it is. */
	async function commit(): Promise<boolean> {
		const stored = await business.save();
		if (!stored) {
			await scrollToFirstProblem(body);
			return false;
		}
		// The scheme may have changed: the starter items are born by it, the VAT of a new item reads it.
		await setup.refresh([
			tillQueryKeys.issuer(),
			tillQueryKeys.itemsCatalogue(),
			tillQueryKeys.itemsDefaults()
		]);
		return true;
	}

	async function next() {
		if (await commit()) setup.goNext('business');
	}
</script>

<!-- 🔴 Wave 6.1 · screen 97, step 1 «Τα στοιχεία της επιχείρησής σας» (D-W61-A7; `setup.js` `issuer`, `97-setup/shots/
     m-issuer.png`, `m-issuer-empty.png`, `m-issuer-bad.png`, `w-issuer-1440.png`): the form of 99 — ΑΦΜ with its check digit,
     «Επωνυμία», «Δραστηριότητα», «Τηλέφωνο στην απόδειξη», «Ειδικό καθεστώς ΦΠΑ» — prefilled as the 99 (U-250.2); «Επόμενο»
     locked until the tax number is right and the two names are there. 🔴 U-65.6: every value is text, never HTML. -->
<Frame
	{setup}
	{locale}
	{brand}
	step="business"
	title={m.till_setup_business_title({}, options)}
	subtitle={m.till_setup_business_lead({}, options)}
	next={{ disabled: !complete, loading: business.saving, onClick: () => void next() }}
	commit={complete ? commit : undefined}
	testId="till-setup-business"
>
	<div bind:this={body}>
		{#if business.state === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => business.retry()}
				testId="till-setup-business-error"
				actionTestId="till-setup-business-retry"
			/>
		{:else if business.state === 'loading'}
			<div aria-busy="true" class="grid gap-3" data-testid="till-setup-business-wait">
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
			</div>
		{:else}
			<TillBusinessFields
				{business}
				{locale}
				{prefill}
				{specialty}
				readOnly={false}
				lookup={false}
				services={false}
			/>
		{/if}
	</div>
</Frame>
