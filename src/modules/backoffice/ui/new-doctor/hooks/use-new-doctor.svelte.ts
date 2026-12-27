import { createMutation, useQueryClient } from '@tanstack/svelte-query';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { refreshStaffDoctor } from '$modules/backoffice/api/doctors';
import {
	lookUpStaffRegistration,
	readStaffRegistrationFailure,
	startStaffRegistration
} from '$modules/backoffice/api/registrations';
import {
	staffLookupFailureWords,
	staffStartFailureWords
} from '$modules/backoffice/lib/registrations';

/**
 * Screen 150, its start: whose account an email or a mobile is, and the sign-up that begins on it. 🔴 The words typed live
 * in this memory and in the body of a request, never in an address. The answer is of the words it was asked for: typing
 * again takes it away, so «Έναρξη» can never be pressed for somebody else.
 */
export function useNewDoctor(options: {
	locale: () => SupportedLocale;
	readIdentifier: (typed: string) => string | null;
	onStarted: (doctorId: string) => void;
}) {
	const client = useQueryClient();
	let typed = $state('');
	let error = $state<string | null>(null);
	let failure = $state<string | null>(null);
	let busy = false;

	const lookup = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: lookUpStaffRegistration
	}));
	// The new doctor's id comes from a second lookup of the same words: the start answers only the sign-up's progress.
	const starter = createMutation(() => ({
		networkMode: 'always' as const,
		mutationFn: async (of: { tenantUserId: string; identifier: string }) => {
			await startStaffRegistration(of.tenantUserId);
			return (await lookUpStaffRegistration(of.identifier))?.doctorId ?? null;
		}
	}));

	/** One request at a time, however many times it is pressed. */
	async function alone(run: () => Promise<void>) {
		if (busy) return;
		busy = true;
		failure = null;
		try {
			await run();
		} finally {
			busy = false;
		}
	}

	return {
		get typed() {
			return typed;
		},
		type(next: string) {
			typed = next;
			error = null;
			failure = null;
			lookup.reset();
		},
		/** The account of the words, once it was found. */
		get found() {
			return lookup.data ?? null;
		},
		get looking() {
			return lookup.isPending;
		},
		get starting() {
			return starter.isPending;
		},
		/** What is wrong with the words, said under their field. */
		get error() {
			return error;
		},
		/** What the start was refused for, said beside its button. */
		get failure() {
			return failure;
		},
		find: () =>
			alone(async () => {
				const identifier = options.readIdentifier(typed);
				if (!identifier) {
					error = m.backoffice_new_doctor_invalid({}, { locale: options.locale() });
					return;
				}
				error = null;
				try {
					if (await lookup.mutateAsync(identifier)) return;
					error = staffLookupFailureWords('unknown', options.locale());
				} catch (refusal) {
					error = staffLookupFailureWords(readStaffRegistrationFailure(refusal), options.locale());
				}
			}),
		start: () =>
			alone(async () => {
				const account = lookup.data;
				const identifier = options.readIdentifier(typed);
				if (!account || !identifier) return;
				try {
					const doctorId = await starter.mutateAsync({
						tenantUserId: account.tenantUserId,
						identifier
					});
					if (!doctorId) {
						failure = staffStartFailureWords('unknown', options.locale());
						return;
					}
					void refreshStaffDoctor(client, doctorId);
					options.onStarted(doctorId);
				} catch (refusal) {
					failure = staffStartFailureWords(readStaffRegistrationFailure(refusal), options.locale());
				}
			})
	};
}

export type NewDoctor = ReturnType<typeof useNewDoctor>;
