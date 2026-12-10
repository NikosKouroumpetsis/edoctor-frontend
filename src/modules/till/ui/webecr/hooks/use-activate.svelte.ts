import { untrack } from 'svelte';
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { readTillWebEcrActivationFailure } from '$modules/till/api/failure';
import { activateTillWebEcrTerminal, tillWebEcrTerminalQuery } from '$modules/till/api/webecr';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	tillWebEcrActivateEyebrow,
	tillWebEcrActivationNote,
	tillWebEcrCodeTyped
} from '$modules/till/lib/webecr';
import type { TillWebEcrLinks } from '../types';
import { refreshAfterWebEcrWrite } from './refresh';

/** Where Step 2 stands: its read on its way, one without an answer, or the form. */
export type TillWebEcrActivateView = 'loading' | 'failed' | 'form';

// The bank's answers the page keeps over the field until the next press (a code that is not valid goes under it).
type Answer = 'code' | 'not-found' | 'no-answer' | 'closed';

/**
 * Wave 6.2 · screen 122, Step 2 «Ενεργοποίηση» (U-292; D-W62-37, 39; D-129 Α5; `sale.js` `tmEcrPage` code, `q-tmecrgo`,
 * `q-tmecrback`): the code the terminal PRINTS, redeemed once.
 * - 🔴 D-W62-39: the code lives in these runes and in the `provision` request's body ONLY — a plain call, never a TanStack
 *   mutation (its cache keeps the variables), never a key, an address, a storage, a log, a toast or a message.
 * - «Ενεργοποίηση» ⇒ «Το τερματικό ενεργοποιήθηκε.» ⇒ the terminal's page. The bank's refusals in the page's words: a code
 *   that is not valid (under the field), «Η τράπεζα δεν βρίσκει τερματικό με TID …» (with «Διόρθωση στοιχείων»), «Η
 *   τράπεζα δεν απάντησε» (the code STAYS in the field: the next press goes on with it, D-129 Α5), «Η τράπεζα έχει κλειστό
 *   αυτό το τερματικό». Anything else a toast.
 * - «Αργότερα» ⇒ the terminal's page and «Το τερματικό περιμένει κωδικό ενεργοποίησης.»; nothing sent.
 * - Only while it waits: an activated terminal goes to its page, a gone one to 121.
 */
