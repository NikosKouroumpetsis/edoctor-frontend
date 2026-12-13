import { untrack } from 'svelte';
import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { m } from '$paraglide/messages.js';
import { ApiError } from '$shared/lib/http';
import { checkImageFile, measureImageFile, readAsDataUri, type ImageSize } from '$shared/lib/image';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import { readTillOffice } from '$shared/storage/till-office-storage';
import { getToastsOptional } from '$shared/ui/molecules/toast';
import { tillBranchesQuery } from '$modules/till/api/branches';
import {
	readTillLookFailure,
	readTillLookSmallWidth,
	type TillLookFailure
} from '$modules/till/api/failure';
import { tillIssuerQuery } from '$modules/till/api/issuer';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	copyTillLook,
	removeTillLookLogo,
	saveTillLookDesign,
	saveTillLookMessage,
	TILL_LOOK_NONE,
	tillLookA4Query,
	tillLookDesignQuery,
	tillLookOfficesQuery,
	tillLookRollQuery,
	uploadTillLookLogo,
	type TillLookCopyWhat,
	type TillLookStyle
} from '$modules/till/api/look';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillDevicesOfficeOf } from '$modules/till/lib/devices';
import {
	TILL_LOOK_LOGO_RULES,
	tillLookCopyLabel,
	tillLookCopyTargets,
	tillLookDesignChoices,
	tillLookLogoProblemWords,
	tillLookMessageCounter,
	tillLookMessageTyped,
	tillLookPaperLabel,
	tillLookPaperTabs,
	tillLookSuggestions,
	type TillLookLogoProblem,
	type TillLookPaper
} from '$modules/till/lib/look';
import { joinTillOffices, type TillOfficePlace } from '$modules/till/lib/offices';
import { tillSaleReceiptSheet } from '$modules/till/lib/sale-print';
import { tillSeriesOfficeChoices } from '$modules/till/lib/series';
import type { TillLookLinks, TillLookSheet, TillLookView } from '../types';

/**
 * Wave 6.3 · screen 127 «Εμφάνιση απόδειξης» (U-303; D-W63-40 … 47; `review/wave6/print.js` `lookBody`, `lkSheet`,
 * `actLook`): what the doctor may change of a receipt — ONE office's logo and message, and the A4 design of every office.
 * - The office is 124's choice (102's box with two tills or more): the one its address names, else this browser's till
 *   office (96's memory), else 102's first; an office without a till — 102's note, nothing read.
 * - Reads (nothing written on opening): the tills' print settings side by side (the office shown, and the others
 *   «Ίδιο … και στο ιατρείο …» compares it with), the two designs with the doctor's, and the preview of the paper shown —
 *   57 / 80 mm the server's picture (a `blob:` address, given back at each change and on leaving), A4 the web's own A4
 *   receipt from the server's print model (the closed page: «the same component»).
 * - Each control saves by itself: the logo dropped or chosen (its type, weight and width checked first; ONE `PUT` that tells
 *   its progress), «Αφαίρεση λογοτύπου» (U-255: the question first), the message in its window (empty is none), «Ίδιο … και
 *   στο ιατρείο …» (one copy), «Κλασική» / «Μοντέρνα» (one `PATCH`, then the A4 preview). After each write every read of
 *   the look is read again. Every refusal in the page's words, never the server's. 🔴 D-W61-11: an ended licence writes
 *   nothing (the preview still works).
 */
