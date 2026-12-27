<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { staffHistoryChangeRows } from '$modules/backoffice/lib/history';
	import type { ActionChangesProps } from '../types';

	let { entry, locale, testId }: ActionChangesProps = $props();

	const options = $derived({ locale });
	const rows = $derived(staffHistoryChangeRows(entry, locale));
	const headClass = 'py-2 pr-3 text-start align-bottom text-label-lg font-semibold';
	const cellClass = 'py-3 pr-3 text-start align-top wrap-anywhere';
</script>

<!-- «Τι άλλαξε» (`prototype/7.1/src/bo.css` `.diff`, `shots/d-history.png`): a real table, each line its own header, the
     value before and, bold, the value after. Every word a text node (U-65.6). -->
<div data-slot="action-changes" data-testid={testId}>
	{#if rows.length > 0}
		<table class="w-full table-fixed border-collapse text-body-sm text-foreground">
			<thead>
				<tr class="text-muted-foreground">
					<th scope="col" class={headClass}>
						<span class="sr-only">{m.backoffice_history_field({}, options)}</span>
					</th>
					<th scope="col" class={headClass}>{m.backoffice_history_before({}, options)}</th>
					<th scope="col" class={headClass}>{m.backoffice_history_after({}, options)}</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as row (row.field)}
					<tr data-field={row.field} class="border-t border-line">
						<th scope="row" class="{cellClass} font-normal">{row.label}</th>
						<td class={cellClass}>{row.before}</td>
						<td class="{cellClass} font-semibold">{row.after}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
	{#if entry.unnamedChanges}
		<p class="mt-2 text-body-sm text-muted-foreground">
			{m.backoffice_history_changes_unnamed({}, options)}
		</p>
	{/if}
</div>
