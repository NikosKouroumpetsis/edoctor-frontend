<script lang="ts">
	import ChoiceView from '../components/choice-view.svelte';
	import HubView from '../components/hub-view.svelte';
	import type { DoctorCalendarSyncProps } from '../types';

	let { locale, choice, links, outcome = null, onHub, leave }: DoctorCalendarSyncProps = $props();
</script>

<!-- 🔴 Wave 5.3 · screen 92 «Σύνδεση ημερολογίου» (U-238, U-241, D-W53-100): the hub, or the page of the choice the
     address names (`<provider>/read|write`), each with its own read — the hub the doctor's connections, a page the
     calendars its provider offers. -->
{#if choice === null}
	<HubView {locale} {links} {outcome} {leave} />
{:else}
	<ChoiceView {locale} {choice} hubHref={links.hub} {onHub} />
{/if}
