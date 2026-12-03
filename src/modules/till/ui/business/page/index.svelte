<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import TillBusinessFields from '../components/fields.svelte';
	import { useTillBusiness } from '../hooks';
	import type { TillBusinessProps } from '../types';

	let {
		locale,
		settingsHref,
		registryHref,
		prefill,
		specialty,
		readOnly,
		note,
		onWrite
	}: TillBusinessProps = $props();

	const options = $derived({ locale });
	const business = useTillBusiness({
		locale: () => locale,
		// D-W61-2O: an ended licence reads what is stored; with nothing stored the profile is not shown as if saved.
		prefill: () => (readOnly ? null : prefill),
		readOnly: () => readOnly,
		onWrite: () => onWrite?.()
	});
	const title = $derived(tillSettingsSectionLabel('business', locale));
	const frame = $derived({
		backHref: settingsHref,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-business-back'
	});
</script>

<!-- 🔴 Wave 6.1 · screen 99 «Στοιχεία επιχείρησης» (U-250, U-253, U-254; D-W61-2J, D-W61-22; `review/wave6/till.js` `bizBody`,
     `99-business/shots/m-new.png`, `m-svc.png`, `m-afm.png`, `m-zero.png`, `m-expired.png`, `w-1440-svc.png`): the 5.3 form —
     a PAGE with «Άκυρο · Αποθήκευση» (below 950 over the tabs with «‹» to «Ρυθμίσεις ταμείου», from 950 in the middle of
     the right column, no «‹», U-217), both muted while nothing changed. ΑΦΜ (nine digits, its check digit as it is typed),
     the note of a changed one in the page (never a window), «Επωνυμία», «Δραστηριότητα», «Τηλέφωνο στην απόδειξη»; the
     first time «…τα πήραμε από το προφίλ σας…». «ΦΠΑ στις υπηρεσίες σας» and «Ειδικό καθεστώς ΦΠΑ» as rows with their
     line (U-112), the box for the services there are, the note of «Απαλλαγή από ΦΠΑ σε όλα». 🔴 D-W61-4K (screen 101, the
     end of D-W61-20; `till.js` `k-blook`, `99-business/shots/m-look.png`, `m-nocodes.png`, `m-nf.png`): under the tax number
     «Συμπλήρωση από το μητρώο της ΑΑΔΕ» (registry codes stored) or «Με τους κωδικούς μητρώου…» with «Προσθήκη κωδικών»,
     «Συμπληρώθηκαν…», the refusals. 🔴 D-W61-2K: an ended licence shows everything, changes nothing, no bar. 🔴 U-65.6: every value is
     text, never HTML. -->
{#if business.state === 'failed'}
	<!-- A read without an answer: «Δοκιμάστε ξανά» is the way on; «‹» below 950, the list beside it from 950. -->
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-business-closed"
	>
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => business.retry()}
			testId="till-business-error"
			actionTestId="till-business-retry"
		/>
	</StepScreen>
{:else if business.state === 'loading'}
	<StepScreen
		{...frame}
		{title}
		cancelLabel={null}
		saveLabel={null}
		onCancel={() => {}}
		bar={false}
		testId="till-business-wait"
	>
		<div aria-busy="true" aria-label={title} class="grid gap-3">
			<Skeleton class="h-row-lg w-full rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
		</div>
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		{title}
		subtitle={m.till_business_lead({}, options)}
		cancelLabel={m.doctor_photos_cancel({}, options)}
		saveLabel={m.doctor_photos_save({}, options)}
		saveDisabled={!business.changed}
		cancelDisabled={!business.changed}
		saveLoading={business.saving}
		bar={!readOnly}
		onCancel={() => business.cancel()}
		onSave={() => void business.save()}
		testId="till-business"
		cancelTestId="till-business-cancel"
		saveTestId="till-business-save"
	>
		{#if readOnly && note}
			<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
			<div class="mb-6 split:hidden">{@render note()}</div>
		{/if}
		<!-- 🔴 D-W61-A7: the fields are one source with the first set-up's first step (screen 97). -->
		<TillBusinessFields {business} {locale} {prefill} {specialty} {readOnly} {registryHref} />
	</StepScreen>
{/if}
