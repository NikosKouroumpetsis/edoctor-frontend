import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { zonedDay } from '$shared/lib/format';
import { Session, type StaffRole } from '$shared/state/session';
import type { StaffLicenseCategory } from './types';

/** Tests only: the doctor of the samples, and server ids of his licences (`…a001`, `…a002`, …). */
export const sampleDoctorId = '0193d000-0000-7000-8000-0000000000d1';
export const sampleLicenseId = (index: number) =>
	`0193d000-0000-7000-8000-00000000${(0xa000 + index).toString(16)}`;

/** Tests only: noon of 3/1/2027 in Greece — the search's licence of the sample ends in 7 days. */
export const SAMPLE_NOW = Date.parse('2027-01-03T10:00:00.000Z');

/** Tests only: a member of the team with this role, signed in. */
export function sampleStaffSession(role: StaffRole = 'ADMIN'): Session {
	return new Session({
		status: () => 'staff',
		member: () => null,
		staff: () => ({
			tenantUserId: '0193d000-0000-7000-8000-0000000000e1',
			role,
			firstName: 'Ελένη',
			lastName: 'Παππά',
			maskedLoginEmail: 'e***@example.gr'
		}),
		signOut: async () => undefined
	});
}

/** Tests only: the page's links, each an address of its own. */
export const sampleDoctorPartLinks = {
	doctor: '/backoffice/doctors/d1',
	licenses: '/backoffice/doctors/d1/licenses',
	newLicense: (preset: 'marketplace' | 'payments' | 'both' | null, cover = false) =>
		`/backoffice/doctors/d1/licenses/new${preset ? `?for=${preset}` : ''}${cover ? '&cover=1' : ''}`,
	changeLicense: (id: string) => `/backoffice/doctors/d1/licenses/${id}/change`,
	packages: '/backoffice/doctors/d1/sms',
	newPackage: '/backoffice/doctors/d1/sms/new'
};

type WireLicense = Record<string, unknown> & {
	licenseId: string;
	startsAt: string;
	endsAt: string;
};
type WireCategory = {
	category: StaffLicenseCategory;
	current: WireLicense | null;
	next: WireLicense | null;
	history: WireLicense[];
	latestLicenseId: string | null;
};

/** Tests only: one licence as the contract writes it (`StaffLicense`, §Ε). */
export function sampleLicense(
	index: number,
	category: StaffLicenseCategory,
	overrides: Record<string, unknown> = {}
): WireLicense {
	return {
		licenseId: sampleLicenseId(index),
		category,
		state: 'expiring',
		startsAt: '2026-01-10T22:00:00.000Z',
		endsAt: '2027-01-10T21:59:59.999Z',
		cost: 120,
		comment: null,
		grantedByName: 'Μάνος Ρήγας',
		createdAt: '2026-01-10T09:00:00.000Z',
		revokedAt: null,
		revokedReason: null,
		replacedByLicenseId: null,
		...overrides
	};
}

/** Tests only: the search's licence about to end; the till's ended in 2026 with nothing after it. */
export function sampleLicensesView(): { doctorId: string; categories: WireCategory[] } {
	return {
		doctorId: sampleDoctorId,
		categories: [
			{
				category: 'MARKETPLACE',
				current: sampleLicense(1, 'MARKETPLACE'),
				next: null,
				history: [
					sampleLicense(2, 'MARKETPLACE', {
						state: 'revoked',
						startsAt: '2025-01-10T22:00:00.000Z',
						endsAt: '2026-01-10T21:59:59.999Z',
						cost: null,
						comment: 'Πληρώθηκε με κατάθεση',
						revokedAt: '2025-06-02T09:00:00.000Z',
						revokedReason: 'Το ζήτησε ο γιατρός'
					})
				],
				latestLicenseId: sampleLicenseId(1)
			},
			{
				category: 'PAYMENTS',
				current: null,
				next: null,
				history: [
					sampleLicense(3, 'PAYMENTS', {
						state: 'expired',
						startsAt: '2025-11-30T22:00:00.000Z',
						endsAt: '2026-11-30T21:59:59.999Z',
						cost: 60.5
					})
				],
				latestLicenseId: sampleLicenseId(3)
			}
		]
	};
}

/** Tests only: the search's licence ends on 6/1/2027 and the next one starts on 11/1/2027 — four days nothing covers. */
export function sampleLicensesWithGap() {
	const view = sampleLicensesView();
	const [search] = view.categories;
	search.current = sampleLicense(1, 'MARKETPLACE', { endsAt: '2027-01-06T21:59:59.999Z' });
	search.next = sampleLicense(9, 'MARKETPLACE', {
		state: 'scheduled',
		startsAt: '2027-01-10T22:00:00.000Z',
		endsAt: '2028-01-10T21:59:59.999Z'
	});
	search.latestLicenseId = sampleLicenseId(9);
	return view;
}

type Answer = {
	status: number;
	data?: unknown;
	details?: Record<string, unknown>;
	message?: string;
};
export type SampleStaffCall = {
	method: string;
	path: string;
	search: string;
	body: unknown;
	/** The reservation of the write (`Idempotency-Key`), only when the call carries one. */
	key?: string;
};

