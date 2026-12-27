/** Tests only: «now» of the samples, Saturday 26 December 2026, 15:00 Athens. */
export const SAMPLE_TEAM_NOW = Date.parse('2026-12-26T13:00:00.000Z');
/** Tests only: server ids of the made-up members (`…0a01`), invitations (`…0b01`) and sessions (`…0c01`). */
const idOf = (kind: string) => (index: number) =>
	`0193e000-0000-7000-8000-000000000${kind}${String(index).padStart(2, '0')}`;
export const sampleMemberId = idOf('a');
export const sampleInvitationId = idOf('b');
export const sampleSessionId = idOf('c');
export const SAMPLE_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
export const SAMPLE_CODES = [
	'4F7K-2QXM',
	'H9TD-8WRA',
	'P3VN-6JYC',
	'X8PB-5GEK',
	'R2MW-9DTF',
	'C6QH-3NPZ',
	'Y7KA-4VXS',
	'T5JG-7BPR'
];

type Row = Record<string, unknown>;
type Answer = { status: number; data?: unknown; body?: unknown };
type Call = { method: string; path: string; query: Record<string, string>; body: unknown };

const session = (index: number, patch: Row = {}): Row => ({
	sessionId: sampleSessionId(index),
	current: false,
	lastActiveAt: '2026-12-26T06:55:00.000Z',
	kind: 'WEB',
	os: 'WINDOWS',
	browser: 'CHROME',
	...patch
});

/** One member as the wire writes it (`StaffMemberDetail`); the list's answer leaves the last three fields out. */
export function sampleMember(index: number, patch: Row = {}): Row {
	return {
		tenantUserId: sampleMemberId(index),
		firstName: 'Ελένη',
		lastName: 'Παππά',
		role: 'ADMIN',
		email: 'eleni@example.gr',
		secondStepSince: '2026-11-03T09:00:00.000Z',
		lastSignInAt: '2026-12-26T07:12:00.000Z',
		isMe: false,
		recoveryCodesLeft: 8,
		keepsAccount: false,
		sessions: [],
		...patch
	};
}

/** The prototype's four members (`bo.js` `members`): the first is the admin who asks. */
export function sampleMembers(): Row[] {
	return [
		sampleMember(1, {
			isMe: true,
			sessions: [
				session(1, { current: true, os: 'MACOS' }),
				session(2, { os: 'IOS', browser: 'SAFARI', lastActiveAt: '2026-12-25T19:40:00.000Z' })
			]
		}),
		sampleMember(2, {
			firstName: 'Μάνος',
			lastName: 'Ρήγας',
			role: 'SEMI_ADMIN',
			email: 'manos@example.gr',
			lastSignInAt: '2026-12-26T06:55:00.000Z',
			sessions: [session(3)]
		}),
		sampleMember(3, {
			firstName: 'Μαρία',
			lastName: 'Κωστή',
			role: 'SUPPORT',
			email: 'maria@example.gr',
			secondStepSince: '2025-11-10T09:00:00.000Z',
			lastSignInAt: '2026-12-25T15:30:00.000Z',
			sessions: [session(4, { browser: 'EDGE' })]
		}),
		sampleMember(4, {
			firstName: null,
			lastName: null,
			role: 'SUPPORT',
			email: 'aris@example.gr',
			secondStepSince: null,
			lastSignInAt: null
		})
	];
}

/** One invitation as the wire writes it (`StaffInvitation`), sent yesterday at 16:20 and open until tomorrow. */
export function sampleInvitation(index: number, patch: Row = {}): Row {
	return {
		invitationId: sampleInvitationId(index),
		firstName: 'Θάνος',
		lastName: 'Βλάχος',
		email: 'thanos@example.gr',
		role: 'SUPPORT',
		sentAt: '2026-12-25T14:20:00.000Z',
		expiresAt: '2026-12-27T14:20:00.000Z',
		state: 'PENDING',
		...patch
	};
}

/**
 * The server of screens 142 and 144, stubbed at `fetch`: the team and my account as the contract writes them, every
 * write kept, and a refusal or an answer planted once per call (`refuse`, `plant`). Made-up people.
 */
