import { vi } from 'vitest';
import { render } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './done.harness.svelte';

/**
 * Screen 115's test server (card w62-w14): an issued receipt as the server tells it (D-W62-E0 · EH, `w62-b14` §2), what may
 * be sent again, the sends and «Ξανά» (D-W62-E1), this browser's station and a new receipt (D-W62-EA). Synthetic, stubbed,
 * never live: no SMS, no email, no provider (U-294.2).
 */
export const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
export const DOCUMENT = id(0xdd);
export const OFFICE = id(0xb1);
export const JOB = id(0x0b);
export const BROWSER = id(0xe9);
// 🔴 D-W63-65 · D-W63-6F (cards w63-w6 / w6b, screen 129): the Sunmi's station, named by the receipt's read; its job's own
// address, which the page never reads (no read before «Ξανά στη {συσκευή}»).
export const SUNMI_STATION = id(0x51);
export const JOB_PATH = `/erp-print-station/delivery/jobs/${JOB}`;
export const NEW_CART = id(0xd9);
export const DOCUMENT_PATH = `/erp-financial-document/documents/${DOCUMENT}`;
export const FOLLOW_UP_PATH = `/erp-print-station/delivery/documents/${DOCUMENT}/follow-up`;
export const JOBS_PATH = '/erp-print-station/delivery/jobs';
export const ACTIONS_PATH = `${JOBS_PATH}/${JOB}/actions`;
// 🔴 D-W63-6S (card w63-w6c): a new print of this browser (the server's job, its own id) and the ONE record of a print.
export const PRINT_JOB = id(0x0c);
export const ackPath = (jobId: string) => `${JOBS_PATH}/${jobId}/actions/ack`;
export const OTHER_BROWSER = id(0xea);
export const STATIONS_PATH = '/erp-print-station/office/stations';
export const CARTS_PATH = '/erp-cart/carts';
// D-W62-E9 (card w62-w14p): the browser's print — the print model, the doctor's preferences and their colour template.
export const PRINT_MODEL_PATH = `${DOCUMENT_PATH}/print-model`;
export const PREFERENCES_PATH = '/erp-print-station/doctor/delivery-preferences';
export const TEMPLATE = id(0xc1);
export const TEMPLATE_PATH = `/erp-print-station/templates/${TEMPLATE}`;
export const QR = 'https://example.test/receipt/q1?SIG=3A18F6D4B2907E5C';
export const MOBILE = '+30 69•• ••• 001';
// The server's clock (Athens, 06/12/2026): issued 15:08, now 15:10.
export const at = (clock: string) => `2026-12-06T${clock}:00.000+02:00`;
export const NOW = Date.parse(at('15:10'));

export type Reply = { status: number; body: unknown };
export type DoneCall = { method: string; path: string; headers: Headers; body: unknown };
export type DoneServer = {
	/** The receipt's reads in turn (the last stays); `null` for a 404. */
	reads: (Record<string, unknown> | null | Reply)[];
	followUp?: Record<string, unknown>;
	sends?: Reply[];
	actions?: Reply[];
	stations?: Reply[];
	carts?: Reply[];
	/** 🔴 D-W62-ED: the office's open receipt, read fresh by «Νέα απόδειξη» (none by default). */
	active?: Record<string, unknown> | null;
	/** D-W62-E9: the print model's reads in turn (the last stays); `null` for a 404. */
	prints?: (Record<string, unknown> | null | Reply)[];
	preferences?: Reply;
	template?: Reply;
	/** 🔴 D-W63-6S: the records of a browser's print in turn (else a recorded job). */
	acks?: Reply[];
	/** 🔴 D-W63-6S: the receipt as the server answers it once a print was recorded (else the reads go on in turn). */
	afterAck?: Record<string, unknown>;
};

export const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
export const refused = (status: number, errorMessage: string): Reply => ({
	status,
	body: { errorCode: `EC${status}`, errorMessage }
});

