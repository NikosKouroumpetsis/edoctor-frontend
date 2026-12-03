<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { WizardScreen } from '$shared/ui/templates/wizard-screen';
	import type { TillSetupStep } from '$modules/till/lib/setup';
	import type { TillSetup } from '../hooks';

	let {
		setup,
		locale,
		brand,
		step = null,
		title,
		subtitle,
		heading = true,
		next,
		commit,
		footer,
		testId,
		children
	}: {
		setup: TillSetup;
		locale: SupportedLocale;
		brand?: Snippet;
		/** The step drawn (`null`: the wait, a read that failed, the end — no progress, no «Αποθήκευση και έξοδος»). */
		step?: TillSetupStep | null;
		/** The page's heading (`h1`) and its tab's title. */
		title: string;
		subtitle?: string;
		/** `false`: the page draws its own heading (the end); the title still names the tab. */
		heading?: boolean;
		/** «Επόμενο» (or the step's own words): locked until the step is complete, and while it saves. */
		next?: { label?: string; disabled?: boolean; loading?: boolean; onClick: () => void };
		/** What «Αποθήκευση και έξοδος» saves first, when the step is complete (its own «Επόμενο» write). */
		commit?: () => Promise<boolean>;
		/** What the bar holds instead of «Πίσω / Επόμενο» (the end's buttons). */
		footer?: Snippet;
		testId: string;
		children: Snippet;
	} = $props();

	const options = $derived({ locale });
	const busy = $derived(Boolean(next?.loading));
</script>

<svelte:head>
	<title>{m.doctor_onboarding_frame_meta_title({ title }, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- 🔴 Wave 6.1 · screen 97 (D-W61-A6; `setup.js` `top`, `bar`, `page`, on the sign-up's frame, record §6.3): the steps'
     own frame, the sign-up's shared `WizardScreen` — from 744 the eDoctor mark, «Βοήθεια» and «Αποθήκευση και έξοδος» at
     the top bar's end; the step's title and line; the progress in three stages over «Πίσω» (underlined; «Έξοδος» on the
     first step) and «Επόμενο» (the round accent, locked until the step is complete). Below 744 the application's (U-81.2).
     No hover colour anywhere (U-100), no modal (U-102), no «‹» (U-217). -->
<WizardScreen
	title={heading ? title : undefined}
	subtitle={heading ? subtitle : undefined}
	{brand}
	pills={setup.pills(commit, busy, step !== null)}
	progress={step ? setup.progressOf(step) : undefined}
	back={step
		? {
				label: setup.backLabel(step),
				onClick: () => setup.goBack(step),
				disabled: busy,
				testId: 'till-setup-back'
			}
		: undefined}
	next={step && next
		? {
				label: next.label ?? m.doctor_onboarding_frame_next({}, options),
				onClick: next.onClick,
				disabled: Boolean(next.disabled) || busy,
				loading: busy,
				testId: 'till-setup-next'
			}
		: undefined}
	{footer}
	centered={false}
	{testId}
>
	{@render children()}
</WizardScreen>
