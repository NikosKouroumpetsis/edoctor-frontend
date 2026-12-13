import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { readTillOffice } from '$shared/storage/till-office-storage';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { tillBranchesQuery } from '$modules/till/api/branches';
import {
	saveTillDeliveryWays,
	sendTillDeliveryTest,
	tillDeliveryPreviewQuery,
	tillDeliverySettingsQuery
} from '$modules/till/api/delivery-settings';
import { readTillDeliveryFailure } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	isTillDeliveryPrintOnly,
	isTillDeliverySmsSpent,
	tillDeliveryShownTab,
	tillDeliverySmsUnitsLine,
	tillDeliverySwitchLine,
	tillDeliveryTabs,
	tillDeliveryTestLine,
	tillDeliveryUnitsLine,
	type TillDeliveryWay
} from '$modules/till/lib/delivery';
import { tillDevicesOfficeOf } from '$modules/till/lib/devices';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import type { TillDeliveryLinks, TillDeliveryView } from '../types';

// 🔴 U-169: the address of a test is the server's masked one alone; an answer without a mask is never shown — this instead.
const UNSHOWN_ADDRESS = '•••';

/**
 * Wave 6.3 · screen 128 «Αποστολή με email και SMS» (U-304; D-W63-50 … 58; `review/wave6/print.js` `sendBody`, `actSend`,
 * `mailPreview`, `smsPreview`): the doctor's two ways for every office, and what the patient gets.
 * - ONE read of the doctor's settings (D-W63-50): the two switches, who sends the SMS and — only when eDoctor does — the
 *   units left (the page's one source of them; nothing composed from 93). Nothing is written on opening.
 * - The office whose latest receipt the preview shows and the test carries: this browser's till office (96's memory),
 *   else 102's first with a till; none with a till — no preview and no test (the switches are the doctor's).
 * - A switch writes at once (D-W63-51: ONE `PATCH` of the open ways, never PRINT) ⇒ «Αποθηκεύτηκε.»; the settings, the
 *   preview and the receipts of «Πληρωμή» (D-W63-52) are read again. «Δοκιμή στο email σας» (D-W63-55): ONE `POST`, the
 *   address ONLY as the server masked it, «σήμερα {ώρα}» the device's clock; an account without an email ⇒ «Ο λογαριασμός
 *   σας δεν έχει email.» with its page; too many ⇒ the till's words of a bound.
 * - «Τι παίρνει ο ασθενής» (D-W63-56): the open ways' tabs, the email and the SMS from the server's data.
 * - 🔴 D-W61-11: an ended licence writes nothing and has no test; the preview still works.
 */
