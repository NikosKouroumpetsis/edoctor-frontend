<script lang="ts">
	import { Skeleton } from '$shared/ui/primitives/skeleton';

	let { label }: { label: string } = $props();
</script>

<!-- What stands under the bar until the doctor's pages may open. -->
<div
	role="status"
	aria-busy="true"
	aria-label={label}
	data-testid="doctor-work-loading"
	class="mx-auto grid w-full max-w-content gap-4 px-gutter-sm pt-3 tablet:pt-section"
>
	<Skeleton class="h-control-md w-1/3 rounded-md" />
	<Skeleton class="h-placeholder-lg w-full rounded-md" />
</div>
