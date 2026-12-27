import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { m } from '$paraglide/messages.js';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { refreshStaffDoctor } from '$modules/backoffice/api/doctors';
import {
	readStaffPackagesFailure,
	revokeStaffSmsPackage,
	staffSmsPackagesQuery
} from '$modules/backoffice/api/packages';
import { staffPartState } from '$modules/backoffice/lib/licenses';
import {
	buildStaffSmsBalance,
	buildStaffSmsPackageRow,
	staffPackagesFailureText,
	staffPackageRevokeEffects,
	staffSmsPackageState
} from '$modules/backoffice/lib/packages';
import { canRevoke } from '$modules/backoffice/lib/rights';

/**
 * Wave 7.2 · screen 148: the doctor's SMS packages with the balance they add up to, and the one write of the page,
 * «Ανάκληση» — asked with its reason and with what is lost. The window names the package by its id alone.
 * - done ⇒ the packages, their lines, the card and the history are read again; the toast.
 * - somebody else was first, or it is gone ⇒ read again; a package with nothing left to take back closes the window, which
 *   says why in passing. Anything else ⇒ its words in the window, the reason stays.
 */
export function usePackages(options: { doctorId: () => string; locale: () => SupportedLocale }) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	const query = createQuery(() => ({
		...staffSmsPackagesQuery(options.doctorId()),
		enabled: browser
	}));
	const read = $derived({
		data: query.data,
		error: query.error,
		isError: query.isError,
		updatedAt: query.dataUpdatedAt
	});
	const packages = $derived(read.data ?? []);
	// The balance counts what gives SMS NOW, on the server's clock, counted again with every answer.
	const now = $derived.by(() => (read.updatedAt >= 0 ? readServerNow() : 0));
	const mayRevoke = $derived(canRevoke(session?.staff?.role));
	const rows = $derived(
		packages.map((entry) => buildStaffSmsPackageRow(entry, now, options.locale()))
	);

	let askingId = $state<string | null>(null);
	let failure = $state<string | null>(null);
	let writing = $state(false);
	const asking = $derived(mayRevoke && rows.some((row) => row.id === askingId && row.revocable));
	// The window keeps its words while it closes.
	let body = $state('');
	$effect.pre(() => {
		if (asking && askingId) {
			body = staffPackageRevokeEffects(packages, askingId, now, options.locale());
		}
	});

	const revoke = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ id, reason }: { id: string; reason: string; doctorId: string }) =>
			revokeStaffSmsPackage(id, reason),
		onSettled: () => {
			writing = false;
		},
		onSuccess: (_answer, { doctorId }) => {
			askingId = null;
			void refreshStaffDoctor(client, doctorId);
			toasts?.show({ message: m.backoffice_packages_revoked({}, { locale: options.locale() }) });
		},
		onError: async (error: unknown, { id, doctorId }) => {
			const refused = readStaffPackagesFailure(error);
			const why = staffPackagesFailureText(refused, options.locale());
			if (refused !== 'conflict' && refused !== 'gone' && refused !== 'unknown') {
				failure = why;
				return;
			}
			void refreshStaffDoctor(client, doctorId);
			const { data } = await query.refetch();
			if (askingId !== id) return;
			// Said once it is read: until then the button waits, so a second press never meets the first one's reading.
			failure = why;
			if (!data) return;
			const entry = data.find((item) => item.id === id);
			if (entry && staffSmsPackageState(entry, readServerNow()) === 'active') return;
			askingId = null;
			// Taken back all the same — by this very press when its answer was lost: it is said as done, not as a refusal.
			if (entry?.revokedAt) {
				toasts?.show({
					message: m.backoffice_packages_revoked({}, { locale: options.locale() })
				});
			} else if (why) {
				toasts?.show({ message: why, tone: 'danger' });
			}
		}
	}));

	return {
		get state() {
			return staffPartState(read);
		},
		get rows() {
			return rows;
		},
		get balance() {
			return buildStaffSmsBalance(packages, now, options.locale());
		},
		/** «Ανάκληση» exists for whoever may press it. */
		get mayRevoke() {
			return mayRevoke;
		},
		get asking() {
			return asking;
		},
		get body() {
			return body;
		},
		get failure() {
			return failure;
		},
		get revoking() {
			return writing;
		},
		ask(packageId: string) {
			failure = null;
			askingId = packageId;
		},
		dismiss() {
			if (!writing) askingId = null;
		},
		/** One press, one write. */
		revoke(reason: string) {
			if (writing || !asking || !askingId) return;
			writing = true;
			failure = null;
			revoke.mutate({ id: askingId, reason, doctorId: options.doctorId() });
		},
		retry() {
			void query.refetch();
		}
	};
}

export type Packages = ReturnType<typeof usePackages>;
