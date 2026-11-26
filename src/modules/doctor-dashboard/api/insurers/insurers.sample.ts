import type { DoctorInsurerOptionsView, DoctorInsurersView } from './types';

type Line = [id: string, group: 'PUBLIC_FUND' | 'PRIVATE', el: string, en: string];

/** The server's own catalogue (`backend/src/shared/config/insurers/catalogue.json`, D-W53-50), in its order. */
const LINES: readonly Line[] = [
	['EOPYY', 'PUBLIC_FUND', 'ΕΟΠΥΥ', 'EOPYY'],
	['EDOEAP', 'PUBLIC_FUND', 'ΕΔΟΕΑΠ', 'EDOEAP'],
	['EYDAP_ETEAM', 'PUBLIC_FUND', 'ΕΥΔΑΠ-ΕΤΕΑΜ', 'EYDAP-ETEAM'],
	[
		'ARMED_FORCES_COAST_GUARD',
		'PUBLIC_FUND',
		'Στρατιωτικών-Λιμενικών',
		'Armed Forces and Coast Guard'
	],
	['BANK_OF_GREECE', 'PUBLIC_FUND', 'Τράπεζα της Ελλάδος', 'Bank of Greece'],
	['YETHA', 'PUBLIC_FUND', 'ΥΕΘΑ', 'YETHA'],
	['ALLIANZ_EUROPEAN_RELIANCE', 'PRIVATE', 'Allianz Ευρωπαϊκή Πίστη', 'Allianz European Reliance'],
	['EUROLIFE', 'PRIVATE', 'Eurolife', 'Eurolife'],
	['GENERALI', 'PRIVATE', 'Generali', 'Generali'],
	['GROUPAMA', 'PRIVATE', 'Groupama Ασφαλιστική', 'Groupama Insurance'],
	['INTERAMERICAN', 'PRIVATE', 'Interamerican', 'Interamerican'],
	['INTERNATIONAL_LIFE', 'PRIVATE', 'International Life', 'International Life'],
	['METLIFE', 'PRIVATE', 'MetLife', 'MetLife'],
	['NN_ORANGE_CROSS', 'PRIVATE', 'NN Orange Cross', 'NN Orange Cross'],
	['NN_ORANGE_HEALTH', 'PRIVATE', 'NN Orange Health', 'NN Orange Health'],
	['NN_PIRAEUS', 'PRIVATE', 'NN Πειραιώς', 'NN Piraeus'],
	['ETHNIKI_INSURANCE', 'PRIVATE', 'Εθνική Ασφαλιστική', 'Ethniki Insurance']
];

const EOPYY_LONG = {
	el: 'Εθνικός Οργανισμός Παροχής Υπηρεσιών Υγείας',
	en: 'National Organisation for the Provision of Health Services'
};

/** The server's own `normalized`: the name in lower case, without accents. */
const normalized = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Tests only: `GET /doctor/profile/insurers/options` as the contract writes it — the server's own 17 (never a made-up
 * insurer), named in `lang`, the long name only on EOPYY.
 */
export function sampleInsurerOptions(lang: 'el' | 'en' = 'el'): DoctorInsurerOptionsView {
	return LINES.map(([id, group, el, en]) => {
		const name = lang === 'en' ? en : el;
		return {
			id,
			name,
			group,
			description: id === 'EOPYY' ? EOPYY_LONG[lang] : null,
			normalized: normalized(name)
		};
	});
}

/**
 * Tests only: `GET /doctor/profile/insurers` as the contract writes it — the given ids in the catalogue's order, each
 * with its offices (`[]` every office), named in Greek.
 */
export function sampleInsurers(
	picks: readonly { id: string; officeIds?: string[] }[]
): DoctorInsurersView {
	return LINES.flatMap(([id, group, el]) => {
		const pick = picks.find((entry) => entry.id === id);
		return pick ? [{ id, name: el, group, officeIds: pick.officeIds ?? [] }] : [];
	});
}

type SampleAnswer = { status: number; data?: unknown; body?: unknown };
type SampleCall = {
	method: string;
	path: string;
	search: string;
	body: unknown;
	credentials: RequestCredentials | undefined;
	cache: RequestCache | undefined;
};
type SamplePick = { id: string; officeIds?: string[] };

const ID = /^[A-Z][A-Z0-9_]{1,39}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * Tests only: the API of screen 88 as `w53-b3` writes it, in memory, for a made-up doctor — the catalogue (in the
 * language asked), the doctor's insurers, the doctor's offices (`offices`: items of `GET /doctor/profile/offices`), and
 * `PUT` of the whole choice (another field, more than 17, an id out of shape, one twice ⇒ 422; an id the catalogue
 * does not hold ⇒ 422 with the server's marker; an office that is not the doctor's ⇒ 403; every office ⇒ `[]`). Every
 * call is kept (`calls`); `refuse` plants the answer of the next call of a kind, `hold` keeps the next write on its way
 * until `release()`. `fetch` is handed to `vi.stubGlobal`.
 */
