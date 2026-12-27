<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import {
		STAFF_TERM_CHOICES,
		type StaffLicenseDraft,
		type StaffTermChoice
	} from '$modules/backoffice/lib/licenses';

	let {
		locale,
		title,
		draft,
		today,
		past,
		onChange,
		testId
	}: {
		locale: SupportedLocale;
		title: string;
		draft: StaffLicenseDraft;
		/** The first day «μέχρι» offers. */
		today: string;
		/** The day written is before today. */
		past: boolean;
		onChange: (change: Pick<Partial<StaffLicenseDraft>, 'choice' | 'until'>) => void;
		testId: string;
	} = $props();

	const options = $derived({ locale });
	const titleId = $props.id();
	const rows = $derived(
		STAFF_TERM_CHOICES.map((choice) => ({
			value: choice,
			label:
				choice === 'until'
					? m.backoffice_license_form_until({}, options)
					: m.backoffice_license_form_months({ months: choice }, options)
		}))
	);
	const read = (value: string): StaffTermChoice | null =>
		STAFF_TERM_CHOICES.find((choice) => choice === value) ?? null;
</script>

<!-- How long one licence (or both) lasts: 6, 12, 24 months, or «Μέχρι ημερομηνία» with its day under it. -->
<h3 id={titleId} class="mt-6 mb-3 text-body-lg font-semibold text-foreground">{title}</h3>
<RadioRows
	labelledby={titleId}
	value={draft.choice}
	options={rows}
	onChange={(value) => onChange({ choice: read(value) })}
	frame="always"
	{testId}
/>
{#if draft.choice === 'until'}
	<div class="mt-3" data-testid={`${testId}-until`}>
		<DateOfBirthField
			variant="single"
			size="lg"
			allowFuture
			min={today}
			label={m.backoffice_license_form_until_label({}, options)}
			helperText={m.backoffice_part_day_help({}, options)}
			error={past ? m.backoffice_part_day_past({}, options) : undefined}
			bind:value={() => draft.until, (until: string) => onChange({ until })}
		/>
	</div>
{/if}