export function sampleTeamServer(start: { members?: Row[]; invitations?: Row[] } = {}) {
	let members = start.members ?? sampleMembers();
	let invitations = start.invitations ?? [sampleInvitation(1)];
	const calls: Call[] = [];
	const planted: { method: string; ending: string; answer: Answer | 'lost' }[] = [];
	const ok = (data: unknown, status = 200): Answer => ({ status, data });
	const refusal = (status: number, errorCode = `EC${status}`, more: Row = {}): Answer => ({
		status,
		body: { errorCode, errorMessage: 'Refused', ...more }
	});
	const reply = ({ status, data, body }: Answer) =>
		new Response(JSON.stringify(body ?? { status: 'success', message: '', data: data ?? null }), {
			status
		});
	const listed = ({ recoveryCodesLeft, keepsAccount, sessions, ...member }: Row): Row => {
		void recoveryCodesLeft;
		void keepsAccount;
		void sessions;
		return member;
	};
	const me = () => members.find((member) => member.isMe === true);

	function memberCall(id: string, step: string | undefined, method: string, body: Row): Answer {
		const at = members.findIndex((member) => member.tenantUserId === id);
		if (at < 0) return refusal(404);
		if (method === 'GET') return ok(members[at]);
		if (step === 'remove') {
			members = members.filter((_, index) => index !== at);
			return ok({ tenantUserId: id });
		}
		const patch: Record<string, Row> = {
			role: { role: body.role },
			'second-step/reset': { secondStepSince: null, recoveryCodesLeft: 0, sessions: [] },
			'sign-out': { sessions: [] }
		};
		if (!step || !patch[step]) return refusal(404);
		members = members.map((member, index) =>
			index === at ? { ...member, ...patch[step] } : member
		);
		return ok(members[at]);
	}

	function invitationCall(id: string, step: string): Answer {
		const held = invitations.find((invitation) => invitation.invitationId === id);
		if (!held) return refusal(404);
		if (step === 'cancel') {
			invitations = invitations.filter((invitation) => invitation !== held);
			return ok({ invitationId: id });
		}
		// The same invitation with a new link: its id stays (`reports/be-team-parts.md`).
		const again = {
			...held,
			sentAt: '2026-12-26T13:00:00.000Z',
			expiresAt: '2026-12-28T13:00:00.000Z',
			state: 'PENDING'
		};
		invitations = invitations.map((invitation) => (invitation === held ? again : invitation));
		return ok(again);
	}

	function accountCall(method: string, path: string): Answer {
		const mine = me();
		if (method === 'GET' && path === '/auth/staff/me') {
			return ok({
				...listed(mine ?? {}),
				loginEmailMasked: 'e***i@example.gr',
				recoveryCodesLeft: 7
			});
		}
		if (path === '/auth/sessions/me') return ok({ sessions: mine?.sessions ?? [] });
		if (path.endsWith('/end') || path.endsWith('/end-others')) {
			const id = path.split('/').at(-2);
			members = members.map((member) =>
				member === mine
					? {
							...member,
							sessions: (member.sessions as Row[]).filter(
								(held) => held.current === true || (path.endsWith('/end') && held.sessionId !== id)
							)
						}
					: member
			);
			return ok({ ended: 1 });
		}
		if (path.endsWith('/password')) return ok({ success: true });
		if (path.endsWith('/replace/start')) {
			return ok({
				ticket: 'ticket-of-the-new-phone',
				secret: SAMPLE_SECRET,
				otpauthUri: `otpauth://totp/eDoctor:eleni?secret=${SAMPLE_SECRET}&issuer=eDoctor`
			});
		}
		return ok({ recoveryCodes: SAMPLE_CODES });
	}

	async function fetchStub(input: string | URL | Request, init?: RequestInit): Promise<Response> {
		const url = new URL(input instanceof Request ? input.url : String(input));
		const method = init?.method ?? 'GET';
		const path = url.pathname.replace(/^.*\/api\/v\d+/u, '');
		const body = (typeof init?.body === 'string' ? JSON.parse(init.body) : {}) as Row;
		calls.push({ method, path, query: Object.fromEntries(url.searchParams), body });
		const index = planted.findIndex(
			(entry) => entry.method === method && path.endsWith(entry.ending)
		);
		if (index >= 0) {
			const [{ answer }] = planted.splice(index, 1);
			if (answer === 'lost') throw new TypeError('Failed to fetch');
			return reply(answer);
		}
		if (path === '/staff-history') return reply(ok({ items: [], nextCursor: null }));
		if (path === '/auth/staff-team') {
			return reply(ok({ members: members.map(listed), invitations }));
		}
		if (path === '/auth/staff-team/invitations') {
			const sent = sampleInvitation(60, { ...body, sentAt: '2026-12-26T13:00:00.000Z' });
			invitations = [sent, ...invitations];
			return reply(ok(sent, 201));
		}
		const invitation = /^\/auth\/staff-team\/invitations\/([^/]+)\/(resend|cancel)$/u.exec(path);
		if (invitation) return reply(invitationCall(invitation[1], invitation[2]));
		const member = /^\/auth\/staff-team\/members\/([^/]+)(?:\/(.+))?$/u.exec(path);
		if (member) return reply(memberCall(member[1], member[2], method, body));
		return reply(accountCall(method, path));
	}

	return {
		fetch: fetchStub,
		calls,
		writes: () => calls.filter((call) => call.method !== 'GET'),
		/** The next call of this kind is refused, once. */
		refuse(method: string, ending: string, status: number, errorCode?: string, more?: Row) {
			planted.push({ method, ending, answer: refusal(status, errorCode, more) });
		},
		plant(method: string, ending: string, data: unknown) {
			planted.push({ method, ending, answer: ok(data) });
		},
		/** The next call of this kind gets no answer at all, once. */
		lose(method: string, ending: string) {
			planted.push({ method, ending, answer: 'lost' });
		},
		/** The team changed on the server while the page was open. */
		set(next: { members?: Row[]; invitations?: Row[] }) {
			members = next.members ?? members;
			invitations = next.invitations ?? invitations;
		}
	};
}
