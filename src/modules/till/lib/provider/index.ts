import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { Validators } from '$shared/lib/form';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import type { TillLiveArea, TillLiveFailure } from '$modules/till/api/failure';
import type {
	TillProviderChange,
	TillProviderFacts,
	TillProviderInput
} from '$modules/till/api/provider';
import type {
	TillRegistryChange,
	TillRegistryFacts,
	TillRegistryInput
} from '$modules/till/api/registry';
import { TILL_ACCOUNT_FIELD_MAX_LENGTH } from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';

/*
 * Wave 6.1 · screen 101 «Σύνδεση με τον πάροχο» (U-257, U-255; D-W61-40, 42, 4D … 4M): the page's rules — pure, no runes.
 * The server's words never show (U-65.6): only its codes, read against closed lists. A secret is never anywhere here but
 * in the values a form hands in for one decision.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W61-42: the three states of the provider — none, connected (its check accepted), dropped (refused). */
export type TillProviderState = 'none' | 'connected' | 'dropped';

export function tillProviderState(provider: TillProviderFacts | null): TillProviderState {
	if (!provider) return 'none';
	return provider.verified ? 'connected' : 'dropped';
}

/**
 * 🔴 D-W61-4M ({πότε}): «σήμερα, 09:12», «χθες, 18:05», «14 Νοεμβρίου, 08:40», another year «14 Νοεμβρίου 2025, 08:40» —
 * screen 92's `doctorCalendarWhen` way (its words, the platform's zone, D-118; an instant a wrong clock puts ahead reads
 * as today), plus the year; `''` for no instant. The till's own: a module never imports another (D-W61-03).
 * `dated`: always the day itself («Στον έλεγχο της 28 Νοεμβρίου, 10:23», never «της σήμερα»).
 */
export function tillWhen(instant: string, now: number, locale: Locale, dated = false): string {
	const at = Date.parse(instant);
	if (!Number.isFinite(at) || !Number.isFinite(now)) return '';
	const day = zonedDay(at, PLATFORM_TIME_ZONE);
	const parts = readZonedParts(at, PLATFORM_TIME_ZONE);
	const time = formatClock(parts.hour * 60 + parts.minute) ?? '';
	const options = { locale };
	if (!dated && day >= zonedDay(now, PLATFORM_TIME_ZONE)) {
		return m.doctor_calendar_sync_when_today({ time }, options);
	}
	if (!dated && day === zonedDay(now, PLATFORM_TIME_ZONE, -1)) {
		return m.doctor_calendar_sync_when_yesterday({ time }, options);
	}
	const sameYear = parts.year === readZonedParts(now, PLATFORM_TIME_ZONE).year;
	const date = formatCalendarDay(
		day,
		locale,
		sameYear
			? { day: 'numeric', month: 'long' }
			: { day: 'numeric', month: 'long', year: 'numeric' }
	);
	return m.doctor_calendar_sync_when_date({ date: date ?? '', time }, options);
}

/** The status card of the page: its tone, its glyph, its sentence and its line (`pvHub`'s `status`). */
export type TillProviderStatus = { state: TillProviderState; title: string; line: string };

/**
 * 🔴 D-W61-42 · D-W61-4M: connected — «Ο πάροχος είναι συνδεδεμένος», «Τελευταίος έλεγχος: {πότε}.»; dropped — «Η σύνδεση
 * με τον πάροχο έπεσε», «Στον έλεγχο της {πότε} …» (the refusal's time, else the row's last change, an old refusal);
 * none — «Δεν έχετε συνδέσει πάροχο» and what it means.
 */
export function tillProviderStatus(
	provider: TillProviderFacts | null,
	now: number,
	locale: Locale
): TillProviderStatus {
	const options = { locale };
	const state = tillProviderState(provider);
	if (!provider || state === 'none') {
		return {
			state: 'none',
			title: m.till_provider_none({}, options),
			line: m.till_provider_none_body({}, options)
		};
	}
	if (state === 'connected') {
		const at = provider.checkedAt ?? provider.changedAt;
		return {
			state,
			title: m.till_provider_connected({}, options),
			line: m.till_provider_last_check({ when: at ? tillWhen(at, now, locale) : '' }, options)
		};
	}
	const at = provider.refusedAt ?? provider.changedAt;
	return {
		state,
		title: m.till_provider_dropped({}, options),
		line: m.till_provider_dropped_body({ when: at ? tillWhen(at, now, locale, true) : '' }, options)
	};
}

