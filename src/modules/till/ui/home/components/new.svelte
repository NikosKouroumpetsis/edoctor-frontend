<script lang="ts">
	import PlusIcon from '~icons/lucide/plus';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';

	let {
		locale,
		place,
		disabled = false,
		busy = false,
		reasonId = null,
		onPress
	}: {
		locale: SupportedLocale;
		/** Beside the pills from 744 (`top`), floating over the page above the tab bar below it (`float`). */
		place: 'top' | 'float';
		/** The till cannot sell now (the provider needs a check, no connection): off, its reason read with it. */
		disabled?: boolean;
		busy?: boolean;
		/** The id of the reason's words while it is off (`aria-describedby`). */
		reasonId?: string | null;
		onPress: () => void;
	} = $props();

	const options = $derived({ locale });
</script>

{#snippet plus()}
	<PlusIcon class="icon-sm" />
{/snippet}

<!-- 🔴 D-W62-ED (`till.js` `top` `mk`, `till.css` `.k-new`): «+ Νέα απόδειξη», dark and round — ONE action in two places by
     width: beside the pills from 744, floating above the tab bar below it (never both on screen, `.top` / `.float`). Off
     while the till cannot sell, with its reason; no colour under the pointer (U-100). -->
<Button
	tone="contrast"
	bordered={false}
	radius="full"
	hover={false}
	size={place === 'float' ? 'lg' : 'default'}
	leading={plus}
	label={m.till_setup_new_receipt({}, options)}
	{disabled}
	loading={busy}
	aria-describedby={disabled && reasonId ? reasonId : undefined}
	onclick={() => onPress()}
	textClass={place === 'float' ? 'text-body-lg' : 'text-body-md'}
	class={place === 'float'
		? 'fixed inset-x-6 bottom-above-tab-bar z-30 shadow-floating tablet:hidden'
		: 'hidden tablet:inline-flex'}
	data-testid={`till-home-new-${place}`}
/>
