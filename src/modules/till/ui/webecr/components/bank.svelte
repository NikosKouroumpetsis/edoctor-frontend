<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { FieldMessage } from '$shared/ui/primitives/field-message';
	import { ChoiceDialog } from '$shared/ui/templates/choice-picker';

	let {
		locale,
		value,
		name,
		options,
		open,
		error,
		onOpen,
		onPick
	}: {
		locale: SupportedLocale;
		/** The chosen bank (`null` none yet). */
		value: string | null;
		/** Its name (`null`: «Διαλέξτε τράπεζα»). */
		name: string | null;
		/** The banks the environment routes, by name. */
		options: readonly { value: string; label: string }[];
		open: boolean;
		/** «Διαλέξτε την τράπεζα του τερματικού.» under the box (`null` none). */
		error: string | null;
		onOpen: (next: boolean) => void;
		onPick: (value: string) => void;
	} = $props();

	const words = $derived({ locale });
	const errorId = useId(undefined, 'till-webecr-bank-error');
</script>

<!-- 🔴 D-W62-3A (`sale.js` `tmEcrPage` `bank`, `sale.css` `.w-hrpick`, `.q-tmbank.err`; `122-webecr/shots/m-new.png`,
     `m-bank.png`, `m-newerr.png`): «Τράπεζα του τερματικού» — 120's box of a choice without its tile: the small word (12,
     muted) over the chosen bank or «Διαλέξτε τράπεζα» (16 / 600), «⌄»; with its problem the error look of a field and the
     fields' own line under it (`FieldMessage`). It opens the banks the environment routes over the page (`ChoiceDialog`: a sheet below 744,
     the window from 744) with «Η τράπεζα που σας έδωσε το τερματικό.»; the network never shows. No colour under the pointer
     (U-100); every word a text node (U-65.6). -->
<div class="flex flex-col">
	<button
		type="button"
		aria-haspopup="dialog"
		data-invalid={error ? '' : undefined}
		aria-describedby={error ? errorId : undefined}
		onclick={() => onOpen(true)}
		data-testid="till-webecr-bank"
		data-slot="till-webecr-bank-box"
		data-value={value ?? undefined}
		class={cn(
			'flex min-h-touch w-full min-w-touch flex-row items-center gap-3 rounded-md border py-2.5 pr-4 pl-4 text-start text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
			error ? 'border-destructive bg-destructive/10' : 'border-input'
		)}
	>
		<span class="grid min-w-0 flex-1">
			<span class="text-label-md text-muted-foreground">{m.till_webecr_bank({}, words)}</span>
			<span data-slot="till-webecr-bank-value" class="truncate text-body-lg font-semibold"
				>{name ?? m.till_webecr_bank_pick({}, words)}</span
			>
		</span>
		<Ionicon name="chevron-down" class="icon-md shrink-0" />
	</button>
	<FieldMessage id={errorId} error={error ?? undefined} data-testid="till-webecr-bank-error" />
</div>

<ChoiceDialog
	bind:open={() => open, (next) => onOpen(next)}
	title={m.till_webecr_bank({}, words)}
	wrapTitle
	lead={m.till_webecr_bank_lead({}, words)}
	{value}
	{options}
	closeLabel={m.booking_close({}, words)}
	{onPick}
	testId="till-webecr-banks"
/>
