<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import {
		DoctorStanding,
		setDoctorStanding,
		type DoctorStandingKind
	} from '$shared/state/doctor-standing';
	import {
		Session,
		setSession,
		type SessionMember,
		type SessionStatus
	} from '$shared/state/session';
	import { setToasts, Toaster, ToastState } from '$shared/ui/molecules/toast';
	import type { PersonalRowId } from '$modules/profile/types';
	import type { PersonalPorts } from '../types';
	import Personal from './index.svelte';

	let {
		member,
		ports,
		client,
		locale = 'el',
		offline = false,
		doctor,
		open = null,
		onDone,
		onReady
	}: {
		/** Who the session names: the names and the SERVER's masks. */
		member: SessionMember;
		ports: PersonalPorts;
		/** The page's client, so a spec can read what its cache keeps. */
		client: QueryClient;
		locale?: SupportedLocale;
		offline?: boolean;
		/**
		 * The account's doctor standing as the site's root gives it (D-W52-50): its kind and whether the first licence
		 * locked the name; `known: false` while the server has not answered. None: the page stands without a standing.
		 */
		doctor?: {
			kind?: DoctorStandingKind;
			nameLocked?: boolean;
			known?: boolean;
			/** What this device remembered before the answer (D-W51-19); none by default. */
			hint?: DoctorStandingKind;
			/** The standing's read got no answer (an outage). */
			failed?: boolean;
		};
		/** 🔴 D-W53-92: the row the page opens with (from the doctor's «Ρυθμίσεις κρατήσεων»). */
		open?: PersonalRowId | null;
		/** A row's change kept: the page that sent the person here may take them back. */
		onDone?: (row: PersonalRowId) => void;
		onReady?: (handle: {
			session: Session;
			status: () => SessionStatus;
			/** The session's read answers again (what a refresh brings back). */
			answer: (next: SessionMember) => void;
			/** The standing's read answers: the name is locked, or open. */
			lockName: (locked: boolean) => void;
			/** How often the page asked for the standing again. */
			standingRetries: () => number;
		}) => void;
	} = $props();

	let current = $state<SessionMember>(untrack(() => member));
	let status = $state<SessionStatus>('member');
	const session = new Session({
		status: () => status,
		member: () => (status === 'member' ? current : null),
		signOut: async () => {
			status = 'guest';
		},
		// What the site's host does at a write's `401` (`auth/ui/host`): nobody from this moment.
		expire: () => {
			status = 'guest';
		}
	});
	setSession(session);
	const toasts = setToasts(new ToastState());
	let nameLocked = $state(untrack(() => doctor?.nameLocked === true));
	let standingKnown = $state(untrack(() => doctor?.known !== false));
	let standingRetries = 0;
	untrack(() => {
		if (!doctor) return;
		const kind = doctor.kind ?? 'doctor';
		setDoctorStanding(
			new DoctorStanding({
				facts: () =>
					standingKnown
						? {
								kind,
								notice: null,
								lastMode: 'PATIENT',
								card: null,
								...(nameLocked ? { nameLocked } : {})
							}
						: undefined,
				hint: () => (doctor.hint ? { kind: doctor.hint, lastMode: 'DOCTOR' } : null),
				failed: () => doctor.failed === true,
				retry: () => {
					standingRetries += 1;
				},
				switchTo: async () => false
			})
		);
	});
	untrack(() =>
		onReady?.({
			session,
			status: () => status,
			answer: (next) => (current = next),
			lockName: (locked) => {
				standingKnown = true;
				nameLocked = locked;
			},
			standingRetries: () => standingRetries
		})
	);
</script>

<!-- Tests only: «Προσωπικά στοιχεία» under a session, a client and the frame's toast, as the site's root composes them.
     Like the shell, the page is drawn for a member alone. -->
<QueryClientProvider {client}>
	{#if session.isMember}
		<Personal {locale} {ports} {offline} {open} {onDone} />
	{/if}
	<Toaster {toasts} />
</QueryClientProvider>