/** «Στοιχεία σύνδεσης»'s second line: the masked email (and «· χρήστης API …»), or «Δεν έχουν οριστεί». */
export function tillConnectionRowLine(provider: TillProviderFacts | null, locale: Locale): string {
	const options = { locale };
	if (!provider) return m.till_provider_not_set({}, options);
	return provider.apiAccount
		? m.till_provider_connection_line(
				{ email: provider.account, name: provider.apiAccount },
				options
			)
		: provider.account;
}

/** «Κωδικοί μητρώου ΑΑΔΕ»'s second line: the masked user name and what the codes do, or «… · προαιρετικοί». */
export function tillRegistryRowLine(registry: TillRegistryFacts | null, locale: Locale): string {
	const options = { locale };
	return registry
		? m.till_provider_registry_line({ name: registry.account }, options)
		: m.till_provider_registry_not_set({}, options);
}

// U-65.6 · D-W61-49: the server refuses a control character in every field of the two accounts.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001F\u007F]/gu;

/** 🔴 D-W61-49: a field of the two accounts as typed — no control character, 255 at most (a pasted tab never reaches it). */
export function tillAccountTyped(raw: string): string {
	return raw.replace(CONTROL, '').slice(0, TILL_ACCOUNT_FIELD_MAX_LENGTH);
}

/**
 * 🔴 D-W61-40 · D-W61-4F: a NAME as typed (an email, a user name) — trimmed; `''` nothing typed, and the masked form the
 * page shows as its placeholder counts as nothing typed: the mask is never sent back as a new value.
 */
function typedName(value: string, masked: string | null): string {
	const read = value.trim();
	return read && read !== masked ? read : '';
}

const isEmail = (value: string) => value !== '' && Validators.email(value) === null;

/** What «Στοιχεία σύνδεσης» holds while it is open — every field empty at first (D-W61-4F), the switch as stored. */
export type TillConnectionValues = {
	account: string;
	password: string;
	key: string;
	api: boolean;
	apiAccount: string;
	apiCode: string;
};

/** 🔴 D-W61-4F: no field starts with a value; «Έχω και χρήστη API» starts open when an API user is stored. */
export function tillConnectionStart(saved: TillProviderFacts | null): TillConnectionValues {
	return {
		account: '',
		password: '',
		key: '',
		api: saved?.apiAccount != null,
		apiAccount: '',
		apiCode: ''
	};
}

/**
 * 🔴 D-W61-4F «Πότε ανάβει το κουμπί»: the first connection — a valid email, the password and the key (and with the switch
 * open both of the API's); a change — at least one change, the email valid when one was typed, and with a switch that
 * just OPENED both of the API's. Turning the switch off is a change (it removes the API user).
 */
export function isTillConnectionReady(
	saved: TillProviderFacts | null,
	values: TillConnectionValues
): boolean {
	const account = typedName(values.account, saved?.account ?? null);
	const apiAccount = typedName(values.apiAccount, saved?.apiAccount ?? null);
	const apiWhole = apiAccount !== '' && values.apiCode !== '';
	if (!saved) {
		return (
			isEmail(account) && values.password !== '' && values.key !== '' && (!values.api || apiWhole)
		);
	}
	if (account !== '' && !isEmail(account)) return false;
	const stored = saved.apiAccount !== null;
	const opened = values.api && !stored;
	if (opened && !apiWhole) return false;
	return (
		account !== '' ||
		values.password !== '' ||
		values.key !== '' ||
		values.api !== stored ||
		(values.api && (apiAccount !== '' || values.apiCode !== ''))
	);
}

