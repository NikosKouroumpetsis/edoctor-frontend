<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { getToastsOptional } from '$shared/ui/molecules/toast';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { StaffDoctorContactRow } from '$modules/backoffice/lib/doctors';
	import DetailRow from '$modules/backoffice/ui/detail-row';

	let { rows, locale }: { rows: StaffDoctorContactRow[]; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
	const toasts = getToastsOptional();

	async function copy(row: StaffDoctorContactRow) {
		if (!row.copy) return;
		try {
			await navigator.clipboard.writeText(row.copy);
			toasts?.show({ message: m.backoffice_doctor_copied({ what: row.label }, options) });
		} catch {
			toasts?.show({ message: m.backoffice_doctor_copy_failed({}, options), tone: 'danger' });
		}
	}
</script>

<!-- «Επικοινωνία»: the mobile and the email that open the device's own programs, the tax number, each with «Αντιγραφή»;
     what was never given says so. Every word a text node (U-65.6). -->
<DetailRow title={m.backoffice_doctor_contact_title({}, options)} testId="doctor-contact">
	<dl class="mt-2 grid">
		{#each rows as row (row.id)}
			<div
				data-testid={`doctor-contact-${row.id}`}
				class="flex min-h-touch flex-row items-center justify-between gap-4 border-t border-line py-2 first:border-t-0"
			>
				<div class="min-w-0 flex-1">
					<dt class="text-label-lg font-normal text-muted-foreground">{row.label}</dt>
					<dd class="text-body-md wrap-anywhere text-foreground">
						{#if row.value && row.href}
							<!-- A `tel:` or a `mailto:` of a value the map checked, never an address of the site. -->
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={row.href}
								class="-my-3 inline-flex min-h-touch min-w-touch items-center rounded-xs underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 can-hover:hover:underline"
								>{row.value}</a
							>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{:else if row.value}
							{row.value}
						{:else}
							<span class="text-muted-foreground"
								>{m.backoffice_doctor_contact_none({}, options)}</span
							>
						{/if}
					</dd>
				</div>
				{#if row.copy}
					<TextButton
						label={m.backoffice_doctor_copy({}, options)}
						aria-label={m.backoffice_doctor_copy_label({ what: row.label }, options)}
						tone="foreground"
						underline
						textClass="text-body-sm underline-offset-3"
						onclick={() => void copy(row)}
						data-testid={`doctor-contact-${row.id}-copy`}
						class="shrink-0"
					/>
				{/if}
			</div>
		{/each}
	</dl>
</DetailRow>
