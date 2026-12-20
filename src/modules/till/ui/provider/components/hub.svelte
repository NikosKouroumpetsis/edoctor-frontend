<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { tillConnectionRowLine, tillRegistryRowLine } from '$modules/till/lib/provider';
	import { tillSettingsSectionLabel } from '$modules/till/lib/settings';
	import type { TillProvider } from '../hooks';
	import type { TillProviderLinks } from '../types';
	import Confirm from './confirm.svelte';
	import Row from './row.svelte';

	let {
		locale,
		provider,
		readOnly,
		links,
		note
	}: {
		locale: SupportedLocale;
		provider: TillProvider;
		readOnly: boolean;
		links: TillProviderLinks;
		note?: Snippet;
	} = $props();

	const options = $derived({ locale });
	const title = $derived(tillSettingsSectionLabel('provider', locale));
	const status = $derived(provider.status);
	const account = $derived(provider.provider);
	const frame = $derived({
		backHref: links.settings,
		// «‹» is a link: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		// 🔴 U-217: from 950 the list of «Ρυθμίσεις ταμείου» stands beside the page — no «‹» there.
		besideList: true,
		backTestId: 'till-provider-back'
	});
	const buttonText = 'text-body-md';
</script>

<!-- 🔴 D-W61-42 · D-W61-4H (`till.js` `pvHub`): the ways on of the status card — none: «Σύνδεση παρόχου»; connected: «Έλεγχος
     σύνδεσης»; dropped: «Αλλαγή στοιχείων» and «Έλεγχος ξανά». A check on its way says so and takes no second press. -->
{#snippet actions()}
	{#if status.state === 'none'}
		<Button
			tone="contrast"
			bordered={false}
			radius="full"
			hover={false}
			label={m.till_provider_connect({}, options)}
			href={links.form('connection')}
			textClass={buttonText}
			data-testid="till-provider-connect"
		/>
	{:else if status.state === 'connected'}
		<Button
			tone="outline"
			radius="full"
			hover={false}
			label={m.till_provider_check({}, options)}
			loading={provider.checking}
			textClass={buttonText}
			onclick={() => void provider.check()}
			data-testid="till-provider-check"
		/>
	{:else}
		<div class="flex flex-row flex-wrap gap-x-2.5 gap-y-2">
			<Button
				tone="contrast"
				bordered={false}
				radius="full"
				hover={false}
				label={m.till_provider_change({}, options)}
				href={links.form('connection')}
				textClass={buttonText}
				data-testid="till-provider-change"
			/>
			<Button
				tone="outline"
				radius="full"
				hover={false}
				label={m.till_provider_check_again({}, options)}
				loading={provider.checking}
				textClass={buttonText}
				onclick={() => void provider.check()}
				data-testid="till-provider-check"
			/>
		</div>
	{/if}
{/snippet}

<!-- 🔴 Wave 6.1 · screen 101 «Σύνδεση με τον πάροχο», the page of the state (U-257; D-W61-42, 4D, 4E, 4H, 4I, 4J;
     `till.js` `pvHub`, `101-provider/shots/m-ok.png`, `m-dropped.png`, `m-none.png`, `m-expired.png`, `w-1440*.png`): the
     third section of «Ρυθμίσεις ταμείου», INSIDE the tabs below 744 (its address is the section's). Below 950 «‹» to the
     list; from 950 the right column, no «‹» (U-217). The title, «Ο πάροχος ηλεκτρονικής τιμολόγησης…», the card of the
     provider's state with its ways on, the two rows (each opens its form, always), and «Αποσύνδεση παρόχου» underlined in
     the colour of a deletion (U-255) only while a provider is connected. 🔴 D-W61-4J: an ended licence — the note on top,
     the card without a button, no «Αποσύνδεση»; the rows open their forms to read. -->
<StepScreen
	{...frame}
	{title}
	subtitle={m.till_provider_lead({}, options)}
	cancelLabel={null}
	saveLabel={null}
	onCancel={() => {}}
	bar={false}
	testId="till-provider"
>
	{#if readOnly && note}
		<!-- Below 950 the note stands under the lead; from 950 the settings' page draws it above the section. -->
		<div class="mb-6 split:hidden">{@render note()}</div>
	{/if}
	{#if provider.blocked}
		<!-- 🔴 w64-w6c (D-W64-6H): the provider blocks the account — «Ο πάροχος δεν δέχεται αποδείξεις» and the reason's
		     sentence since when, above the card of the connection (its state is the stored details', not the block). -->
		<NoticeCard
			tone="warm"
			title={provider.blocked.title}
			lines={[provider.blocked.line]}
			testId="till-provider-blocked"
			class="mb-4"
		/>
	{/if}
	<div data-testid="till-provider-state" data-state={status.state}>
		<NoticeCard
			tone={status.state === 'connected' ? 'done' : 'warm'}
			icon={status.state === 'connected' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
			title={status.title}
			lines={[status.line]}
			action={readOnly ? undefined : actions}
			testId="till-provider-status"
		/>
	</div>

	<ul data-testid="till-provider-rows" class="mt-5 flex flex-col">
		<Row
			glyph="key-outline"
			label={m.till_provider_connection({}, options)}
			has={account ? tillConnectionRowLine(account, locale) : null}
			missing={account ? null : tillConnectionRowLine(null, locale)}
			href={links.form('connection')}
			testId="till-provider-connection-row"
		/>
		<Row
			glyph="search-outline"
			label={m.till_provider_registry({}, options)}
			has={tillRegistryRowLine(provider.registry, locale)}
			href={links.form('registry')}
			testId="till-provider-registry-row"
		/>
	</ul>

	{#if account && !readOnly}
		<!-- 🔴 U-255.1: underlined, in the colour of 87's «Διαγραφή ιατρείου»; U-255.2: the window first. -->
		<div class="mt-5">
			<TextButton
				label={m.till_provider_disconnect({}, options)}
				tone="accent"
				underline
				textClass="text-body-md underline-offset-3"
				onclick={() => provider.ask('disconnect')}
				data-testid="till-provider-disconnect"
			/>
		</div>
	{/if}
</StepScreen>

{#if account && !readOnly}
	<Confirm
		{locale}
		asked={provider.asked === 'disconnect' ? 'disconnect' : null}
		busy={provider.removing}
		onConfirm={() => void provider.disconnect()}
		onClose={() => provider.close()}
	/>
{/if}
