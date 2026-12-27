<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import type { DoctorPartProps } from '../types';

	let { locale, state, title, deniedLine, onRetry, testId }: DoctorPartProps = $props();

	const options = $derived({ locale });
	const WAIT_ROWS = [0, 1, 2];
</script>

{#snippet lockGlyph()}
	<StateGlyph name="lock-closed-outline" />
{/snippet}
{#snippet personGlyph()}
	<StateGlyph name="person-outline" />
{/snippet}
{#snippet cloudGlyph()}
	<StateGlyph name="cloud-offline-outline" />
{/snippet}

<!-- What a page of one doctor (screens 147, 148) draws while it has no facts: its wait, no right, a doctor that is no
     longer there, a read that failed with the one press that can change it. Every word a text node (U-65.6). -->
{#if state === 'loading'}
	<div aria-busy="true" aria-label={title} data-testid={`${testId}-loading`} class="grid gap-3">
		{#each WAIT_ROWS as row (row)}
			<Skeleton class="h-row-lg w-full rounded-md" />
		{/each}
	</div>
{:else if state === 'denied'}
	<EmptyState
		titleAs="h3"
		title={m.backoffice_part_denied_title({}, options)}
		description={deniedLine}
		icon={lockGlyph}
		role="alert"
		testId={`${testId}-denied`}
	/>
{:else if state === 'missing'}
	<EmptyState
		titleAs="h3"
		title={m.backoffice_part_missing_title({}, options)}
		description={m.backoffice_part_missing_body({}, options)}
		icon={personGlyph}
		role="alert"
		testId={`${testId}-missing`}
	/>
{:else}
	<EmptyState
		titleAs="h3"
		title={m.backoffice_part_failed_title({}, options)}
		description={m.backoffice_part_failed_body({}, options)}
		icon={cloudGlyph}
		actionLabel={m.backoffice_part_retry({}, options)}
		onActionPress={onRetry}
		role="alert"
		testId={`${testId}-failed`}
		actionTestId={`${testId}-retry`}
	/>
{/if}
