import { queryOptions } from '@tanstack/svelte-query';
import type { ApiResponseData } from '$shared/lib/api-client';
import { httpSessionGet } from '$shared/lib/http';
import { isUuid } from '$shared/lib/ids';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';

type ReadinessView = ApiResponseData<'getDoctorActivationReadiness', 200>;
type BlockerCode = ReadinessView['blockers'][number]['code'];

/** The till's own blockers of the readiness, the contract's enum (`DoctorActivationBlockerCode`), nothing else. */
export type TillReadinessBlocker = Extract<
	BlockerCode,
	| 'PAYMENTS_SETUP_MISSING'
	| 'ESP_MISSING'
	| 'ESP_UNVERIFIED'
	| 'ERP_ISSUER_MISSING'
	| 'ERP_ISSUER_HQ_MISSING'
	| 'ERP_SERIES_MISSING'
	| 'ERP_PAYMENT_METHOD_MISSING'
>;

const TILL_BLOCKERS: readonly TillReadinessBlocker[] = [
	'PAYMENTS_SETUP_MISSING',
	'ESP_MISSING',
	'ESP_UNVERIFIED',
	'ERP_ISSUER_MISSING',
	'ERP_ISSUER_HQ_MISSING',
	'ERP_SERIES_MISSING',
	'ERP_PAYMENT_METHOD_MISSING'
];

/**
 * What the till reads of the doctor's readiness (D-W61-2I: the dot of a row of «Ρυθμίσεις ταμείου»): the codes of what
 * the till itself lacks, each once — never the marketplace's, never the facts behind them (U-65.6).
 */
export type TillReadinessFacts = { blockers: TillReadinessBlocker[] };

/** U-65.6: only the till's codes, each once; a broken answer blocks nothing it did not name. */
export function mapTillReadiness(view: ReadinessView | null | undefined): TillReadinessFacts {
	const blockers = Array.isArray(view?.blockers) ? view.blockers : [];
	const codes = blockers.flatMap((blocker) => {
		const code = (blocker as { code?: unknown } | null)?.code;
		const known = TILL_BLOCKERS.find((word) => word === code);
		return known ? [known] : [];
	});
	return { blockers: [...new Set(codes)] };
}

/** `GET /doctor/activation/readiness` for the session's own doctor, with the cookies. */
export async function getTillReadiness(signal?: AbortSignal): Promise<TillReadinessFacts> {
	return mapTillReadiness(
		await httpSessionGet<ReadinessView>('/doctor/activation/readiness', { signal })
	);
}

/**
 * 🔴 D-W61-2G · D-W61-2I: the till's own reader of the readiness (the module imports no other — the `booking` reader's
 * precedent, D-W53-91: the same read, its own facts), again when the page comes back to the front (a step set in another
 * tab shows at once); personal, gone at a sign-out. A refusal is an answer.
 */
export function tillReadinessQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.readiness(),
		queryFn: ({ signal }) => getTillReadiness(signal),
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W61-B0 · D-W61-B7 (screen 96): what one office of the doctor holds of a till, as the readiness answers it — its id
 * (a server id), whether it has a till (a branch at AADE) and how many active series it has. 🔴 D-W62-18 (screen 120,
 * `w62-b1` γύρος 2): whether its menu of payment works (`workingPaymentMethodExists`; only the server's own `false` says
 * it does not — a missing fact is no dot). 🔴 D-W63-04 (screen 124, `w63-b1` §5): a device of the office has a printer
 * whose last print failed (`printerAttention`, there only with the server's own `true` — never a blocker; absent, no dot).
 */
export type TillReadinessOffice = {
	officeId: string;
	till: boolean;
	series: number;
	payWorks: boolean;
	printerAttention?: true;
};

/** 🔴 D-W61-B0: the till's blockers (the one reader above) and each office's till, in the doctor's order of his offices. */
export type TillReadinessOfficesFacts = TillReadinessFacts & { offices: TillReadinessOffice[] };

// More offices than a doctor has: a broken answer, cut here.
const MAX_OFFICES = 50;

/** U-65.6: an office of the answer only with a server id, once; a count only a whole number from 0, else 0. */
function mapOffices(value: unknown): TillReadinessOffice[] {
	if (!Array.isArray(value)) return [];
	const offices: TillReadinessOffice[] = [];
	for (const entry of value.slice(0, MAX_OFFICES)) {
		const office = entry as Record<string, unknown> | null;
		const officeId = office?.officeId;
		if (typeof officeId !== 'string' || !isUuid(officeId)) continue;
		if (offices.some((known) => known.officeId === officeId)) continue;
		const series = office?.activeSeriesCount;
		offices.push({
			officeId,
			till: office?.branchExists === true,
			series: typeof series === 'number' && Number.isSafeInteger(series) && series > 0 ? series : 0,
			payWorks: office?.workingPaymentMethodExists !== false,
			...(office?.printerAttention === true ? { printerAttention: true as const } : {})
		});
	}
	return offices;
}

/** 🔴 D-W61-B0: the blockers (as `mapTillReadiness` reads them) and `facts.payments.offices`; nothing else is kept. */
export function mapTillReadinessOffices(
	view: ReadinessView | null | undefined
): TillReadinessOfficesFacts {
	const payments = (view?.facts as { payments?: { offices?: unknown } } | undefined)?.payments;
	return { ...mapTillReadiness(view), offices: mapOffices(payments?.offices) };
}

/**
 * 🔴 D-W61-B0 · D-W61-B7 (screen 96): the same read for the till's home, with each office's till — one request for the page,
 * under the readiness' root: what makes one old makes both. 🔴 D-W62-18 (screen 120): «Ρυθμίσεις ταμείου» (98) reads it too,
 * for the dot of «Τρόποι πληρωμής» (each office's menu), 🔴 D-W63-04 (screen 124) and of «Συσκευές και εκτυπωτές» (each
 * office's printers). Personal, again when the page comes back to the front; a refusal
 * is an answer.
 */
export function tillReadinessOfficesQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.readinessOffices(),
		queryFn: async ({ signal }) =>
			mapTillReadinessOffices(
				await httpSessionGet<ReadinessView>('/doctor/activation/readiness', { signal })
			),
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
