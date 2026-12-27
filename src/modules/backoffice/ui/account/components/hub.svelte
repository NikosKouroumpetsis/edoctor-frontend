<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { recoveryCodesLine } from '$modules/backoffice/lib/account';
	import { staffLongDay } from '$modules/backoffice/lib/format';
	import { staffRoleName } from '$modules/backoffice/lib/team';
	import DetailRow from '$modules/backoffice/ui/detail-row';
	import { useStaffAccount } from '../hooks';
	import type { StaffAccountLinks } from '../types';

	let { locale, links }: { locale: SupportedLocale; links: StaffAccountLinks } = $props();

	const options = $derived({ locale });
	const read = useStaffAccount({ locale: () => locale });
	const account = $derived(read.account);
	const title = $derived(m.backoffice_account_title({}, options));
	const lead = $derived(
		account
			? [
					[account.firstName, account.lastName].filter(Boolean).join(' '),
					staffRoleName(account.role, locale)
				]
					.filter(Boolean)
					.join(' · ')
			: ''
	);
	const since = $derived(staffLongDay(account?.secondStepSince ?? null, read.now, locale));
	const WAIT_ROWS = [0, 1, 2, 3];

	// Each page of the account opens one step on, so its «Άκυρο» comes back here; a new tab keeps the link.
	const steps = useHistorySteps('backofficeAccount');
	const openAt = (href: string) => (event: MouseEvent) => {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(href, 1);
	};
</script>

{#snippet lockGlyph()}
	<StateGlyph name="lock-closed-outline" />
{/snippet}
{#snippet errorGlyph()}
	<StateGlyph name="cloud-offline-outline" />
{/snippet}

<!-- 🔴 Wave 7.1 · screen 144 «Ο λογαριασμός μου» (`prototype/7.1/shots/d-me.png`): one column — the name and the role, the
     sign-in address as the SERVER hides it (U-168), the password, the second step, the codes of need, the devices, and
     «Αποσύνδεση». Each change is a page of its own (U-102). THIS device is never ended from the list. With two other
     devices or more, each has its own «Αποσύνδεση» too. Every word a text node (U-65.6). -->
<main
	data-testid="backoffice-account"
	data-view={read.view}
	class="mx-auto w-full max-w-content px-gutter-sm pt-3 pb-section tablet:pt-section tablet:pb-pane-inset-lg"
>
	<IconButton
		icon="chevron-back"
		appearance="tint"
		surface="soft"
		size="sm"
		iconSize="md"
		aria-label={m.backoffice_team_back({}, options)}
		href={links.menu}
		data-testid="backoffice-account-back"
		class="mb-2 tablet:hidden"
	/>
	<h1 class="text-heading-md font-semibold text-foreground tablet:text-heading-lg">{title}</h1>
	{#if read.view === 'ready' && account}
		{#if lead}
			<p data-testid="backoffice-account-lead" class="mt-1 text-body-md text-muted-foreground">
				{lead}
			</p>
		{/if}
		<div class="mt-6">
			{#if account.maskedEmail}
				<DetailRow
					title={m.backoffice_account_email({}, options)}
					lines={[account.maskedEmail]}
					testId="backoffice-account-email"
				/>
			{/if}
			<DetailRow
				title={m.backoffice_account_password({}, options)}
				lines={[m.backoffice_account_password_set({}, options)]}
				action={{
					label: m.backoffice_account_password_change({}, options),
					href: links.password,
					onclick: openAt(links.password)
				}}
				testId="backoffice-account-password"
			/>
			<DetailRow
				title={m.backoffice_member_second_step({}, options)}
				lines={[since ? m.backoffice_member_second_step_since({ date: since }, options) : null]}
				action={{
					label: m.backoffice_account_phone_change({}, options),
					href: links.phone,
					onclick: openAt(links.phone)
				}}
				testId="backoffice-account-second-step"
			/>
			<DetailRow
				title={m.backoffice_account_codes({}, options)}
				lines={[recoveryCodesLine(account.recoveryCodesLeft, locale)]}
				action={{
					label: m.backoffice_account_codes_new({}, options),
					href: links.codes,
					onclick: openAt(links.codes)
				}}
				testId="backoffice-account-codes"
			/>
			<DetailRow
				title={m.backoffice_member_devices({}, options)}
				action={read.others > 0
					? {
							label: m.backoffice_account_devices_end({}, options),
							disabled: read.pending !== null,
							onclick: () => void read.endOthers()
						}
					: null}
				testId="backoffice-account-devices"
			>
				{#if read.devicesView === 'ready'}
					<ul data-testid="backoffice-account-device-list" class="mt-0.5">
						{#each read.devices as device, index (device.sessionId)}
							<li class="flex flex-row items-start justify-between gap-4 py-0.5">
								<p
									id={`backoffice-device-${index}`}
									class="min-w-0 text-body-sm wrap-anywhere text-muted-foreground"
								>
									{device.line}
								</p>
								{#if !device.current && read.others > 1}
									<TextButton
										label={m.backoffice_account_device_end({}, options)}
										tone="foreground"
										underline
										disabled={read.pending !== null || undefined}
										aria-describedby={`backoffice-device-${index}`}
										textClass="text-body-sm underline-offset-3"
										onclick={() => void read.endDevice(device.sessionId)}
										data-testid={`backoffice-account-device-${index}-end`}
										class="-my-3.5 shrink-0"
									/>
								{/if}
							</li>
						{/each}
					</ul>
				{:else if read.devicesView === 'loading'}
					<div aria-busy="true" class="mt-2" data-testid="backoffice-account-devices-loading">
						<Skeleton class="h-control-xs w-1/2 rounded-sm" />
					</div>
				{:else}
					<div class="mt-2">
						<InlineNotice
							variant="danger"
							message={m.backoffice_account_devices_failed({}, options)}
							actionLabel={m.backoffice_team_retry({}, options)}
							onAction={() => read.retryDevices()}
							testId="backoffice-account-devices-failed"
							actionTestId="backoffice-account-devices-retry"
						/>
					</div>
				{/if}
			</DetailRow>
			<div class="border-t border-line pt-5">
				<Button
					tone="outline"
					radius="full"
					hover={false}
					label={m.backoffice_account_sign_out({}, options)}
					loading={read.pending === 'sign-out'}
					disabled={read.pending !== null}
					textClass="text-body-md"
					onclick={() => void read.signOut()}
					data-testid="backoffice-account-sign-out"
				/>
			</div>
		</div>
	{:else if read.view === 'denied'}
		<EmptyState
			titleAs="h2"
			title={m.backoffice_team_denied_title({}, options)}
			description={m.backoffice_team_denied_body({}, options)}
			icon={lockGlyph}
			class="pt-section-lg"
			testId="backoffice-account-denied"
		/>
	{:else if read.view === 'failed'}
		<EmptyState
			titleAs="h2"
			title={m.backoffice_account_failed({}, options)}
			description={m.backoffice_team_failed_body({}, options)}
			actionLabel={m.backoffice_team_retry({}, options)}
			onActionPress={() => read.retry()}
			icon={errorGlyph}
			class="pt-section-lg"
			testId="backoffice-account-failed"
		/>
	{:else}
		<div
			data-testid="backoffice-account-loading"
			aria-busy="true"
			aria-label={title}
			class="mt-6 grid gap-3"
		>
			{#each WAIT_ROWS as row (row)}
				<Skeleton class="h-row-lg w-full rounded-md" />
			{/each}
		</div>
	{/if}
</main>