/** «Έλεγχος και αποθήκευση»: the first connection whole, or a change of what was typed. */
export type TillConnectionPlan =
	| { kind: 'create'; input: TillProviderInput }
	| { kind: 'update'; change: TillProviderChange };

/**
 * 🔴 D-W61-4F «τι στέλνει κάθε εγγραφή»: ONLY what was typed — never the masked value, never an empty field; the switch
 * turned off sends `apiUserName: null` with `apiLoginCode: null`. `null` while the button is off.
 */
export function tillConnectionPlan(
	saved: TillProviderFacts | null,
	values: TillConnectionValues
): TillConnectionPlan | null {
	if (!isTillConnectionReady(saved, values)) return null;
	const account = typedName(values.account, saved?.account ?? null);
	const apiAccount = typedName(values.apiAccount, saved?.apiAccount ?? null);
	if (!saved) {
		return {
			kind: 'create',
			input: {
				account,
				password: values.password,
				key: values.key,
				api: values.api ? { account: apiAccount, code: values.apiCode } : null
			}
		};
	}
	const api: TillProviderChange = values.api
		? {
				...(apiAccount ? { apiAccount } : {}),
				...(values.apiCode ? { apiCode: values.apiCode } : {})
			}
		: saved.apiAccount !== null
			? { apiAccount: null, apiCode: null }
			: {};
	return {
		kind: 'update',
		change: {
			...(account ? { account } : {}),
			...(values.password ? { password: values.password } : {}),
			...(values.key ? { key: values.key } : {}),
			...api
		}
	};
}

/** What «Κωδικοί μητρώου ΑΑΔΕ» holds while it is open — both empty at first (D-W61-4F). */
export type TillRegistryValues = { account: string; password: string };

export const TILL_REGISTRY_START: TillRegistryValues = Object.freeze({ account: '', password: '' });

/** 🔴 D-W61-4F: the first time both; a change at least one (the masked name typed back is nothing typed). */
export function isTillRegistryReady(
	saved: TillRegistryFacts | null,
	values: TillRegistryValues
): boolean {
	const account = typedName(values.account, saved?.account ?? null);
	return saved
		? account !== '' || values.password !== ''
		: account !== '' && values.password !== '';
}

/** «Έλεγχος και αποθήκευση» of the registry's codes: both the first time, else only what was typed. */
export type TillRegistryPlan =
	| { kind: 'create'; input: TillRegistryInput }
	| { kind: 'update'; change: TillRegistryChange };

export function tillRegistryPlan(
	saved: TillRegistryFacts | null,
	values: TillRegistryValues
): TillRegistryPlan | null {
	if (!isTillRegistryReady(saved, values)) return null;
	const account = typedName(values.account, saved?.account ?? null);
	if (!saved) return { kind: 'create', input: { account, password: values.password } };
	return {
		kind: 'update',
		change: {
			...(account ? { account } : {}),
			...(values.password ? { password: values.password } : {})
		}
	};
}

/**
 * 🔴 D-W61-4G: a refused live write in the page's words — «δεν δέχεται / δεν δέχτηκε» with its second sentence by whether
 * details were stored («Τα προηγούμενα μένουν όπως ήταν.» / «Ελέγξτε τα και δοκιμάστε ξανά.»), «δεν απαντά», and the till's
 * settings' common words for anything else (too many writes; «Η αλλαγή δεν αποθηκεύτηκε…»).
 */
export function tillLiveFailureText(
	failure: Exclude<TillLiveFailure, 'session' | 'api-pair'>,
	area: TillLiveArea,
	stored: boolean,
	locale: Locale
): string {
	const options = { locale };
	if (failure === 'refused') {
		if (area === 'provider') {
			return stored
				? m.till_provider_refused_kept({}, options)
				: m.till_provider_refused({}, options);
		}
		return stored
			? m.till_registry_refused_kept({}, options)
			: m.till_registry_refused({}, options);
	}
	if (failure === 'down') {
		return area === 'provider'
			? m.till_provider_down({}, options)
			: m.till_registry_down({}, options);
	}
	return tillWriteFailureText(failure === 'rate-limited' ? 'rate-limited' : 'unknown', locale);
}