/**
 * One issued receipt as the server answers it (`q15=cash` by default): ΑΠΥ-Α 129, 90,00 €, transmitted with its MARK and
 * QR, printed by nobody named — beside the old readers' fields, which the page must never read (whole phone and email, the
 * provider's words, the AADE's link).
 */
export function issuedView(change: Record<string, unknown> = {}) {
	return {
		id: DOCUMENT,
		officeId: OFFICE,
		amountInCents: 9000,
		series: { name: 'Απόδειξη παροχής υπηρεσιών', abbreviation: 'ΑΠΥ-Α', number: 129 },
		itemCount: 2,
		customerName: null,
		issuedAt: at('15:08'),
		paidWith: { method: 'cash', place: null },
		transmission: {
			state: 'TRANSMITTED',
			mark: '400001924190841',
			qrUrl: QR,
			rejectionReason: null
		},
		delivery: {
			method: 'PRINT',
			status: 'DONE',
			doneAt: at('15:08'),
			recipientMasked: null,
			printerName: null,
			stationName: null,
			jobId: null
		},
		smsUnits: 239,
		serverNow: at('15:10'),
		pollIntervalMs: null,
		trader: null,
		// D-W62-EF · EK (`w62-b14b` / `w62-b14c`): the server answers none of these to a doctor any more (no key, or `null`) —
		// planted as a server of before sent them; the page never reads them (U-169, U-65.6).
		smsRecipient: '6971000001',
		email: 'eleni@example.test',
		lastTransmissionErrorMessage: 'Λόγια του παρόχου',
		signing: { qrUrlAADE: 'https://example.test/aade' },
		...change
	};
}

/**
 * 🔴 D-W63-65 (card w63-w6, screen 129): a card the Sunmi took, its print on the Sunmi's built-in printer as the server answers
 * it — its job written `ago` seconds before the server's 15:10 on the Sunmi's station (D-W63-6F), the rest as a state needs.
 */
export function devicePrint(ago: number, change: Record<string, unknown> = {}) {
	const written = NOW - ago * 1000;
	return issuedView({
		paidWith: {
			method: 'pos',
			place: { kind: 'TARGET_DEVICE', name: 'Sunmi V3H ρεσεψιόν', provider: 'viva' }
		},
		delivery: {
			method: 'PRINT',
			status: 'PENDING',
			doneAt: null,
			recipientMasked: null,
			printerName: 'Ενσωματωμένος εκτυπωτής',
			stationName: 'Sunmi V3H ρεσεψιόν',
			jobId: JOB,
			failureReason: null,
			isCopy: false,
			takenAt: null,
			offerExpiresAt: new Date(written + 600_000).toISOString(),
			stationId: SUNMI_STATION,
			createdAt: new Date(written).toISOString(),
			...change
		},
		pollIntervalMs: change.status && change.status !== 'PENDING' ? null : 2_000
	});
}

/**
 * 🔴 D-W63-6S (card w63-w6c, `w63-b6d` R1 · R2): the issuance's colour print as the server answers it — a browser's print
 * (`printKind` BROWSER) on THIS browser's station «edoctor web», no printer, never on offer (no `offerExpiresAt`, no
 * `takenAt`), waiting until «Εκτύπωση» is pressed; the rest as a state needs.
 */
export function browserPrint(change: Record<string, unknown> = {}) {
	return issuedView({
		delivery: {
			method: 'PRINT',
			status: 'PENDING',
			doneAt: null,
			recipientMasked: null,
			printerName: null,
			stationName: 'edoctor web',
			jobId: JOB,
			failureReason: null,
			isCopy: false,
			takenAt: null,
			offerExpiresAt: null,
			stationId: BROWSER,
			createdAt: at('15:08'),
			printKind: 'BROWSER',
			...change
		},
		pollIntervalMs: change.status && change.status !== 'PENDING' ? null : 2_000
	});
}

/** A patient's receipt paid by card at the WebECR terminal, its SMS sent (`q15=card`). */
export const cardSms = (change: Record<string, unknown> = {}) =>
	issuedView({
		customerName: 'Σοφία Ρήγα',
		paidWith: {
			method: 'pos',
			place: { kind: 'WEBECR', name: 'Τερματικό ρεσεψιόν', provider: 'webecr' }
		},
		delivery: {
			method: 'SMS',
			status: 'DONE',
			doneAt: at('15:08'),
			recipientMasked: MOBILE,
			printerName: null,
			stationName: null,
			jobId: null
		},
		...change
	});

