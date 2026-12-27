<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { StaffLicenseRow } from '$modules/backoffice/lib/licenses';
	import { PartRow } from '$modules/backoffice/ui/doctor-part';

	let {
		locale,
		row,
		license,
		changeHref = null,
		onChange,
		onRevoke = null
	}: {
		locale: SupportedLocale;
		row: StaffLicenseRow;
		/** «Marketplace», «Πληρωμών»: which one the links are about, for whoever hears them. */
		license: string;
		/** «Αλλαγή λήξης»; `null` for a licence that has none, or for a member who may not. */
		changeHref?: string | null;
		onChange?: (href: string) => void;
		/** «Ανάκληση»; `null` as above. */
		onRevoke?: ((licenseId: string) => void) | null;
	} = $props();

	const options = $derived({ locale });

	function change(event: MouseEvent) {
		if (!changeHref || !isPlainClick(event)) return;
		event.preventDefault();
		onChange?.(changeHref);
	}
</script>

{#snippet actions()}
	{#if changeHref}
		<TextButton
			label={m.backoffice_licenses_change({}, options)}
			aria-label={m.backoffice_licenses_change_label({ license }, options)}
			tone="foreground"
			underline
			textClass="text-body-sm underline-offset-3"
			href={changeHref}
			onclick={change}
			data-testid="backoffice-license-change-open"
		/>
	{/if}
	{#if onRevoke}
		<TextButton
			label={m.backoffice_part_revoke({}, options)}
			aria-label={m.backoffice_licenses_revoke_label({ license, range: row.range }, options)}
			tone="danger"
			underline
			textClass="text-body-sm underline-offset-3"
			onclick={() => onRevoke(row.id)}
			data-testid="backoffice-license-revoke-open"
		/>
	{/if}
{/snippet}

<!-- One licence of screen 147: its days, what is known of it, its state, and what the team may do with it. -->
<PartRow
	id={row.id}
	title={row.range}
	lines={[row.meta, ...row.notes]}
	pill={row.pill}
	actions={changeHref || onRevoke ? actions : undefined}
	testId="backoffice-license"
/>
