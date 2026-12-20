<script lang="ts">
	import TillAttention from '$modules/till/ui/attention';
	import { useDoctorTillAttentionScreen } from '../hooks';

	const screen = useDoctorTillAttentionScreen();
</script>

<!-- 🔴 Wave 6.4 · screen 135 «Θέλουν προσοχή» (D-W64-6A), inside the doctor's frame («Ταμείο» the current tab): the till's
     module, with what only the screen may compose from the doctor's (a module never imports another, D-W61-03) — its
     addresses and the doctor's offices. -->
<TillAttention locale={screen.locale} links={screen.links} places={screen.places} />
