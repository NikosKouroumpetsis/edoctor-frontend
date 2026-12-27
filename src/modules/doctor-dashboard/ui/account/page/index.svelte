<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { getOnBehalfOptional } from '$shared/state/on-behalf';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import Email from '../components/email.svelte';
	import Hub from '../components/hub.svelte';
	import Insurance from '../components/insurance.svelte';
	import Licences from '../components/licences.svelte';
	import { useDoctorAccount } from '../hooks';
	import type { DoctorAccountProps, DoctorAccountRead } from '../types';

	let { locale, page, links, onHub }: DoctorAccountProps = $props();

	const options = $derived({ locale });
	// Each page reads only what it shows: the hub all three, «Οι άδειές σας» the list, the email and the insurance the account.
	// Wave 7.2 · screen 151: the team has the licences on the doctor's card, so the hub is the two details it may change.
	const READS: Record<NonNullable<DoctorAccountProps['page']> | 'hub', DoctorAccountRead[]> = {
		hub: getOnBehalfOptional() ? ['account'] : ['dashboard', 'licences', 'account'],
		licences: ['licences'],
		email: ['account'],
		insurance: ['account']
	};
	const account = useDoctorAccount({
		locale: () => locale,
		reads: () => READS[page ?? 'hub']
	});
	const WAIT_ROWS = [0, 1, 2, 3, 4];
	// Below 950 the «‹» of a wait or a failure leads where the page's own «‹» would.
	const backHref = $derived(page === null ? links.settings : links.hub);
	const title = $derived(
		page === 'licences'
			? m.doctor_account_licences({}, options)
			: page === 'email'
				? m.doctor_application_row_email({}, options)
				: page === 'insurance'
					? m.doctor_account_insurance({}, options)
					: m.doctor_practice_settings_account({}, options)
	);
</script>

<!-- 🔴 Wave 5.3 · screen 94 «Λογαριασμός γιατρού» (U-240, D-W53-108): the hub or the page its address names — each ALWAYS
     drawn from the server's reads, opened from its row or at its own link (never empty, D-W53-42): a wait while they
     come, «Δεν μπορέσαμε…» with «Δοκιμάστε ξανά» when one got no answer. -->
{#if account.state === 'failed'}
	<section
		data-testid="doctor-account-closed"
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
				href={backHref}
				class="mb-2 split:hidden"
			/>
			<h2 class="sr-only">{title}</h2>
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => account.retry()}
				testId="doctor-account-error"
				actionTestId="doctor-account-retry"
			/>
		</div>
	</section>
{:else if account.state !== 'ready'}
	<section
		data-testid="doctor-account-wait"
		aria-busy="true"
		aria-label={title}
		class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
	>
		<div class="mx-auto grid w-full max-w-form gap-3 split:max-w-none">
			<Skeleton class="h-control-md w-2/3 rounded-md" />
			<Skeleton class="h-row-lg w-full rounded-md" />
			{#each WAIT_ROWS as row (row)}
				<div aria-hidden="true"><Skeleton class="h-control-md w-full rounded-md" /></div>
			{/each}
		</div>
	</section>
{:else if page === 'licences'}
	<Licences {locale} rows={account.licenceRows} {links} />
{:else if page === 'email' && account.account}
	<Email {locale} facts={account.account} hubHref={links.hub} {onHub} />
{:else if page === 'insurance' && account.account}
	<Insurance {locale} facts={account.account} hubHref={links.hub} {onHub} />
{:else if page === null && account.account}
	<Hub {locale} {account} facts={account.account} {links} />
{/if}
