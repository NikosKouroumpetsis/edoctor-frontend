<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { Button } from '$shared/ui/primitives/button';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { TillDocumentKind, TillDocumentsState } from '$modules/till/api/documents';
	import {
		TILL_DOCUMENTS_KINDS,
		TILL_DOCUMENTS_PAYS,
		TILL_DOCUMENTS_STATES,
		tillDocumentsKindLabel,
		tillDocumentsShowText,
		tillDocumentsStateLabel,
		type TillDocumentsPay
	} from '$modules/till/lib/documents';
	import { tillHomeWayLabel } from '$modules/till/lib/home';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import type { TillDocuments } from '../hooks';

	let {
		documents,
		offices,
		locale
	}: {
		documents: TillDocuments;
		offices: readonly TillOfficePlace[];
		locale: SupportedLocale;
	} = $props();

	const options = $derived({ locale });
	// «Όλα τα ιατρεία»: a word no office id (a UUID) can be.
	const ALL = 'all';
	const ids = {
		kind: useId(undefined, 'till-documents-kind'),
		payment: useId(undefined, 'till-documents-payment'),
		state: useId(undefined, 'till-documents-state'),
		office: useId(undefined, 'till-documents-office')
	};
	const kinds = $derived(
		TILL_DOCUMENTS_KINDS.map((kind) => ({
			value: kind,
			label: tillDocumentsKindLabel(kind, locale)
		}))
	);
	// 🔴 D-W64-1H (`docs.js` `PAYS`): four rows, in the till's words — IRIS one row for both of its ways.
	const methods = $derived(
		TILL_DOCUMENTS_PAYS.map((pay) => ({
			value: pay.id,
			label: tillHomeWayLabel(pay.id, locale)
		}))
	);
	const states = $derived(
		TILL_DOCUMENTS_STATES.map((state) => ({
			value: state,
			label: tillDocumentsStateLabel(state, locale)
		}))
	);
	const officeRows = $derived([
		{ value: ALL, label: m.till_documents_office_all({}, options) },
		...offices.map((office) => ({ value: office.id, label: office.title, detail: office.town }))
	]);
</script>

{#snippet footer()}
	<!-- 🔴 D-W64-12 (`docs.js` `.z-fbar`, Airbnb's filters): «Καθαρισμός» underlined at the left, the dark «Εμφάνιση {ν}
	     παραστατικών» (ν the server's count of these choices) beside it. -->
	<div class="flex w-full flex-row items-center justify-between gap-4">
		<TextButton
			label={m.till_documents_clear({}, options)}
			tone="foreground"
			underline
			textClass="text-body-md underline-offset-3"
			onclick={() => documents.clearDraft()}
			data-testid="till-documents-filters-clear"
			class="shrink-0"
		/>
		<Button
			tone="contrast"
			radius="full"
			hover={false}
			label={documents.draftCount === null
				? m.till_documents_filters({}, options)
				: tillDocumentsShowText(documents.draftCount, locale)}
			loading={documents.draftCount === null && documents.counting}
			textClass="text-body-md"
			class="max-w-text flex-1"
			onclick={() => documents.applyFilters()}
			data-testid="till-documents-filters-apply"
		/>
	</div>
{/snippet}

<!-- 🔴 D-W64-12 · U-112 (`docs.js` `sheet` `flt`, `130-docs/shots/m-fsheet-full.png`, `w-1440-fsheet.png`): «Φίλτρα» over the
     page — the shared `ActionDialog` (a sheet from below under 744, the window in the middle from it, as Airbnb's filters
     on the web), its groups in rows with a box each, never tiles: «Είδος», «Πληρωμή», «Κατάσταση» (with «Χωρίς επιλογή
     φαίνονται όλα, εκτός από όσα δεν εκδόθηκαν.») and, with several offices, «Ιατρείο» (one). The choices are a draft: the
     window's «×» forgets them; «Εμφάνιση» applies them. -->
<ActionDialog
	bind:open={() => documents.filtersOpen, (next) => !next && documents.closeFilters()}
	title={m.till_documents_filters({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => documents.closeFilters()}
	{footer}
	testId="till-documents-filters"
>
	<section data-testid="till-documents-filters-kind">
		<h3 id={ids.kind} class="mb-2 text-body-lg font-semibold text-foreground">
			{m.till_documents_kind({}, options)}
		</h3>
		<CheckRows
			labelledby={ids.kind}
			values={documents.draft.kinds}
			options={kinds}
			onToggle={(value) => documents.toggleKind(value as TillDocumentKind)}
		/>
	</section>
	<section data-testid="till-documents-filters-payment" class="mt-5">
		<h3 id={ids.payment} class="mb-2 text-body-lg font-semibold text-foreground">
			{m.till_documents_payment({}, options)}
		</h3>
		<CheckRows
			labelledby={ids.payment}
			values={documents.draft.methods}
			options={methods}
			onToggle={(value) => documents.toggleMethod(value as TillDocumentsPay)}
		/>
	</section>
	<section data-testid="till-documents-filters-state" class="mt-5">
		<h3 id={ids.state} class="text-body-lg font-semibold text-foreground">
			{m.till_documents_state({}, options)}
		</h3>
		<p class="mt-0.5 mb-2 text-label-lg font-normal text-muted-foreground">
			{m.till_documents_state_hint({}, options)}
		</p>
		<CheckRows
			labelledby={ids.state}
			values={documents.draft.states}
			options={states}
			onToggle={(value) => documents.toggleState(value as TillDocumentsState)}
		/>
	</section>
	{#if offices.length > 1}
		<section data-testid="till-documents-filters-office" class="mt-5">
			<h3 id={ids.office} class="mb-2 text-body-lg font-semibold text-foreground">
				{m.till_documents_office({}, options)}
			</h3>
			<RadioRows
				labelledby={ids.office}
				value={documents.draft.office ?? ALL}
				options={officeRows}
				frame="always"
				onChange={(value) => documents.pickOffice(value === ALL ? null : value)}
			/>
		</section>
	{/if}
</ActionDialog>