export function useTillDelivery(options: {
	locale: () => SupportedLocale;
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	readOnly: () => boolean;
	links: () => TillDeliveryLinks;
	onRetryPlaces: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	// The office this browser's till works in (96's), read once, in the browser.
	const deviceOffice = readTillOffice();

	const settingsRead = createQuery(() => ({ ...tillDeliverySettingsQuery(), enabled: browser }));
	const branchesRead = createQuery(() => ({ ...tillBranchesQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const reads = $derived({
		settings: { data: settingsRead.data, isError: settingsRead.isError, error: settingsRead.error },
		branches: { data: branchesRead.data, isError: branchesRead.isError, error: branchesRead.error }
	});
	const offices = $derived.by(() => {
		const places = options.places();
		return places && reads.branches.data ? joinTillOffices(places, reads.branches.data) : null;
	});
	// The office of the preview and of the test — one with a till (`null`: none has one).
	const office = $derived.by(() => {
		const picked = offices ? tillDevicesOfficeOf(null, deviceOffice, offices) : null;
		return picked?.branch ? picked : null;
	});

	// 🔴 D-W63-51: a switch shows what was asked while its write is on its way (the 125's way).
	let asked = $state<{ email?: boolean; sms?: boolean }>({});
	const settings = $derived(reads.settings.data ?? null);
	const ways = $derived({
		email: asked.email ?? settings?.email ?? false,
		sms: asked.sms ?? settings?.sms ?? false
	});
	const smsSender = $derived(settings?.smsSender ?? 'PROVIDER');

	let chosen = $state<TillDeliveryWay>('email');
	const tab = $derived(tillDeliveryShownTab(chosen, ways));
	// The preview is read while a way of it shows data: the email, or an SMS that eDoctor sends.
	const previewWanted = $derived(ways.email || (ways.sms && smsSender === 'PLATFORM'));
	const previewRead = createQuery(() => ({
		...tillDeliveryPreviewQuery(office?.id ?? ''),
		enabled: browser && office !== null && previewWanted
	}));
	const preview = $derived({
		data: previewRead.data,
		isError: previewRead.isError,
		isSuccess: previewRead.isSuccess,
		error: previewRead.error
	});

	const view = $derived.by((): TillDeliveryView => {
		if (options.placesFailed()) return 'failed';
		if (reads.branches.data === undefined && reads.branches.isError) return 'failed';
		if (reads.settings.data === undefined && reads.settings.isError) return 'failed';
		if (reads.settings.data === null) return 'failed';
		if (!offices || reads.settings.data === undefined) return 'loading';
		return 'ready';
	});

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [reads.settings.error, reads.branches.error, preview.error].find(
			(entry) => entry instanceof ApiError && entry.status === 401
		);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let sentTo = $state<string | null>(null);
	let sentAt = $state<number | null>(null);
	let noEmail = $state(false);

	const switcher = createMutation<void, unknown, { email: boolean; sms: boolean }>(() => ({
		networkMode: 'always' as const,
		mutationFn: (next) => saveTillDeliveryWays(next)
	}));
	const tester = createMutation<string | null, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (officeId) => sendTillDeliveryTest(officeId)
	}));

	const writing = $derived(switcher.isPending || tester.isPending);
	const busy = $derived(writing || options.readOnly() || settings === null);
	const words = () => ({ locale: options.locale() });
	const say = (message: string) => toasts?.show({ message });

	/**
	 * What a switch makes old: the settings and the preview of 128, and the receipts of «Πληρωμή» (their open ways,
	 * D-W63-52).
	 */
	async function refresh() {
		await Promise.all([
			client.invalidateQueries({ queryKey: tillQueryKeys.delivery() }),
			client.invalidateQueries({ queryKey: tillQueryKeys.sale() })
		]);
	}

	/** A refused write — the session's ends it; too many says its bound; anything else says it was not done. */
	function refuse(error: unknown): void {
		const reason = readTillDeliveryFailure(error);
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		say(
			tillWriteFailureText(reason === 'rate-limited' ? 'rate-limited' : 'unknown', options.locale())
		);
	}

	const previewFailed = $derived.by(() => {
		if (!previewWanted || office === null) return false;
		const answer = preview.data;
		if (preview.isError && answer === undefined) return true;
		if (!preview.isSuccess || answer === undefined) return false;
		if (answer === null) return true;
		if (tab === 'email') return answer.email === null;
		return tab === 'sms' && smsSender === 'PLATFORM' && answer.sms.text === null;
	});

	return {
		get view() {
			return view;
		},
		/** The office whose latest receipt the preview shows (`null`: none of the doctor's has a till). */
		get office() {
			return office;
		},
		get readOnly() {
			return options.readOnly();
		},
		get busy() {
			return busy;
		},
		/** 🔴 D-W63-51: the two switches as they stand (what was asked while its write is on its way). */
		get ways() {
			return ways;
		},
		/** 🔴 D-W63-51: the line under a switch — what it means now. */
		line(way: TillDeliveryWay) {
			return tillDeliverySwitchLine(way, ways[way], smsSender, options.locale());
		},
		/** 🔴 D-W63-51 «Μόνο τυπωμένη»: Email and SMS both off. */
		get printOnly() {
			return isTillDeliveryPrintOnly(ways);
		},
		/** 🔴 D-W63-50: who sends the SMS, as the server says it (the page's one read). */
		get smsSender() {
			return smsSender;
		},
		/** 🔴 D-W63-50 «Τελείωσαν τα SMS». */
		get smsSpent() {
			return settings !== null && isTillDeliverySmsSpent({ ...settings, sms: ways.sms });
		},
		/** 🔴 D-W63-57: «Υπόλοιπο: {ν} SMS · …» (`''` without a count). */
		get unitsLine() {
			return tillDeliveryUnitsLine(settings?.unitsLeft ?? null, options.locale());
		},
		/** 🔴 D-W63-53: «{επωνυμία} μέσω eDoctor», the email's own sender (`null` while it is read, or not read). */
		get fromName() {
			return preview.data?.email?.fromName ?? null;
		},
		/** 🔴 D-W63-55: the test is the doctor's while the licence lasts and an office with a till names its sample. */
		get testShown() {
			return !options.readOnly() && office !== null && ways.email;
		},
		get testing() {
			return tester.isPending;
		},
		/** 🔴 D-W63-55: «Στάλθηκε δοκιμή στο {κρυμμένο}, σήμερα {ώρα}.» after a test (`null` none yet). */
		get testLine() {
			return sentTo && sentAt ? tillDeliveryTestLine(sentTo, sentAt, options.locale()) : null;
		},
		/** 🔴 D-W63-55: the account has no email (the last test said so). */
		get noEmail() {
			return noEmail;
		},
		/** 🔴 D-W63-58: the preview's tabs — the open ways alone. */
		get tabs() {
			return tillDeliveryTabs(ways, options.locale());
		},
		get tab() {
			return tab;
		},
		/** 🔴 D-W63-56: the email of the office's latest receipt (`null` while read, or none). */
		get mail() {
			return preview.data?.email ?? null;
		},
		/** 🔴 D-W63-56: the SMS eDoctor sends (`null` while read, none, or the provider's). */
		get smsText() {
			return smsSender === 'PLATFORM' ? (preview.data?.sms.text ?? null) : null;
		},
		/** 🔴 D-W63-56: «Περίπου {ν} μονάδες: …» (`''` without a count). */
		get smsUnitsLine() {
			return tillDeliverySmsUnitsLine(preview.data?.sms.units ?? null, options.locale());
		},
		/** The preview's read without an answer, or an answer without what its tab shows. */
		get previewFailed() {
			return previewFailed;
		},
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (reads.branches.isError) void branchesRead.refetch();
			if (reads.settings.isError || reads.settings.data === null) void settingsRead.refetch();
		},
		retryPreview() {
			void previewRead.refetch();
		},
		/** 🔴 D-W63-58: «Email» / «SMS» of the preview. */
		pickTab(next: TillDeliveryWay) {
			chosen = next;
		},
		/**
		 * 🔴 D-W63-51 (`print.js` `y-dsw`): a switch — ONE `PATCH` of the open ways ⇒ «Αποθηκεύτηκε.»; refused, it goes back to
		 * what the server holds.
		 */
		async toggle(way: TillDeliveryWay, next: boolean) {
			if (busy) return;
			const target = { ...ways, [way]: next };
			asked = { ...asked, [way]: next };
			try {
				await switcher.mutateAsync(target);
			} catch (error) {
				asked = {};
				refuse(error);
				await refresh();
				return;
			}
			await refresh();
			asked = {};
			say(m.doctor_photos_saved({}, words()));
		},
		/**
		 * 🔴 D-W63-55 (`print.js` `y-dtest`): «Δοκιμή στο email σας» — ONE test ⇒ «Στάλθηκε δοκιμή στο {κρυμμένο}.» and its line;
		 * an account without an email ⇒ its note and its page.
		 */
		async test() {
			if (writing || options.readOnly() || !office) return;
			noEmail = false;
			let address: string;
			try {
				address = (await tester.mutateAsync(office.id)) ?? UNSHOWN_ADDRESS;
			} catch (error) {
				if (readTillDeliveryFailure(error) === 'no-email') {
					noEmail = true;
					return;
				}
				refuse(error);
				return;
			}
			sentTo = address;
			sentAt = Date.now();
			say(m.till_delivery_test_sent({ email: address }, words()));
		}
	};
}

export type TillDeliveryPage = ReturnType<typeof useTillDelivery>;