export function useTillLook(options: {
	locale: () => SupportedLocale;
	officeId: () => string | null;
	places: () => readonly TillOfficePlace[] | null;
	placesFailed: () => boolean;
	readOnly: () => boolean;
	links: () => TillLookLinks;
	onRetryPlaces: () => void;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const toasts = getToastsOptional();
	// The office this browser's till works in (96's), read once, in the browser.
	const deviceOffice = readTillOffice();

	const branchesRead = createQuery(() => ({ ...tillBranchesQuery(), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const branches = $derived({
		data: branchesRead.data,
		isError: branchesRead.isError,
		error: branchesRead.error
	});
	const offices = $derived.by(() => {
		const places = options.places();
		return places && branches.data ? joinTillOffices(places, branches.data) : null;
	});
	const office = $derived(
		offices ? tillDevicesOfficeOf(options.officeId(), deviceOffice, offices) : null
	);
	// The office whose look there is — one with a till; it is read only then.
	const tillOffice = $derived(office?.branch ? office : null);
	const officeId = $derived(tillOffice?.id ?? '');
	const tills = $derived((offices ?? []).filter((entry) => entry.branch !== null));
	const tillIds = $derived(tills.map((entry) => entry.id));

	const looksRead = createQuery(() => ({
		...tillLookOfficesQuery(tillIds),
		enabled: browser && tillOffice !== null
	}));
	const designRead = createQuery(() => ({
		...tillLookDesignQuery(),
		enabled: browser && tillOffice !== null
	}));
	// «Για ραντεβού: {τηλέφωνο}»: the office's till's phone, else the business's (the issuer's).
	const issuerRead = createQuery(() => ({
		...tillIssuerQuery(),
		enabled: browser && tillOffice !== null && !tillOffice.branch?.phone
	}));
	const reads = $derived({
		looks: { data: looksRead.data, isError: looksRead.isError, error: looksRead.error },
		design: { data: designRead.data, isError: designRead.isError, error: designRead.error },
		issuer: issuerRead.data
	});

	// 🔴 D-W63-41: the paper the preview shows (57 mm first, as the prototype).
	let paper = $state<TillLookPaper>('58');
	const rollRead = createQuery(() => ({
		...tillLookRollQuery(officeId, paper === '80' ? '80' : '58'),
		enabled: browser && tillOffice !== null && paper !== 'A4'
	}));
	const a4Read = createQuery(() => ({
		...tillLookA4Query(officeId),
		enabled: browser && tillOffice !== null && paper === 'A4'
	}));
	const preview = $derived({
		roll: { data: rollRead.data, isError: rollRead.isError, error: rollRead.error },
		a4: {
			data: a4Read.data,
			isError: a4Read.isError,
			isSuccess: a4Read.isSuccess,
			error: a4Read.error
		}
	});
	// 🔴 D-W63-41 (the card: «revokeObjectURL σε κάθε αλλαγή / έξοδο»): the roll's picture as a `blob:` address of its own,
	// given back when another picture comes and when the page leaves.
	let rollAddress = $state<string | null>(null);
	$effect(() => {
		const picture = preview.roll.data;
		if (!picture || typeof URL.createObjectURL !== 'function') {
			rollAddress = null;
			return;
		}
		const address = URL.createObjectURL(picture);
		rollAddress = address;
		return () => URL.revokeObjectURL(address);
	});

	const view = $derived.by((): TillLookView => {
		if (options.placesFailed() || (branches.data === undefined && branches.isError)) {
			return 'failed';
		}
		if (!offices) return 'loading';
		if (!office) return 'failed';
		if (!office.branch) return 'no-till';
		const wanted = [reads.looks, reads.design];
		if (wanted.some((read) => read.data === undefined && read.isError)) return 'failed';
		return wanted.every((read) => read.data !== undefined) ? 'ready' : 'loading';
	});

	const look = $derived(
		tillOffice ? (reads.looks.data?.[tillOffice.id] ?? TILL_LOOK_NONE) : TILL_LOOK_NONE
	);
	const others = $derived(
		tills
			.filter((entry) => entry.id !== tillOffice?.id)
			.map((entry) => ({
				id: entry.id,
				title: entry.title,
				look: reads.looks.data?.[entry.id] ?? TILL_LOOK_NONE
			}))
	);

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = [
			branches.error,
			reads.looks.error,
			reads.design.error,
			preview.roll.error,
			preview.a4.error
		].find((entry) => entry instanceof ApiError && entry.status === 401);
		if (!error || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	let sheet = $state<TillLookSheet>(null);
	let typedMessage = $state('');
	let problem = $state<TillLookLogoProblem | null>(null);
	let progress = $state<number | null>(null);

	const uploader = createMutation<void, unknown, { officeId: string; dataUri: string }>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId: id, dataUri }) =>
			uploadTillLookLogo(id, { dataUri }, (fraction) => {
				progress = fraction;
			})
	}));
	const remover = createMutation<void, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (id) => removeTillLookLogo(id)
	}));
	const messenger = createMutation<void, unknown, { officeId: string; message: string }>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ officeId: id, message }) => saveTillLookMessage(id, message)
	}));
	const copier = createMutation<
		void,
		unknown,
		{ from: string; to: string; what: TillLookCopyWhat }
	>(() => ({
		networkMode: 'always' as const,
		mutationFn: ({ from, to, what }) => copyTillLook(from, to, what)
	}));
	const designer = createMutation<void, unknown, string>(() => ({
		networkMode: 'always' as const,
		mutationFn: (templateId) => saveTillLookDesign(templateId)
	}));

	// A logo is being read on the device before its write (no second pick meanwhile).
	let reading = $state(false);
	const writing = $derived(
		uploader.isPending ||
			remover.isPending ||
			messenger.isPending ||
			copier.isPending ||
			designer.isPending ||
			reading
	);
	const busy = $derived(writing || options.readOnly() || tillOffice === null);
	const words = () => ({ locale: options.locale() });
	const say = (message: string) => toasts?.show({ message });

	/** What a write of the look makes old: every office's settings, the designs, every preview. */
	async function refresh() {
		await client.invalidateQueries({ queryKey: tillQueryKeys.look() });
	}

	/**
	 * A refused write — the session's ends it; too many says its bound; anything else reads the look again and says the
	 * change was not saved, unless `own` says it in the page's place.
	 */
	async function refuse(error: unknown, own?: (reason: TillLookFailure) => boolean) {
		const reason = readTillLookFailure(error);
		if (reason === 'session') {
			session?.expire({});
			return;
		}
		if (reason === 'rate-limited') {
			say(tillWriteFailureText('rate-limited', options.locale()));
			return;
		}
		await refresh();
		if (own?.(reason)) return;
		say(tillWriteFailureText('unknown', options.locale()));
	}

	/** 🔴 D-W63-43: what the device says of a picked file before a byte of it leaves — its type, weight and width. */
	async function checked(file: File): Promise<TillLookLogoProblem | null> {
		let size: ImageSize | null = null;
		let unread = false;
		try {
			size = await measureImageFile(file);
		} catch {
			unread = true;
		}
		const issue = await checkImageFile(file, TILL_LOOK_LOGO_RULES, async () => {
			if (unread) throw new Error('not a picture');
			return size;
		});
		if (issue === 'type') return { kind: 'type' };
		if (issue === 'size') return { kind: 'size' };
		if (issue === 'dimensions') return { kind: 'small', width: size?.width ?? null };
		return null;
	}

	return {
		get view() {
			return view;
		},
		/** The office the page shows (`null` while read). */
		get office() {
			return office;
		},
		/** 🔴 D-W62-1G: the box «Ιατρείο» only with two offices or more (102's). */
		get many() {
			return (offices?.length ?? 0) > 1;
		},
		get officeChoices() {
			return offices ? tillSeriesOfficeChoices(offices, options.locale()) : [];
		},
		/** The office's logo and message (none of either while read). */
		get look() {
			return look;
		},
		get readOnly() {
			return options.readOnly();
		},
		get busy() {
			return busy;
		},
		/** «Ανεβαίνει το λογότυπο…»: the logo on its way, and how much of it has left (`null` the browser cannot tell). */
		get uploading() {
			return uploader.isPending || reading;
		},
		get progress() {
			return progress;
		},
		/** 🔴 D-W63-43: why the last picked logo was not put in place, in the page's words (`null` none). */
		get problem() {
			return problem ? tillLookLogoProblemWords(problem, options.locale()) : null;
		},
		/** 🔴 D-W63-44: «Ίδιο λογότυπο / μήνυμα και στο ιατρείο …» — one link for each other till that differs. */
		copies(what: TillLookCopyWhat) {
			if (options.readOnly()) return [];
			const locale = options.locale();
			return tillLookCopyTargets(what, look, others).map((target) => ({
				...target,
				label: tillLookCopyLabel(what, target.title, locale)
			}));
		},
		/** 🔴 D-W63-46: «Κλασική» / «Μοντέρνα» and the doctor's choice. */
		get designChoices() {
			return reads.design.data ? tillLookDesignChoices(reads.design.data, options.locale()) : [];
		},
		get design() {
			return reads.design.data?.chosen ?? null;
		},
		get paper() {
			return paper;
		},
		get paperTabs() {
			return tillLookPaperTabs(options.locale());
		},
		get paperLabel() {
			return tillLookPaperLabel(paper, options.locale());
		},
		/** 🔴 D-W63-41: the roll's picture (a `blob:` address of this page) while 57 / 80 mm shows. */
		get rollAddress() {
			return paper === 'A4' ? null : rollAddress;
		},
		/** 🔴 D-W63-41: the A4 receipt in words while A4 shows (the 115's paper). */
		get a4Sheet() {
			const print = paper === 'A4' ? preview.a4.data : null;
			return print ? tillSaleReceiptSheet(print, options.locale()) : null;
		},
		/** The preview's read without an answer (or an A4 answer that is no receipt). */
		get previewFailed() {
			if (paper === 'A4') {
				return (
					(preview.a4.isError && preview.a4.data === undefined) ||
					(preview.a4.isSuccess && preview.a4.data === null)
				);
			}
			return preview.roll.isError && preview.roll.data === undefined;
		},
		get sheet() {
			return sheet;
		},
		get typedMessage() {
			return typedMessage;
		},
		get messageCounter() {
			return tillLookMessageCounter(typedMessage, options.locale());
		},
		/** 🔴 U-214: the suggestions while the field is empty, each put in only by its press. */
		get suggestions() {
			if (typedMessage.trim() !== '' || !tillOffice) return [];
			const phone = tillOffice.branch?.phone ?? reads.issuer?.phone ?? null;
			return tillLookSuggestions(phone, options.locale());
		},
		get savingMessage() {
			return messenger.isPending;
		},
		get removing() {
			return remover.isPending;
		},
		retry() {
			if (options.placesFailed()) options.onRetryPlaces();
			if (branches.isError) void branchesRead.refetch();
			if (reads.looks.isError) void looksRead.refetch();
			if (reads.design.isError) void designRead.refetch();
		},
		retryPreview() {
			if (paper === 'A4') void a4Read.refetch();
			else void rollRead.refetch();
		},
		/** 🔴 D-W62-1G: another office — its address (`?office=<id>`), in place of this one. */
		pickOffice(id: string) {
			problem = null;
			// The section's address with the office, already resolved by the screen in the page's language.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(options.links().office(id), { replaceState: true, keepFocus: true });
		},
		/** 🔴 D-W63-41: «57 mm» / «80 mm» / «A4». */
		pickPaper(next: TillLookPaper) {
			paper = next;
		},
		/**
		 * 🔴 D-W63-43 (`print.js` `y-lkup`): a logo dropped or chosen — the device's checks first (a problem stays on the page,
		 * nothing is sent); then ONE `PUT` that tells its progress ⇒ «Το λογότυπο αποθηκεύτηκε.». Refused: too small (with its
		 * width), too heavy or no picture in the page's words; anything else «not saved».
		 */
		async pickLogo(files: readonly File[]) {
			const file = files[0];
			if (busy || !file || !tillOffice) return;
			const id = tillOffice.id;
			problem = null;
			reading = true;
			let dataUri: string;
			try {
				const found = await checked(file);
				if (found) {
					problem = found;
					return;
				}
				dataUri = await readAsDataUri(file);
			} catch {
				problem = { kind: 'type' };
				return;
			} finally {
				reading = false;
			}
			progress = null;
			try {
				await uploader.mutateAsync({ officeId: id, dataUri });
			} catch (error) {
				await refuse(error, (reason) => {
					if (reason === 'small') problem = { kind: 'small', width: readTillLookSmallWidth(error) };
					else if (reason === 'size' || reason === 'type') problem = { kind: reason };
					return problem !== null;
				});
				return;
			} finally {
				progress = null;
			}
			await refresh();
			say(m.till_look_logo_saved({}, words()));
		},
		/** 🔴 U-255 «Αφαίρεση λογοτύπου»: the window first; nothing changes before its first button. */
		askRemove() {
			if (busy || !look.logo) return;
			sheet = 'remove';
		},
		/** 🔴 U-255 (`print.js` `y-lkrmgo`): `DELETE …/logo` ⇒ «Το λογότυπο αφαιρέθηκε.». */
		async removeLogo() {
			if (busy || !tillOffice) return;
			try {
				await remover.mutateAsync(tillOffice.id);
			} catch (error) {
				await refuse(error);
				return;
			}
			await refresh();
			sheet = null;
			say(m.till_look_logo_removed({}, words()));
		},
		/** 🔴 D-W63-45 «Αλλαγή» of «Μήνυμα στο τέλος»: its window, the field with the message it has. */
		openMessage() {
			if (busy) return;
			typedMessage = look.message ?? '';
			sheet = 'message';
		},
		typeMessage(raw: string) {
			if (messenger.isPending) return;
			typedMessage = tillLookMessageTyped(raw);
		},
		/** 🔴 U-214: a suggestion's press puts it in the field (nothing is saved before «Αποθήκευση»). */
		suggest(suggestion: string) {
			if (messenger.isPending) return;
			typedMessage = tillLookMessageTyped(suggestion);
		},
		/**
		 * 🔴 D-W63-45 (`print.js` `y-lkmsgsave`): «Αποθήκευση» — the same message changes nothing; else ONE `PATCH` ⇒
		 * «Αποθηκεύτηκε.», or «Το μήνυμα αφαιρέθηκε.» for an empty one.
		 */
		async saveMessage() {
			if (busy || !tillOffice) return;
			const message = tillLookMessageTyped(typedMessage).trim();
			if (message === (look.message ?? '')) {
				sheet = null;
				return;
			}
			try {
				await messenger.mutateAsync({ officeId: tillOffice.id, message });
			} catch (error) {
				await refuse(error);
				return;
			}
			await refresh();
			sheet = null;
			typedMessage = '';
			say(message ? m.doctor_photos_saved({}, words()) : m.till_look_message_removed({}, words()));
		},
		/** 🔴 D-W63-44 (`print.js` `y-lkcopy`): ONE copy to the other office ⇒ «Αντιγράφηκε στο ιατρείο {ιατρείο}.». */
		async copy(what: TillLookCopyWhat, toOfficeId: string) {
			const target = others.find((entry) => entry.id === toOfficeId);
			if (busy || !tillOffice || !target) return;
			try {
				await copier.mutateAsync({ from: tillOffice.id, to: target.id, what });
			} catch (error) {
				await refuse(error);
				return;
			}
			await refresh();
			say(m.till_look_copied({ office: target.title }, words()));
		},
		/**
		 * 🔴 D-W63-46 (`print.js` `y-lktpl`): «Κλασική» / «Μοντέρνα» — ONE `PATCH` of the doctor's design ⇒ «Αποθηκεύτηκε.», and
		 * the preview turns to A4 (where the design shows).
		 */
		async pickDesign(style: TillLookStyle) {
			const templateId = reads.design.data?.[style] ?? null;
			if (busy || !templateId || reads.design.data?.chosen === style) return;
			try {
				await designer.mutateAsync(templateId);
			} catch (error) {
				await refuse(error);
				return;
			}
			paper = 'A4';
			await refresh();
			say(m.doctor_photos_saved({}, words()));
		},
		/** The window closes (never while its write is on its way). */
		close() {
			if (messenger.isPending || remover.isPending) return;
			sheet = null;
			typedMessage = '';
		}
	};
}

export type TillLookPage = ReturnType<typeof useTillLook>;
