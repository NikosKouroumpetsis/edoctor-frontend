<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { Button } from '$shared/ui/primitives/button';
	import { useDoctorTermsAccept } from '../hooks';
	import type { DoctorTermsAcceptProps } from '../types';

	let { locale, shownVersion, accountHref }: DoctorTermsAcceptProps = $props();

	const options = $derived({ locale });
	const accept = useDoctorTermsAccept({
		locale: () => locale,
		shownVersion: () => shownVersion,
		accountHref: () => accountHref
	});
</script>

<!-- 🔴 Wave 5.3 · screen 94 (D-W53-108.7, `64-switch/sw.js:2409` «με «Αποδέχομαι» στο τέλος»): at the end of the doctors'
     terms, ONLY for a doctor whose version in force is not accepted yet and on that very text — «Αποδέχομαι»; nothing for
     anyone else (a visitor, a patient, an accepted version, the announced text). Every word a text node. -->
{#if accept.shown}
	<section
		data-testid="doctor-terms-accept"
		class="mt-section flex flex-col items-start gap-3 border-t border-line pt-5"
	>
		<Button
			tone="accent"
			radius="full"
			hover={false}
			label={m.doctor_account_terms_accept({}, options)}
			loading={accept.busy}
			onclick={() => void accept.accept()}
			textClass="text-body-lg"
			data-testid="doctor-terms-accept-button"
		/>
		{#if accept.failure}
			<p
				role="alert"
				data-testid="doctor-terms-accept-failure"
				class="text-label-lg font-medium text-danger-text"
			>
				{accept.failure}
			</p>
		{/if}
	</section>
{/if}
