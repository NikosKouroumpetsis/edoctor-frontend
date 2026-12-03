<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { getToastsOptional } from '$shared/ui/molecules/toast';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { tillQueryKeys } from '$modules/till/api/keys';
	import type { TillProviderFacts } from '$modules/till/api/provider';
	import { TillConnectionFields, useTillConnection } from '$modules/till/ui/provider';
	import type { TillSetup } from '../hooks';
	import { scrollToFirstProblem } from '../lib';
	import Frame from './frame.svelte';

	let {
		setup,
		locale,
		brand,
		saved
	}: {
		setup: TillSetup;
		locale: SupportedLocale;
		brand?: Snippet;
		/** The provider's account when the step opened (masked names, `has…`; `null` none). */
		saved: TillProviderFacts | null;
	} = $props();

	const options = $derived({ locale });
	const toasts = getToastsOptional();
	// 🔴 D-W61-A9: «συνδεδεμένος ήδη ⇒ η σύνδεση είναι έτοιμη και προχωρά» — its last check passed.
	const ready = $derived(saved?.verified === true);
	let done = false;
	// 🔴 D-W61-A9 · D-W61-4F: the form of 101 — its rules, its live check and its write; what is typed lives in its runes
	// alone (never a cache, a storage, an address or a log), and leaves them once the provider took it.
	const form = useTillConnection({
		locale: () => locale,
		saved: () => saved,
		readOnly: () => false,
		// The form's own pages are 101's; the wizard never leaves for them (`onDone` takes their place).
		links: () => ({ settings: '', provider: '', form: () => '' }),
		afterWrite: () => setup.refresh([tillQueryKeys.provider()]),
		onDone: () => {
			done = true;
			setup.connectedHere = true;
			toasts?.show({ message: m.till_setup_provider_connected_toast({}, options) });
		}
	});
	const helpWords = $derived(
		[
			m.till_setup_provider_help({}, options),
			form.stored ? m.till_provider_save_help_kept({}, options) : null
		]
			.filter(Boolean)
			.join(' ')
	);
	let body = $state<HTMLElement | null>(null);

	/** «Έλεγχος και συνέχεια»: checked live and stored; refused or unanswered — the words, nothing stored, the step stays. */
	async function commit(): Promise<boolean> {
		if (ready) return true;
		done = false;
		const stored = await form.save();
		if (!stored || !done) {
			await scrollToFirstProblem(body);
			return false;
		}
		return true;
	}

	async function next() {
		if (await commit()) setup.goNext('provider');
	}
</script>

<!-- 🔴 Wave 6.1 · screen 97, step 3 «Συνδέστε τον πάροχο ηλεκτρονικής τιμολόγησης» (D-W61-A9, U-248; `setup.js` `provider`,
     `97-setup/shots/m-provider.png`, `m-provider-api.png`, `m-provider-api-empty.png`, `m-provider-bad.png`,
     `m-provider-managed.png`, `w-provider-1440.png`): the form of 101 — «Email σύνδεσης», «Κωδικός», «Κλειδί συνδρομής», «Έχω
     και χρήστη API» (both fields needed while it is on); «Επόμενο» is «Έλεγχος και συνέχεια» («Έλεγχος…» while the provider
     answers); a refusal or no answer — its words, nothing stored. Already connected (its last check passed) — «Η σύνδεση με
     τον πάροχο είναι έτοιμη», the masked email (U-169), and on. Every value a text node or an input's value (U-65.6). -->
<Frame
	{setup}
	{locale}
	{brand}
	step="provider"
	title={ready
		? m.till_setup_provider_ready_title({}, options)
		: m.till_setup_provider_title({}, options)}
	subtitle={ready
		? setup.connectedHere
			? undefined
			: m.till_setup_provider_ready_lead({}, options)
		: m.till_setup_provider_lead({}, options)}
	next={ready
		? { onClick: () => void next() }
		: {
				label: form.pending
					? m.till_provider_checking({}, options)
					: m.till_setup_provider_check({}, options),
				disabled: !form.ready,
				loading: form.pending,
				onClick: () => void next()
			}}
	commit={ready || form.ready ? commit : undefined}
	testId="till-setup-provider"
>
	<div bind:this={body}>
		{#if ready && saved}
			<NoticeCard
				tone="done"
				icon="checkmark"
				title={m.till_setup_provider_connected({ email: saved.account }, options)}
				testId="till-setup-provider-ready"
			/>
		{:else}
			<TillConnectionFields {form} {saved} {locale} />
			<p
				data-testid="till-setup-provider-help"
				class="mt-5 text-label-lg font-normal text-muted-foreground"
			>
				{helpWords}
			</p>
		{/if}
	</div>
</Frame>
