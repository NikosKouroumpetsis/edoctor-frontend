<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { InlineLinkText } from '$shared/ui/primitives/inline-link-text';
	import type { DoctorLicenceRow } from '$modules/doctor-dashboard/lib/account';
	import type { DoctorAccountLinks } from '../types';

	let {
		locale,
		rows,
		links
	}: { locale: SupportedLocale; rows: DoctorLicenceRow[]; links: DoctorAccountLinks } = $props();

	const options = $derived({ locale });
	const titleId = useId(undefined, 'doctor-account-licences-title');
</script>

<!-- 🔴 Wave 5.3 · screen 94 «Οι άδειές σας» (U-240.2, D-W53-108.3; `64-switch/sw.js:888-891` `acLicPage`, `sw.css:973-980`,
     `94-account/shots/m-lic.png`, `w-lic-1440.png`): below 950 a page of its own with «‹» to «Λογαριασμός γιατρού», over the
     tabs below 744; from 950 the right column, no «‹» (U-217). The title and its line; each licence a row with a line under
     it — its kind (15 / 600), «{έναρξη} – {λήξη}» (13, muted) and its pill; never a cost, a reason or who checked it. The
     end: «Για ανανέωση, γράψτε μας. Η ομάδα του eDoctor ενεργοποιεί κάθε άδεια μετά από έλεγχο.» with the Help Centre's
     contact. Every word a text node. -->
<section
	aria-labelledby={titleId}
	data-testid="doctor-account-licences"
	class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
>
	<div class="mx-auto w-full max-w-form split:max-w-none">
		<IconButton
			icon="chevron-back"
			appearance="tint"
			surface="soft"
			size="sm"
			iconSize="md"
			aria-label={m.doctor_my_profile_back({}, options)}
			href={links.hub}
			data-testid="doctor-account-licences-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{m.doctor_account_licences({}, options)}
		</h2>
		<p data-testid="doctor-account-licences-lead" class="text-body-md text-muted-foreground">
			{m.doctor_account_licences_lead({}, options)}
		</p>
		<ul class="mt-2">
			{#each rows as row (row.key)}
				<li
					data-testid="doctor-account-licence-row"
					class="flex min-h-control-xl flex-row items-center justify-between gap-3 border-b border-line py-2.5"
				>
					<span class="grid min-w-0 gap-0.5">
						<span class="text-body-md font-semibold text-foreground">{row.kind}</span>
						<span data-slot="licence-range" class="text-label-lg text-muted-foreground"
							>{row.range}</span
						>
					</span>
					<StatusPill pill={row.pill} class="shrink-0 self-auto" />
				</li>
			{/each}
		</ul>
		<InlineLinkText
			text={m.doctor_account_licences_foot({}, options)}
			linkLabel={m.doctor_sms_write_us({}, options)}
			tail={m.doctor_account_licences_foot_tail({}, options)}
			href={links.help}
			linkTestId="doctor-account-licences-help"
			data-testid="doctor-account-licences-foot"
			class="mt-4 border-t border-line pt-4"
		/>
	</div>
</section>
