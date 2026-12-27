<script lang="ts">
	import {
		SecondStepCode,
		SecondStepPhone,
		SecondStepRecoveryCodes
	} from '$modules/auth/ui/second-step';
	import Account, {
		type StaffCodePart,
		type StaffPhoneToScan,
		type StaffRecoveryCodesPart
	} from '$modules/backoffice/ui/account';
	import { useBackofficeAccountScreen } from '../hooks';
	import type { BackofficeAccountScreenProps } from '../types';

	let { data }: BackofficeAccountScreenProps = $props();

	const screen = useBackofficeAccountScreen(() => data);
</script>

{#snippet phone(setup: Pick<StaffPhoneToScan, 'secret' | 'otpauthUri'>)}
	<SecondStepPhone {setup} locale={screen.locale} />
{/snippet}
{#snippet code(part: StaffCodePart)}
	<SecondStepCode
		bind:value={() => part.value, (next) => part.type(next)}
		prompt={part.prompt}
		error={part.error}
		disabled={part.disabled}
		onSubmit={part.submit}
		locale={screen.locale}
		testId={part.testId}
	/>
{/snippet}
{#snippet codes(part: StaffRecoveryCodesPart)}
	<SecondStepRecoveryCodes codes={part.codes} onDone={part.done} locale={screen.locale} />
{/snippet}

<!-- Wave 7.1 · screen 144 «Ο λογαριασμός μου» inside the backoffice's frame. The QR, the six digits and the eight codes are
     the sign-in's own (the auth module): the screen hands them to the page (a module never imports another). -->
<Account
	locale={screen.locale}
	address={screen.address}
	links={screen.links}
	parts={{ phone, code, codes }}
/>
