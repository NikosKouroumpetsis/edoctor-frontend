import { createMutation, useQueryClient } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import { createForm } from '$shared/lib/form';
import { newUuid } from '$shared/lib/ids';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { refreshStaffDoctor } from '$modules/backoffice/api/doctors';
import { grantStaffSmsPackage, readStaffPackagesFailure } from '$modules/backoffice/api/packages';
import { staffCount, staffDayEnd, staffToday } from '$modules/backoffice/lib/format';
import { STAFF_NOTE_MAX, staffUntilError } from '$modules/backoffice/lib/licenses';
import {
	readStaffPackageUnits,
	STAFF_PACKAGE_UNITS_DIGITS,
	STAFF_PACKAGE_UNITS_MAX,
	staffPackagesFailureText,
	toStaffPackageGrant,
	type StaffPackageFormValues
} from '$modules/backoffice/lib/packages';

/**
 * Wave 7.2 · screen 148 «Νέο πακέτο SMS»: units, a last day or none, a note — one write.
 * - The rules speak once «Αποθήκευση» was pressed, then at every change.
 * - done ⇒ the packages, the card and the history are read again; the toast; the page closes.
 * - 🔴 Units are money: every press of the SAME package carries the same reservation (`Idempotency-Key`), so a second press
 *   after a lost answer adds nothing twice. Another field is another package and another reservation — and while the fate of
 *   the lost one is not known, the page says so and leads to the packages. What was written always stays.
 */
export function usePackageForm(options: {
	doctorId: () => string;
	locale: () => SupportedLocale;
	onDone: () => void;
}) {
	const client = useQueryClient();
	const toasts = getToastsOptional();
	const today = staffToday(readServerNow());
	const form = createForm<StaffPackageFormValues>({
		initialValues: { units: '', endless: true, until: '', note: '' }
	});
	let checked = $state(false);
	let writing = $state(false);
	let done = $state(false);
	let failure = $state<string | null>(null);
	// The last press got no answer: `same` while the form is still that package, `other` once a field of it changed.
	let lost = $state<'same' | 'other' | null>(null);
	// The reservation of the package as it is written; a new one with the first press after a change.
	let key: string | null = null;

	const errors = $derived.by(() => {
		const messages = { locale: options.locale() };
		const day = form.values.endless ? null : staffUntilError(form.values.until, today);
		return {
			units:
				checked && readStaffPackageUnits(form.values.units) === null
					? m.backoffice_package_form_units_error(
							{ limit: staffCount(STAFF_PACKAGE_UNITS_MAX, options.locale()) },
							messages
						)
					: undefined,
			// A day before today says so at once; one not written yet, only once «Αποθήκευση» was pressed.
			until:
				day === 'past'
					? m.backoffice_part_day_past({}, messages)
					: day === 'missing' && checked
						? m.backoffice_part_day_missing({}, messages)
						: undefined
		};
	});

	const write = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: (press: {
			doctorId: string;
			units: number;
			expiresAt: string | null;
			note: string | null;
			key: string;
		}) =>
			grantStaffSmsPackage(
				press.doctorId,
				{ units: press.units, expiresAt: press.expiresAt, note: press.note },
				press.key
			),
		onSettled: () => {
			writing = false;
		},
		onSuccess: (_answer, { doctorId }) => {
			done = true;
			key = null;
			lost = null;
			void refreshStaffDoctor(client, doctorId);
			toasts?.show({
				message: m.backoffice_package_form_saved({}, { locale: options.locale() })
			});
			options.onDone();
		},
		onError: (error: unknown, { doctorId }) => {
			const refused = readStaffPackagesFailure(error);
			const locale = options.locale();
			if (refused === 'key-reused') key = null;
			if (refused === 'unknown') {
				lost = 'same';
				void refreshStaffDoctor(client, doctorId);
				failure = m.backoffice_package_form_unanswered({}, { locale });
				return;
			}
			failure =
				refused === 'gone'
					? m.backoffice_part_missing_title({}, { locale })
					: staffPackagesFailureText(refused, locale);
		}
	}));

	/** A field changed: another package, so another reservation; a lost press of the one before is still not known. */
	function changed() {
		key = null;
		failure = null;
		if (lost) lost = 'other';
	}

	return {
		get values() {
			return form.values;
		},
		get today() {
			return today;
		},
		get errors() {
			return errors;
		},
		get failure() {
			return failure;
		},
		/** Nobody knows whether the package before this one was kept: the way to the packages is offered. */
		get unsure() {
			return lost === 'other' && !failure;
		},
		get saving() {
			return writing;
		},
		setUnits(typed: string) {
			form.setValue('units', typed.replace(/\D/gu, '').slice(0, STAFF_PACKAGE_UNITS_DIGITS));
			changed();
		},
		setEndless(endless: boolean) {
			if (writing) return;
			form.setValue('endless', endless);
			changed();
		},
		setUntil(until: string) {
			form.setValue('until', until);
			changed();
		},
		setNote(typed: string) {
			form.setValue('note', typed.slice(0, STAFF_NOTE_MAX));
			changed();
		},
		/** One press, one write; `false`: something is missing, said in its place. */
		submit(): boolean {
			if (writing || done) return true;
			checked = true;
			const grant = toStaffPackageGrant(form.values, today);
			const expiresAt = grant?.until ? staffDayEnd(grant.until) : null;
			if (!grant || (grant.until && !expiresAt)) return false;
			writing = true;
			failure = null;
			key ??= newUuid();
			write.mutate({
				doctorId: options.doctorId(),
				units: grant.units,
				expiresAt,
				note: grant.note,
				key
			});
			return true;
		}
	};
}

export type PackageForm = ReturnType<typeof usePackageForm>;
