<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { InlineLinkText } from '$shared/ui/primitives/inline-link-text';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { DOCTOR_SMS_SWITCHES } from '$modules/doctor-dashboard/api/sms';
	import { doctorSmsSwitchWords } from '$modules/doctor-dashboard/lib/sms';
	import { useDoctorSms } from '../hooks';
	import type { DoctorNotificationsLinks } from '../types';
	import Balance from './balance.svelte';

	let {
		locale,
		links,
		yours,
		tillOnly = false
	}: {
		locale: SupportedLocale;
		links: DoctorNotificationsLinks;
		/** «Οι ειδοποιήσεις σας»: the doctor's own rows, composed by the screen. */
		yours?: Snippet;
		/** 🔴 D-W64-77: the till's licence alone — «Ειδοποιήσεις», no SMS (nothing of it read), «‹» at every width. */
		tillOnly?: boolean;
	} = $props();

	const options = $derived({ locale });
	const titleId = useId(undefined, 'doctor-notifications-title');
	const reminderId = useId(undefined, 'doctor-sms-reminder-title');
	const sms = useDoctorSms({ locale: () => locale, enabled: () => !tillOnly });
	const WAIT_ROWS = [0, 1, 2, 3];
</script>

<!-- 🔴 Wave 5.3 · screen 93 «Ειδοποιήσεις και SMS» (U-239.1, D-W53-104.2 / 104.3; `64-switch/sw.js:853-866` `ntHub`,
     `sw.css:955-972`, `93-sms/shots/m-hub.png`, `m-hub-sms.png`, `m-hub-end.png`, `m-zero.png`, `w-hub-1440.png`, `w-768.png`):
     below 950 a page of its own with «‹» to «Ρυθμίσεις ιατρείου» and the capsule; from 950 the right column, no «‹»
     (U-217). The title; «Οι ειδοποιήσεις σας» — the doctor's own rows of the centre (screen 59's, composed by the screen);
     «SMS προς τους ασθενείς σας» — its line, the balance with «Ιστορικό», the four switches, «Υπενθύμιση ασθενή» with the
     hours the server offers, and that the packages come from the team, with «γράψτε μας». Each press written at once.
     🔴 D-W64-77 (screen 136, `sw.js:862-863`, `136-notify/shots/k2-settings.png`, `k2-w-settings.png`): the till's licence
     alone — «Ειδοποιήσεις» and «Οι ειδοποιήσεις σας» only (his rows: the till's and the account's), «‹» to his list at
     every width (the gear is his only way in); no SMS to patients. -->
<section
	aria-labelledby={titleId}
	data-testid="doctor-notifications"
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
			href={links.settings}
			data-testid="doctor-notifications-back"
			class={tillOnly ? 'mb-2' : 'mb-2 split:hidden'}
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{tillOnly
				? m.notifications_inbox_title({}, options)
				: m.doctor_practice_settings_notifications({}, options)}
		</h2>

		<h3
			data-testid="doctor-notifications-yours-title"
			class="mt-6 mb-2 text-body-md font-semibold text-muted-foreground"
		>
			{m.doctor_notifications_yours({}, options)}
		</h3>
		<div data-testid="doctor-notifications-yours">{@render yours?.()}</div>

		{#if !tillOnly}
			<h3
				data-testid="doctor-sms-title"
				class="mt-6 mb-2 text-body-md font-semibold text-muted-foreground"
			>
				{m.doctor_sms_title({}, options)}
			</h3>
			<p data-testid="doctor-sms-lead" class="text-body-md text-muted-foreground">
				{m.doctor_sms_lead({}, options)}
			</p>

			{#if sms.state === 'failed'}
				<div class="mt-3">
					<InlineNotice
						variant="danger"
						message={m.doctor_dashboard_load_error({}, options)}
						actionLabel={m.doctor_dashboard_retry({}, options)}
						onAction={() => sms.retry()}
						testId="doctor-sms-error"
						actionTestId="doctor-sms-retry"
					/>
				</div>
			{:else if sms.state !== 'ready' || !sms.switches}
				<div
					data-testid="doctor-sms-wait"
					aria-busy="true"
					aria-label={m.doctor_sms_title({}, options)}
					class="mt-3 grid gap-3"
				>
					<Skeleton class="h-control-xl w-full rounded-md" />
					{#each WAIT_ROWS as row (row)}
						<div aria-hidden="true"><Skeleton class="h-control-lg w-full rounded-md" /></div>
					{/each}
				</div>
			{:else}
				{@const switches = sms.switches}
				<Balance
					{locale}
					balance={sms.zero ? null : sms.balance}
					historyHref={links.history}
					helpHref={links.help}
				/>
				<div data-testid="doctor-sms-switches" class="mt-2">
					{#each DOCTOR_SMS_SWITCHES as id (id)}
						{@const words = doctorSmsSwitchWords(id, locale)}
						<SwitchCard
							look="row"
							title={words.title}
							line={words.line}
							checked={switches[id]}
							onChange={(next) => sms.toggle(id, next)}
							testId={`doctor-sms-switch-${id}`}
						/>
					{/each}
				</div>
				{#if sms.reminder.options.length > 0}
					<h4 id={reminderId} class="mt-6 text-body-lg font-semibold text-foreground">
						{m.doctor_sms_reminder_title({}, options)}
					</h4>
					<p
						data-testid="doctor-sms-reminder-help"
						class="mt-0.5 text-label-lg text-muted-foreground"
					>
						{m.doctor_sms_reminder_help({}, options)}
					</p>
					<div class="mt-3">
						<CheckRows
							labelledby={reminderId}
							values={sms.reminder.values}
							options={sms.reminder.options}
							onToggle={(value) => sms.remind(value)}
							testId="doctor-sms-reminder"
						/>
					</div>
				{/if}
			{/if}
			<InlineLinkText
				text={m.doctor_sms_packages_foot({}, options)}
				linkLabel={m.doctor_sms_write_us({}, options)}
				tail={m.doctor_sms_write_us_tail({}, options)}
				href={links.help}
				linkTestId="doctor-sms-foot-help"
				data-testid="doctor-sms-foot"
				class="mt-4 border-t border-line pt-4"
			/>
		{/if}
	</div>
</section>