export function useTillWebEcrActivate(options: {
	locale: () => SupportedLocale;
	terminalId: () => string;
	officeId: () => string | null;
	/** Right after Step 1: «Βήμα 2 από 2 · …» over the title. */
	stepTwo: () => boolean;
	readOnly: () => boolean;
	links: () => TillWebEcrLinks;
	/** The page leaves (activated, «Αργότερα», gone): Step 1's mark goes with it. */
	onLeave?: () => void;
	onWrite?: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();

	const terminalRead = createQuery(() => ({
		...tillWebEcrTerminalQuery(options.terminalId()),
		enabled: browser
	}));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const terminal = $derived({
		data: terminalRead.data,
		error: terminalRead.error,
		isSuccess: terminalRead.isSuccess
	});
	const view = $derived.by((): TillWebEcrActivateView => {
		if (terminal.data) return 'form';
		return terminal.data === undefined && terminal.error ? 'failed' : 'loading';
	});

	let leaving = false;
	function leave(to: string) {
		if (leaving) return;
		leaving = true;
		options.onLeave?.();
		// The address, already resolved by the screen in the page's language.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(to, { replaceState: true });
	}
	// A terminal that is gone (121), or one activated elsewhere meanwhile (its page): nothing to activate here.
	$effect(() => {
		const gone =
			(terminal.error instanceof ApiError && terminal.error.status === 404) ||
			(terminal.isSuccess && terminal.data === null);
		const activated = terminal.data ? terminal.data.state !== 'waiting' : false;
		if (!gone && !activated) return;
		untrack(() => {
			const links = options.links();
			leave(
				gone
					? links.terminals(options.officeId())
					: links.terminal(options.terminalId(), options.officeId())
			);
		});
	});
	let ended: unknown = null;
	$effect(() => {
		const error = terminal.error;
		if (!(error instanceof ApiError) || error.status !== 401 || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let code = $state('');
	let tried = $state(false);
	let pending = $state(false);
	let answer = $state<Answer | null>(null);

	const missing = $derived(tried && code.trim() === '');

	/** A refusal that is not the bank's: the session ends it; too many says its bound; anything else the page's words. */
	async function refuseOther(reason: ReturnType<typeof readTillWebEcrActivationFailure>) {
		const locale = options.locale();
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'rate-limited') {
			toasts?.show({ message: tillWriteFailureText('rate-limited', locale) });
			return;
		}
		await refreshAfterWebEcrWrite(client, options.onWrite);
		const links = options.links();
		if (reason === 'activated') {
			leave(links.terminal(options.terminalId(), options.officeId()));
			return;
		}
		toasts?.show({ message: tillWriteFailureText('unknown', locale) });
		if (reason === 'gone') leave(links.terminals(options.officeId()));
	}

	return {
		get view() {
			return view;
		},
		get terminal() {
			return terminal.data ?? null;
		},
		/** «Βήμα 2 από 2 · {όνομα} · {τράπεζα} · TID {TID}» (or without the step). */
		get eyebrow() {
			return terminal.data
				? tillWebEcrActivateEyebrow(terminal.data, options.stepTwo(), options.locale())
				: '';
		},
		get code() {
			return code;
		},
		get pending() {
			return pending;
		},
		/** Under the field: «Γράψτε τον κωδικό …» or «Ο κωδικός δεν ισχύει. …» (`null` none). */
		get codeError() {
			const locale = { locale: options.locale() };
			if (missing) return m.till_webecr_code_required({}, locale);
			return answer === 'code' ? m.till_webecr_code_bad({}, locale) : null;
		},
		/** The bank's answer over the field (`null` none). */
		get note() {
			return terminal.data
				? tillWebEcrActivationNote(
						answer === 'code' ? null : answer,
						terminal.data.tid,
						options.locale()
					)
				: null;
		},
		retry() {
			void terminalRead.refetch();
		},
		/** The code as typed (no character of control, 128 at most); typing takes «δεν ισχύει» away. */
		type(raw: string) {
			if (pending || options.readOnly()) return;
			code = tillWebEcrCodeTyped(raw);
			if (answer === 'code') answer = null;
		},
		/** «Αργότερα» (and «‹»): the terminal's page, «Το τερματικό περιμένει κωδικό ενεργοποίησης.»; nothing sent. */
		later() {
			if (pending) return;
			code = '';
			toasts?.show({ message: m.till_webecr_waits_code({}, { locale: options.locale() }) });
			leave(options.links().terminal(options.terminalId(), options.officeId()));
		},
		/** 🔴 D-W62-39 «Ενεργοποίηση»: the code in the request's body only, then the terminal's page. */
		async activate() {
			if (pending || options.readOnly() || view !== 'form') return;
			tried = true;
			const written = code.trim();
			if (!written) return;
			pending = true;
			answer = null;
			try {
				await activateTillWebEcrTerminal(options.terminalId(), written);
			} catch (error) {
				pending = false;
				const reason = readTillWebEcrActivationFailure(error);
				if (
					reason === 'code' ||
					reason === 'not-found' ||
					reason === 'no-answer' ||
					reason === 'closed'
				) {
					answer = reason;
					return;
				}
				await refuseOther(reason);
				return;
			}
			code = '';
			tried = false;
			await refreshAfterWebEcrWrite(client, options.onWrite);
			pending = false;
			toasts?.show({ message: m.till_webecr_activated({}, { locale: options.locale() }) });
			leave(options.links().terminal(options.terminalId(), options.officeId()));
		}
	};
}

export type TillWebEcrActivate = ReturnType<typeof useTillWebEcrActivate>;
