import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { refreshStaffDoctor } from '$modules/backoffice/api/doctors';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import {
	readStaffLicensesFailure,
	revokeStaffLicense,
	STAFF_LICENSE_CATEGORIES,
	staffLicensesQuery
} from '$modules/backoffice/api/licenses';
import {
	staffLicenseGroups,
	staffLicenseLabel,
	staffLicensesFailureText,
	staffPartState,
	staffRevokeEffects
} from '$modules/backoffice/lib/licenses';
import { canRevoke } from '$modules/backoffice/lib/rights';

/**
 * Wave 7.2 · screen 147: the doctor's licences and the one write of the page, «Ανάκληση» — asked with its reason and with
 * what it does. The window names the licence by its id alone: what it says is read from the licences as they now stand.
 * - done ⇒ the answer IS the licences; the card, the lists and the history are read again; the toast.
 * - `409` ⇒ somebody else was first: read again, the window and the reason stay.
 * - no answer ⇒ read again at once: a licence that is revoked by now is said as done.
 * - gone, or no longer one that can be taken back, ⇒ the window closes on its own and says why in passing.
 */
export function useLicenses(options: { doctorId: () => string; locale: () => SupportedLocale }) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const query = createQuery(() => ({
		...staffLicensesQuery(options.doctorId()),
		enabled: browser
	}));
	// Every field the page needs is READ every time (the library tells a result only what it saw read).
	const read = $derived({
		data: query.data,
		error: query.error,
		isError: query.isError,
		updatedAt: query.dataUpdatedAt
	});
	const licenses = $derived(read.data ?? null);
	// «Λήγει σε 7 ημέρες» on the server's clock, counted again with every answer.
	const now = $derived.by(() => (read.updatedAt >= 0 ? readServerNow() : 0));
	const mayRevoke = $derived(canRevoke(session?.staff?.role));

	let askingId = $state<string | null>(null);
	let failure = $state<string | null>(null);
	let writing = $state(false);
	const asked = $derived.by(() => {
		if (!licenses || !askingId || !mayRevoke) return null;
		const category = STAFF_LICENSE_CATEGORIES.find((entry) => {
			const { running, waiting } = staffLicenseGroups(licenses[entry]);
			return [...running, ...waiting].some((license) => license.id === askingId);
		});
		if (!category) return null;
		const locale = options.locale();
		return {
			title: m.backoffice_licenses_revoke_title(
				{ license: staffLicenseLabel(category, locale) },
				{ locale }
			),
			body: staffRevokeEffects(licenses[category], askingId, locale).join(' ')
		};
	});
	// The window keeps its words while it closes.
	let words = $state({ title: '', body: '' });
	$effect.pre(() => {
		if (asked) words = asked;
	});

	/** The window closed because nothing is left to take back: why, in passing. */
	function closed(message: string | null) {
		askingId = null;
		if (message) toasts?.show({ message, tone: 'danger' });
	}

	const revoke = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ id, reason }: { id: string; reason: string; doctorId: string }) =>
			revokeStaffLicense(id, reason),
		onSettled: () => {
			writing = false;
		},
		onSuccess: (answered, { doctorId }) => {
			askingId = null;
			if (answered) client.setQueryData(backofficeQueryKeys.licenses(doctorId), answered);
			void refreshStaffDoctor(client, doctorId);
			toasts?.show({ message: m.backoffice_licenses_revoked({}, { locale: options.locale() }) });
		},
		onError: async (error: unknown, { id, doctorId }) => {
			const refused = readStaffLicensesFailure(error);
			const why = staffLicensesFailureText(refused, options.locale());
			if (!['conflict', 'gone', 'unknown'].includes(refused.kind)) {
				failure = why;
				return;
			}
			void refreshStaffDoctor(client, doctorId);
			const { data } = await query.refetch();
			if (askingId !== id) return;
			// Said once it is read: until then the button waits, so a second press never meets the first one's reading.
			failure = why;
			if (!data) return;
			const groups = STAFF_LICENSE_CATEGORIES.map((entry) => staffLicenseGroups(data[entry]));
			const stands = groups.flatMap(({ running, waiting }) => [...running, ...waiting]);
			if (stands.some((license) => license.id === id)) return;
			// Taken back all the same — by this very press when its answer was lost: it is said as done, not as a refusal.
			const taken = groups.flatMap(({ older }) => older).find((license) => license.id === id);
			if (taken?.state === 'revoked' && !taken.replaced) {
				askingId = null;
				toasts?.show({
					message: m.backoffice_licenses_revoked({}, { locale: options.locale() })
				});
				return;
			}
			closed(why);
		}
	}));

	return {
		get state() {
			return staffPartState(read);
		},
		get licenses() {
			return licenses;
		},
		get now() {
			return now;
		},
		/** «Αλλαγή λήξης» and «Ανάκληση» exist for whoever may press them. */
		get mayRevoke() {
			return mayRevoke;
		},
		/** The window that asks is open. */
		get asking() {
			return asked !== null;
		},
		/** What it asks and what follows. */
		get words() {
			return words;
		},
		get failure() {
			return failure;
		},
		get revoking() {
			return writing;
		},
		ask(licenseId: string) {
			failure = null;
			askingId = licenseId;
		},
		dismiss() {
			if (!writing) askingId = null;
		},
		/** One press, one write. */
		revoke(reason: string) {
			if (writing || !asked || !askingId) return;
			writing = true;
			failure = null;
			revoke.mutate({ id: askingId, reason, doctorId: options.doctorId() });
		},
		retry() {
			void query.refetch();
		}
	};
}

export type Licenses = ReturnType<typeof useLicenses>;
