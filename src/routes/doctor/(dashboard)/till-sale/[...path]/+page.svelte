<script lang="ts">
	import DoctorTillSaleScreen from '$screens/doctor/till-sale/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DoctorTillSaleScreen {data} />