export function sampleInsurersServer(start: { picks?: SamplePick[]; offices: () => unknown[] }) {
	let picks: SamplePick[] = [...(start.picks ?? [])];
	const calls: SampleCall[] = [];
	const planted: { method: string; ending: string; answer: SampleAnswer }[] = [];
	let held: (() => void) | null = null;
	let holdNext = false;

	const reply = ({ status, data, body }: SampleAnswer) =>
		new Response(
			JSON.stringify(
				body ?? { status: status < 400 ? 'success' : 'error', message: '', data: data ?? null }
			),
			{ status }
		);
	const refusal = (status: number, errorMessage: string): SampleAnswer => ({
		status,
		body: { errorCode: `EC${status}`, errorMessage }
	});
	const officeIds = () =>
		start
			.offices()
			.map((item) => (item as { office?: { id?: string } }).office?.id)
			.filter((id): id is string => typeof id === 'string');

	function replace(body: unknown): SampleAnswer {
		const sent = (body as { insurers?: unknown } | null)?.insurers;
		const keys = Object.keys((body ?? {}) as object);
		const items = Array.isArray(sent) ? sent : [];
		const shaped =
			Array.isArray(sent) &&
			keys.length === 1 &&
			sent.length <= 17 &&
			items.every((item) => {
				if (typeof item !== 'object' || item === null) return false;
				const fields = Object.keys(item);
				const { id, officeIds: offices } = item as { id?: unknown; officeIds?: unknown };
				return (
					fields.every((field) => field === 'id' || field === 'officeIds') &&
					typeof id === 'string' &&
					ID.test(id) &&
					(offices === undefined ||
						(Array.isArray(offices) &&
							offices.length <= 10 &&
							new Set(offices).size === offices.length &&
							offices.every((office) => typeof office === 'string' && UUID.test(office))))
				);
			});
		if (!shaped) return refusal(422, 'Validation Error: insurers is out of shape.');
		const ids = items.map((item) => (item as SamplePick).id);
		if (new Set(ids).size !== ids.length) {
			return refusal(422, 'Validation Error: insurers must not repeat an insurer.');
		}
		if (ids.some((id) => !LINES.some(([known]) => known === id))) {
			return refusal(422, 'Validation Error: DOCTOR_INSURER_NOT_IN_CATALOGUE');
		}
		const own = officeIds();
		if (
			items.some((item) =>
				((item as SamplePick).officeIds ?? []).some((office) => !own.includes(office))
			)
		) {
			return refusal(403, 'Forbidden: office is not accessible to this account.');
		}
		picks = items.map((item) => {
			const { id, officeIds: offices = [] } = item as SamplePick;
			const ordered = own.filter((office) => offices.includes(office));
			return { id, officeIds: ordered.length === own.length ? [] : ordered };
		});
		return { status: 200, data: sampleInsurers(picks) };
	}

	async function fetchStub(input: string | URL | Request, init?: RequestInit): Promise<Response> {
		const url = new URL(input instanceof Request ? input.url : String(input));
		const method = init?.method ?? 'GET';
		const path = url.pathname.replace(/^.*\/api\/v\d+/u, '');
		const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
		calls.push({
			method,
			path,
			search: url.search,
			body,
			credentials: init?.credentials,
			cache: init?.cache
		});
		if (method !== 'GET' && holdNext) {
			holdNext = false;
			await new Promise<void>((resolve) => (held = resolve));
		}
		const index = planted.findIndex(
			(entry) => entry.method === method && path.endsWith(entry.ending)
		);
		if (index >= 0) return reply(planted.splice(index, 1)[0].answer);
		const lang = new URLSearchParams(url.search).get('lang') === 'en' ? 'en' : 'el';
		if (method === 'GET' && path === '/doctor/profile/insurers/options') {
			return reply({ status: 200, data: sampleInsurerOptions(lang) });
		}
		if (method === 'GET' && path === '/doctor/profile/insurers') {
			return reply({ status: 200, data: sampleInsurers(picks) });
		}
		if (method === 'PUT' && path === '/doctor/profile/insurers') return reply(replace(body));
		if (method === 'GET' && path === '/doctor/profile/offices') {
			return reply({ status: 200, data: start.offices() });
		}
		return reply(refusal(404, 'Resource not found'));
	}

	return {
		fetch: fetchStub,
		calls,
		/** The insurers the server keeps now. */
		picks: () => picks.map((pick) => ({ id: pick.id, officeIds: [...(pick.officeIds ?? [])] })),
		/** Another tab saved: what the next reads find. */
		set(next: SamplePick[]) {
			picks = [...next];
		},
		/** The next call of `method` whose path ends with `ending` is answered with this. */
		refuse(method: string, ending: string, status: number, errorMessage = 'Refused') {
			planted.push({ method, ending, answer: refusal(status, errorMessage) });
		},
		/** The next write stays on its way until `release()`. */
		hold() {
			holdNext = true;
		},
		release() {
			held?.();
			held = null;
		},
		callsOf: (method: string, ending = '') =>
			calls.filter((call) => call.method === method && call.path.endsWith(ending))
	};
}

export type SampleInsurersServer = ReturnType<typeof sampleInsurersServer>;
