<script lang="ts">
	import { BulletList } from '$shared/ui/molecules/bullet-list';
	import type { StaffDoctorMissingGroup } from '$modules/backoffice/lib/doctors';

	let { title, groups }: { title: string; groups: StaffDoctorMissingGroup[] } = $props();
</script>

<!-- «Τι λείπει»: a sentence for each thing that blocks, under what it holds back. Every word a text node (U-65.6). -->
<div data-testid="doctor-missing" class="mt-4 rounded-md border border-line px-4 py-3.5">
	<h4 class="text-body-sm font-semibold text-foreground">{title}</h4>
	{#each groups as group (group.id)}
		<div data-group={group.id} class="mt-3">
			<p class="text-label-lg font-medium text-foreground">{group.title}</p>
			<BulletList items={group.lines} />
		</div>
	{/each}
</div>