/** What may be sent again: both ways, the patient's mobile kept — whole beside masked, as the old till still gets it. */
export function followUpView(change: Record<string, unknown> = {}) {
	return {
		documentId: DOCUMENT,
		actions: [
			{ method: 'SMS', allowed: true, reason: null },
			{ method: 'EMAIL', allowed: true, reason: null }
		],
		// D-W62-EF (`w62-b14b`): the whole `phone` / `email` left the follow-up — planted, never read (U-169).
		recipient: {
			phone: '6971000001',
			email: null,
			phoneMasked: MOBILE,
			emailMasked: null
		},
		...change
	};
}

/**
 * D-W62-E2 · E9: the print model of ΑΠΥ-Α 129 as the server answers it — the issuer, two lines without VAT, cash, its
 * signature and QR — beside a field the paper never reads (a whole phone).
 */
export function printModelView(change: Record<string, unknown> = {}) {
	return {
		documentId: DOCUMENT,
		version: 1,
		kind: '11.2',
		series: { abbreviation: 'ΑΠΥ-Α', series: 'Α', number: 129 },
		issueDate: at('15:08'),
		issuer: {
			taxNumber: '000000001',
			businessName: 'Ιατρείο Δρ. Ελένη Παππά',
			vatCategory: 'standard',
			branch: {
				branchCode: 0,
				address: 'Λεωφόρος Αλεξάνδρας 12',
				jobTitle: 'Ιατρός παθολόγος',
				postalCode: '11473',
				city: 'Αθήνα',
				taxOffice: 'Α΄ Αθηνών'
			}
		},
		counterpart: null,
		lines: [
			{
				lineNumber: 1,
				description: 'Επίσκεψη',
				quantity: 1,
				vatRate: 0,
				netAmountInCents: 6000,
				vatAmountInCents: 0,
				totalAmountInCents: 6000
			},
			{
				lineNumber: 2,
				description: 'Ηλεκτροκαρδιογράφημα',
				quantity: 1,
				vatRate: 0,
				netAmountInCents: 3000,
				vatAmountInCents: 0,
				totalAmountInCents: 3000
			}
		],
		vatTable: [
			{ vatRate: 0, netAmountInCents: 9000, vatAmountInCents: 0, totalAmountInCents: 9000 }
		],
		taxes: [],
		totals: {
			netAmountInCents: 9000,
			vatAmountInCents: 0,
			taxAmountInCents: 0,
			feeAmountInCents: 0,
			totalAmountInCents: 9000
		},
		payment: { method: 'cash', amountInCents: 9000 },
		signing: { uid: 'UID-129', mark: '400001924190841', authenticationCode: 'CODE-129' },
		qr: { value: QR },
		delayedProcessCode: null,
		transmissionState: 'confirmed',
		transmissionNotice: null,
		notes: null,
		printedAt: null,
		smsRecipient: '6971000001',
		...change
	};
}

/** D-W62-E9: the doctor prints with the seeded `modern` colour template (`seeded-templates.ts`), a layout and no HTML. */
export const preferencesView = () => ({
	id: null,
	enabledDeliveryMethods: ['PRINT', 'SMS'],
	defaultColorPrintTemplateId: TEMPLATE,
	createdAt: null,
	updatedAt: null
});
export const templateView = () => ({
	id: TEMPLATE,
	channel: 'COLOR_BROWSER_PRINT',
	templateKey: 'color-receipt-modern-v2',
	version: 2,
	label: 'Έγχρωμη εκτύπωση modern',
	isSystem: true,
	isLocked: true,
	contentType: 'LAYOUT_JSON',
	subjectTemplate: null,
	textTemplate: null,
	htmlTemplate: null,
	layoutSchemaJson: {
		layout: 'modern',
		palette: { accent: '#1d3557', background: '#f8fafc', text: '#101828' },
		sections: ['hero', 'issuer', 'meta', 'items', 'totals', 'qr']
	},
	createdAt: at('09:00'),
	updatedAt: at('09:00')
});

