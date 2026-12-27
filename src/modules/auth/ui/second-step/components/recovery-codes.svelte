<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { CheckboxRow } from '$shared/ui/molecules/checkbox-row';
	import { Button } from '$shared/ui/primitives/button';
	import { flowButtonClass, flowButtonText } from '$modules/auth/config/flow-classes';
	import type { SecondStepRecoveryCodesProps } from '../types';

	let { codes, onDone, doneLabel, busy = false, locale }: SecondStepRecoveryCodesProps = $props();

	const options = $derived({ locale });
	let kept = $state(false);
	let copied = $state<'yes' | 'no' | null>(null);

	async function copy() {
		copied = null;
		try {
			await navigator.clipboard.writeText(codes.join('\n'));
			copied = 'yes';
		} catch {
			copied = 'no';
		}
	}
</script>

<!-- `d-codes.png`: the codes two by two, «Αντιγραφή», the tick that opens «Τέλος». They are shown once. -->
<div class="flex flex-col gap-3" data-testid="second-step-recovery-codes">
	<ul
		aria-label={m.auth_second_step_codes_list_label({}, options)}
		class="grid grid-cols-2 gap-2"
		translate="no"
	>
		{#each codes as code (code)}
			<li
				class="grid min-h-touch place-items-center rounded-md bg-chip px-2 text-body-lg font-semibold whitespace-nowrap text-foreground tabular-nums select-all"
			>
				{code}
			</li>
		{/each}
	</ul>
	<Button
		tone="outline"
		radius="full"
		label={m.auth_second_step_codes_copy({}, options)}
		data-testid="second-step-codes-copy"
		class={flowButtonClass}
		textClass={flowButtonText}
		onclick={() => void copy()}
	/>
	<p
		role="status"
		data-testid="second-step-codes-copied"
		class={['text-center text-body-sm', copied === 'no' ? 'text-danger-text' : 'text-success-text']}
	>
		{#if copied === 'yes'}
			{m.auth_second_step_codes_copied({}, options)}
		{:else if copied === 'no'}
			{m.auth_second_step_codes_copy_failed({}, options)}
		{/if}
	</p>
	<CheckboxRow
		bind:checked={kept}
		tone="foreground"
		label={m.auth_second_step_codes_kept({}, options)}
		testId="second-step-codes-kept"
	/>
	<Button
		tone="contrast"
		label={doneLabel ?? m.auth_second_step_codes_done({}, options)}
		size="lg"
		bordered={false}
		disabled={!kept}
		loading={busy}
		data-testid="second-step-codes-done"
		class={flowButtonClass}
		textClass={flowButtonText}
		onclick={onDone}
	/>
</div>
