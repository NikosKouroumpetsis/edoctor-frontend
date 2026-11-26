<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { InlineLinkText } from '$shared/ui/primitives/inline-link-text';

	let {
		locale,
		balance,
		historyHref,
		helpHref
	}: {
		locale: SupportedLocale;
		/** «Υπόλοιπο: N SMS» and its line; `null` with no unit left. */
		balance: { title: string; line: string } | null;
		historyHref: string;
		helpHref: string;
	} = $props();

	const options = $derived({ locale });
</script>

{#snippet history()}
	<Button
		tone="outline"
		hover={false}
		label={m.doctor_sms_history_open({}, options)}
		textClass="text-body-sm"
		href={historyHref}
		data-testid="doctor-sms-history-link"
		class="shrink-0"
	/>
{/snippet}

<!-- 🔴 D-W53-104.3 (`sw.js:856-857`, `sw.css:958-963` `.w-ntbal`, `93-sms/shots/w-hub-1440.png`, `m-zero.png`): the balance in
     its framed box — «Υπόλοιπο: N SMS» 16/600 over its muted 13 line, «Ιστορικό» on its right; with no unit left the
     warm note (the theme's warning tints, `.a-note`): «Χωρίς υπόλοιπο SMS», what it means, «γράψτε μας» to the Help
     Centre's contact, and «Ιστορικό». Every word a text node. -->
{#if balance}
	<div
		data-testid="doctor-sms-balance"
		class="mt-3 flex flex-row items-center justify-between gap-3 rounded-md border border-line-2 px-4 py-3.5"
	>
		<span class="grid min-w-0 flex-1 gap-0.5">
			<span
				data-testid="doctor-sms-balance-title"
				class="text-body-lg font-semibold text-foreground"
			>
				{balance.title}
			</span>
			<span data-testid="doctor-sms-balance-line" class="text-label-lg text-muted-foreground">
				{balance.line}
			</span>
		</span>
		{@render history()}
	</div>
{:else}
	<div
		data-testid="doctor-sms-balance"
		data-zero="true"
		class="mt-3 flex flex-row items-center justify-between gap-3 rounded-md border border-warning/40 bg-warning/10 px-3.5 py-3"
	>
		<div class="grid min-w-0 flex-1 gap-1">
			<p data-testid="doctor-sms-balance-title" class="text-body-sm font-medium text-foreground">
				{m.doctor_sms_zero_title({}, options)}
			</p>
			<InlineLinkText
				text={m.doctor_sms_zero_text({}, options)}
				linkLabel={m.doctor_sms_write_us({}, options)}
				tail={m.doctor_sms_write_us_tail({}, options)}
				href={helpHref}
				linkTestId="doctor-sms-zero-help"
				data-testid="doctor-sms-balance-line"
			/>
		</div>
		{@render history()}
	</div>
{/if}