const isReply = (value: unknown): value is Reply =>
	typeof value === 'object' && value !== null && 'status' in value && 'body' in value;

/** The next answer of reads in turn (the last stays): a reply as it is, `null` a 404, else the data. */
function nextOf(list: (Record<string, unknown> | null | Reply)[]): Reply {
	const next = list.length > 1 ? list.shift() : list[0];
	return next === null || next === undefined
		? refused(404, 'EC404')
		: isReply(next)
			? next
			: ok(next);
}

export function serveDone(server: DoneServer) {
	const calls: DoneCall[] = [];
	const reads = [...server.reads];
	const prints = [...(server.prints ?? [printModelView()])];
	let recorded = false;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, headers: new Headers(init?.headers), body });
			let reply: Reply = refused(404, 'EC404');
			if (path === DOCUMENT_PATH && method === 'GET') {
				reply = recorded && server.afterAck ? ok(server.afterAck) : nextOf(reads);
			} else if (/^\/erp-print-station\/delivery\/jobs\/[^/]+\/actions\/ack$/u.test(path)) {
				reply =
					server.acks?.shift() ?? ok({ job: { id: path.split('/')[4], status: 'COMPLETED' } });
				recorded = recorded || reply.status < 300;
			} else if (path === PRINT_MODEL_PATH && method === 'GET') {
				reply = nextOf(prints);
			} else if (path === PREFERENCES_PATH && method === 'GET') {
				reply = server.preferences ?? ok(preferencesView());
			} else if (path === TEMPLATE_PATH && method === 'GET') {
				reply = server.template ?? ok(templateView());
			} else if (path === FOLLOW_UP_PATH && method === 'GET') {
				reply = ok(server.followUp ?? followUpView());
			} else if (path === JOBS_PATH && method === 'POST') {
				// Widened by D-W63-6S (card w63-w6c): the job as the server writes it — its id, «Αντίγραφο» and its time.
				reply =
					server.sends?.shift() ??
					ok({ job: { id: PRINT_JOB, isCopy: false, createdAt: at('15:10') } }, 201);
			} else if (path === ACTIONS_PATH && method === 'POST') {
				reply = server.actions?.shift() ?? ok({ job: { id: JOB } });
			} else if (path === STATIONS_PATH && method === 'POST') {
				reply = server.stations?.shift() ?? ok({ id: BROWSER }, 201);
			} else if (path === `${CARTS_PATH}/active` && method === 'GET') {
				reply = ok(server.active ?? null);
			} else if (path === CARTS_PATH && method === 'POST') {
				reply =
					server.carts?.shift() ??
					ok(
						{
							id: NEW_CART,
							officeId: OFFICE,
							status: 'ACTIVE',
							version: 1,
							lines: [],
							totals: {
								netAmountInCents: 0,
								vatAmountInCents: 0,
								feeAmountInCents: 0,
								taxAmountInCents: 0,
								totalAmountInCents: 0
							}
						},
						201
					);
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

/** 115 at its address, with the till's licence (or one that `ended`); its calls, writes, toasts and the session's end. */
export function openDone(
	server: DoneServer,
	options: { locale?: 'el' | 'en'; client?: QueryClient; ended?: boolean } = {}
) {
	const calls = serveDone(server);
	const client =
		options.client ?? new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const expire = vi.fn();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind: 'payments',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: options.ended
				? { status: 'EXPIRED', endsAt: '2026-11-30T21:59:59.000Z' }
				: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			locale: options.locale ?? 'el',
			documentId: DOCUMENT
		}
	});
	return {
		client,
		calls,
		reads: () => calls.filter((call) => call.method === 'GET'),
		writes: () => calls.filter((call) => call.method !== 'GET'),
		messages: () => show.mock.calls.map(([entry]) => entry.message),
		expire
	};
}
