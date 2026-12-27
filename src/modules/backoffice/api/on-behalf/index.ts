import { openOnBehalf, type OnBehalfCall, type OnBehalfVerdict } from '$shared/lib/http';
import { throughStaffSession } from '$modules/backoffice/api/client';

/**
 * The routes that take `X-Doctor-Account` (`api-contract.md` §Η.2, `be-setup-parts.md` §1), a closed list by method: the
 * sign-up without the email's code, the profile without the terms, the services, the hours, and the lists they choose from.
 */
const ACCOUNT_ROUTES: Record<OnBehalfCall['method'], readonly string[]> = {
	GET: [
		'/doctor/onboarding',
		'/doctor/me/profile',
		'/doctor/activation/readiness',
		'/doctor/profile/base',
		'/doctor/profile/account',
		'/doctor/profile/translations',
		'/doctor/profile/translations/:language',
		'/doctor/profile/offices',
		'/doctor/profile/offices/:id',
		'/doctor/profile/images',
		'/doctor/profile/images/:id',
		'/doctor/profile/credentials',
		'/doctor/profile/specializations',
		'/doctor/profile/specializations/options',
		'/doctor/profile/insurers',
		'/doctor/profile/insurers/options',
		'/doctor/profile/speak-languages',
		'/doctor/profile/speak-languages/:id',
		'/doctor/profile/qualifications',
		'/doctor/profile/qualifications/:id',
		'/doctor/profile/qualifications/:id/document',
		'/doctor/profile/liability/contract',
		'/doctor-service/allowed-services',
		'/doctor-service/doctor-services',
		'/doctor-service/doctor-services/:id',
		'/availability/availabilities',
		'/availability/availabilities/:id',
		'/availability/availabilities/:id/overrides',
		'/availability/vacations',
		'/professional/professionals',
		'/professional/professionals/:id'
	],
	POST: [
		'/doctor/onboarding/start',
		'/doctor/onboarding/basic-info',
		'/doctor/onboarding/professional',
		'/doctor/onboarding/service-pricing',
		'/doctor/onboarding/license',
		'/doctor/onboarding/calendar',
		'/doctor/onboarding/office',
		'/doctor/onboarding/liability',
		'/doctor/onboarding/payments-interest',
		'/doctor/onboarding/activation-intent',
		'/doctor/onboarding/complete',
		'/doctor/profile/translations',
		'/doctor/profile/offices',
		'/doctor/profile/offices/:id/images',
		'/doctor/profile/images',
		'/doctor/profile/images/:id/translations',
		'/doctor/profile/speak-languages',
		'/doctor/profile/qualifications',
		'/doctor/profile/qualifications/:id/translations',
		'/doctor-service/doctor-services',
		'/availability/availabilities',
		'/availability/availabilities/:id/overrides',
		'/availability/availabilities/:id/schedule/outside-appointments',
		'/availability/availabilities/:id/days/:date/outside-appointments',
		'/availability/vacations',
		'/availability/vacations/outside-appointments',
		'/location/address-search/suggestions',
		'/location/address-search/details'
	],
	PUT: [
		'/doctor/onboarding/notification-email',
		'/doctor/profile/professional',
		'/doctor/profile/offices/:id/images/order',
		'/doctor/profile/images/order',
		'/doctor/profile/credentials',
		'/doctor/profile/specializations',
		'/doctor/profile/insurers',
		'/doctor/profile/liability/contract',
		'/doctor/profile/speak-languages',
		'/doctor-service/doctor-services/order',
		'/doctor-service/doctor-services/:id/translations/:language',
		'/availability/availabilities/:id/schedule',
		'/availability/availabilities/:id/days/:date'
	],
	PATCH: [
		'/doctor/profile/base',
		'/doctor/profile/translations/:language',
		'/doctor/profile/offices/:id',
		'/doctor/profile/offices/:id/images/:image',
		'/doctor/profile/images/:id',
		'/doctor/profile/images/:id/translations/:language',
		'/doctor/profile/speak-languages/:id',
		'/doctor/profile/qualifications/:id',
		'/doctor/profile/qualifications/:id/translations/:language',
		'/doctor-service/doctor-services/:id',
		'/availability/availabilities/:id',
		'/availability/availabilities/:id/overrides/:override'
	],
	DELETE: [
		'/doctor/onboarding/notification-email/pending',
		'/doctor/profile/translations/:language',
		'/doctor/profile/offices/:id',
		'/doctor/profile/offices/:id/images/:image',
		'/doctor/profile/images/:id',
		'/doctor/profile/images/:id/translations/:language',
		'/doctor/profile/liability/contract',
		'/doctor/profile/speak-languages/:id',
		'/doctor/profile/qualifications/:id',
		'/doctor/profile/qualifications/:id/translations/:language',
		'/doctor-service/doctor-services/:id',
		'/doctor-service/doctor-services/:id/translations/:language',
		'/availability/availabilities/:id',
		'/availability/availabilities/:id/overrides/:override',
		'/availability/availabilities/:id/days/:date',
		'/availability/vacations/:id'
	]
};

/** Whether a path is one of the routes, segment by segment; `:word` is any one segment. */
function isOneOf(routes: readonly string[], path: string): boolean {
	const asked = path.split('/');
	return routes.some((route) => {
		const words = route.split('/');
		return (
			words.length === asked.length &&
			words.every((word, at) => (word.startsWith(':') ? asked[at] !== '' : word === asked[at]))
		);
	});
}

/** The calls of the team itself, which go on as they are beside a doctor's pages: the session, the card, the licences … */
const STAFF_ROUTES =
	/^\/(?:auth\/|license\/|staff-history(?:\/|$)|notification\/backoffice\/|doctor\/backoffice\/|doctor\/activation\/[^/]+\/verification$)/u;

/** A question that only looks for something, sent as a `POST` for what its body holds: nothing of the doctor changed. */
const QUESTIONS = /\/(?:outside-appointments|address-search\/(?:suggestions|details))$/u;

/**
 * Whose a call is while a doctor's pages are open for the team: the doctor's on the closed list, the team's own, and
 * everything else nobody's — the calendar's connection, the terms, the messages of whoever is signed in are not touched.
 */
export function judgeOnBehalfCall({ method, path }: OnBehalfCall): OnBehalfVerdict {
	if (STAFF_ROUTES.test(path)) return 'own';
	return isOneOf(ACCOUNT_ROUTES[method], path) ? 'account' : 'refused';
}

/**
 * Wave 7.2 · screens 150, 151: from `onOpen` until the answer of this function is called, the calls of a doctor's own pages
 * are for `tenantUserId`, through the team's session. `onWritten` hears of each change the server took.
 */
export function openDoctorAccount(options: {
	tenantUserId: string;
	busy: () => boolean;
	onOpen: () => void;
	onWritten: () => void;
}): () => void {
	return openOnBehalf(
		{
			account: options.tenantUserId,
			judge: judgeOnBehalfCall,
			run: throughStaffSession,
			busy: options.busy,
			onWritten: ({ path }) => {
				if (!QUESTIONS.test(path)) options.onWritten();
			}
		},
		options.onOpen
	);
}