/** The last moment of a day in Greece, winter or summer time (the sample's days stand clear of the days they change). */
function dayEnd(day: string): number {
	const month = Number(day.slice(5, 7));
	return Date.parse(`${day}T${month >= 4 && month <= 10 ? '20' : '21'}:59:59.999Z`);
}

/** The same day some months later (the sample's days are in every month). */
function addMonths(day: string, months: number): string {
	const [year, month, date] = day.split('-').map(Number);
	return new Date(Date.UTC(year, month - 1 + months, date)).toISOString().slice(0, 10);
}

/**
 * Tests only: the team's API in memory — the renewal (`GET /auth/staff/me`), the licences of one doctor (read, quote,
 * grant of one or two at once, change, revoke; a `basedOnLicenseId` that is not the one that ends last is a `409`, a last day
 * something already covers a `422` with its facts, one in a gap before the next licence fills it) and whatever `extra` answers. Every call but the renewal is kept; `plant` sets the
 * next answer of a call, `hold` keeps the next call of a kind on its way until `release()`, `lose` loses it.
 */
export function sampleLicensesServer(
	start: {
		view?: ReturnType<typeof sampleLicensesView>;
		extra?: (call: SampleStaffCall) => Answer | null;
	} = {}
) {
	const view = start.view ?? sampleLicensesView();
	const calls: SampleStaffCall[] = [];
	const planted: { method: string; ending: string; answer: Answer | 'lost' | 'saved-lost' }[] = [];
	const held: { method: string; ending: string; release: Promise<void> }[] = [];
	const releases: (() => void)[] = [];
	let minted = 0x50;

	const reply = ({ status, data, details, message = 'Refused' }: Answer) =>
		new Response(
			JSON.stringify(
				status < 400
					? { status: 'success', message: '', data: data ?? null }
					: { errorCode: `EC${status}`, errorMessage: message, details }
			),
			{ status }
		);
	const categoryOf = (category: unknown) =>
		view.categories.find((entry) => entry.category === category) as WireCategory;
	/** What the category has from now on, oldest first: the one in force, the next, and whatever waits after it. */
	const ahead = (entry: WireCategory) =>
		[entry.current, entry.next, ...entry.history.filter((item) => item.state === 'scheduled')]
			.filter((item): item is WireLicense => item !== null)
			.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
	/** The same as unbroken stretches: two licences that touch are one. */
	const stretches = (entry: WireCategory) => {
		const runs: { start: number; end: number }[] = [];
		for (const item of ahead(entry)) {
			const [start, end] = [Date.parse(item.startsAt), Date.parse(item.endsAt)];
			const last = runs.at(-1);
			if (last && start <= last.end + 1) last.end = Math.max(last.end, end);
			else runs.push({ start, end });
		}
		return runs;
	};

	type Item = {
		category: StaffLicenseCategory;
		term: { months?: number; until?: string };
		cost?: number;
		basedOnLicenseId: string | null;
	};
	function quote(items: Item[]): Answer {
		const lines = [];
		for (const item of items) {
			const entry = categoryOf(item.category);
			if (item.basedOnLicenseId !== entry.latestLicenseId) return { status: 409 };
			const runs = stretches(entry);
			const { until, months = 0 } = item.term;
			const last = runs.at(-1);
			const base = zonedDay(last?.end ?? Date.now(), PLATFORM_TIME_ZONE);
			const endsAt = dayEnd(until ?? addMonths(base, months));
			const before = until ? runs.filter((run) => run.start <= endsAt).at(-1) : last;
			if (before && endsAt <= before.end) {
				const inForce = before.start <= Date.now();
				return {
					status: 422,
					details: {
						category: item.category,
						currentEndsAt: inForce ? new Date(before.end).toISOString() : null,
						nextStartsAt: inForce ? null : new Date(before.start).toISOString(),
						refusal: inForce ? 'NOT_AFTER_CURRENT_END' : 'PAST_NEXT_START',
						latestUntil: '2037-01-03'
					}
				};
			}
			const startsAt = before ? before.end + 1 : Date.now();
			lines.push({
				category: item.category,
				action: before ? 'renew' : 'new',
				startsAt: new Date(startsAt).toISOString(),
				endsAt: new Date(endsAt).toISOString()
			});
		}
		return { status: 200, data: { items: lines, total: null } };
	}
	function grant(items: Item[], comment: string | undefined): Answer {
		const answer = quote(items);
		if (answer.status !== 200) return answer;
		const { items: lines } = answer.data as {
			items: { category: StaffLicenseCategory; startsAt: string; endsAt: string }[];
		};
		lines.forEach((line, index) => {
			const entry = categoryOf(line.category);
			minted += 1;
			const made = sampleLicense(minted, line.category, {
				state: Date.parse(line.startsAt) > Date.now() ? 'scheduled' : 'active',
				startsAt: line.startsAt,
				endsAt: line.endsAt,
				cost: items[index].cost ?? null,
				comment: comment ?? null,
				createdAt: new Date().toISOString()
			});
			const waiting = ahead(entry).filter((item) => item !== entry.current);
			const past = entry.history.filter((item) => item.state !== 'scheduled');
			if (made.state === 'active') entry.current = made;
			else waiting.push(made);
			waiting.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
			entry.next = waiting[0] ?? null;
			entry.history = [...waiting.slice(1), ...past];
			entry.latestLicenseId = [...waiting, entry.current]
				.filter((item): item is WireLicense => item !== null)
				.reduce((a, b) => (Date.parse(b.endsAt) > Date.parse(a.endsAt) ? b : a)).licenseId;
		});
		return { status: 201, data: view };
	}
	function act(licenseId: string, action: string, body: Record<string, unknown>): Answer {
		const entry = view.categories.find((item) =>
			[item.current?.licenseId, item.next?.licenseId].includes(licenseId)
		);
		if (!entry) return { status: 404 };
		if (typeof body.reason !== 'string' || body.reason.length < 3) return { status: 422 };
		const slot = entry.current?.licenseId === licenseId ? 'current' : 'next';
		const license = entry[slot] as WireLicense;
		if (action === 'revoke') {
			entry[slot] = null;
			entry.history = [
				{
					...license,
					state: 'revoked',
					revokedAt: new Date().toISOString(),
					revokedReason: body.reason
				},
				...entry.history
			];
			return { status: 200, data: view };
		}
		const endsAt = new Date(dayEnd(body.until as string)).toISOString();
		const cost = 'cost' in body ? body.cost : license.cost;
		if (endsAt === license.endsAt && cost === license.cost) return { status: 422 };
		// Another end is another licence; the amount alone changes the one there is.
		const madeId = endsAt === license.endsAt ? licenseId : sampleLicenseId(++minted);
		if (entry.latestLicenseId === licenseId) entry.latestLicenseId = madeId;
		entry.current = { ...license, licenseId: madeId, endsAt, cost };
		return { status: 200, data: view };
	}

	function answerOf(call: SampleStaffCall): Answer {
		const extra = start.extra?.(call);
		if (extra) return extra;
		const base = `/license/doctors/${sampleDoctorId}/licenses`;
		const body = (call.body ?? {}) as Record<string, unknown>;
		if (call.method === 'GET' && call.path === base) return { status: 200, data: view };
		if (call.method === 'POST' && call.path === `${base}/quote`) return quote(body.items as Item[]);
		if (call.method === 'POST' && call.path === base) {
			return grant(body.items as Item[], body.comment as string | undefined);
		}
		const one = /^\/license\/licenses\/([^/]+)\/(change|revoke)$/u.exec(call.path);
		if (call.method === 'POST' && one) return act(one[1], one[2], body);
		return { status: 404 };
	}

	async function fetchStub(input: string | URL | Request, init?: RequestInit): Promise<Response> {
		const url = new URL(input instanceof Request ? input.url : String(input));
		const method = init?.method ?? 'GET';
		const path = url.pathname.replace(/^.*\/api\/v\d+/u, '');
		if (path === '/auth/staff/me') return reply({ status: 200, data: {} });
		const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
		const key = new Headers(init?.headers).get('Idempotency-Key');
		const call = { method, path, search: url.search, body, ...(key && { key }) };
		calls.push(call);
		const matches = (entry: { method: string; ending: string }) =>
			entry.method === method && path.endsWith(entry.ending);
		const waiting = held.findIndex(matches);
		if (waiting >= 0) await held.splice(waiting, 1)[0].release;
		const index = planted.findIndex(matches);
		if (index >= 0) {
			const { answer } = planted.splice(index, 1)[0];
			if (answer === 'saved-lost') answerOf(call);
			if (answer === 'lost' || answer === 'saved-lost') throw new TypeError('Failed to fetch');
			return reply(answer);
		}
		return reply(JSON.parse(JSON.stringify(answerOf(call))) as Answer);
	}

	return {
		fetch: fetchStub,
		calls,
		view,
		/** The next answer of a call: a refusal or data, `lost` before the server, `saved-lost` after it wrote. */
		plant(method: string, ending: string, answer: Answer | 'lost' | 'saved-lost') {
			planted.push({ method, ending, answer });
		},
		hold(method: string, ending: string) {
			held.push({
				method,
				ending,
				release: new Promise<void>((resolve) => releases.push(resolve))
			});
		},
		release() {
			releases.splice(0).forEach((resolve) => resolve());
		},
		callsOf: (method: string, ending: string) =>
			calls.filter((call) => call.method === method && call.path.endsWith(ending)),
		/** Somebody else of the team renews the category first. */
		race(category: StaffLicenseCategory) {
			const entry = categoryOf(category);
			grant(
				[{ category, term: { months: 6 }, basedOnLicenseId: entry.latestLicenseId }],
				undefined
			);
		}
	};
}

export type SampleLicensesServer = ReturnType<typeof sampleLicensesServer>;
