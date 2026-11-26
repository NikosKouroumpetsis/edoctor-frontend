import type { Handle } from '@sveltejs/kit';
import { redirect } from '@sveltejs/kit';
import { getTextDirection } from '$paraglide/runtime';
import { paraglideMiddleware } from '$paraglide/server';
import { getApiBaseUrl } from '$shared/config/api';
import { doctorModeStorageKey, preferencesStorageKey } from '$shared/config/env';
import { policyOrigin, withPolicyOrigins } from '$shared/lib/csp';
import { canonicalGreekPath } from '$shared/preferences/i18n';

const POLICY_HEADER = 'content-security-policy';
const API_DIRECTIVES = ['connect-src', 'img-src'] as const;

/**
 * 🔴 U-243.2: a page's policy (`kit.csp`, fixed at build) also lets the browser reach the API this server is run with
 * (`PUBLIC_API_BASE_URL`, read at run time): its reads, and with LOCAL storage its images. Other answers are untouched.
 */
function withApiOrigin(response: Response): Response {
	const policy = response.headers.get(POLICY_HEADER);
	if (policy) {
		response.headers.set(
			POLICY_HEADER,
			withPolicyOrigins(policy, API_DIRECTIVES, [policyOrigin(getApiBaseUrl())])
		);
	}
	return response;
}

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) => {
		event.request = request;

		return resolve(event, {
			transformPageChunk: ({ html }) =>
				html
					.replace('%paraglide.lang%', locale)
					.replace('%paraglide.dir%', getTextDirection(locale))
					.replace('%edoctor.preferences.key%', preferencesStorageKey)
					.replace('%edoctor.doctor-mode.key%', doctorModeStorageKey)
		});
	});

export const handle: Handle = async ({ event, resolve }) => {
	const { pathname, search } = event.url;

	// 🔴 D-W3-38: `/el/…` ⇒ the Greek canonical `/…`, with ONE leading `/` (never `//host`), the query kept.
	const canonicalPath = canonicalGreekPath(pathname);
	if (canonicalPath !== null) redirect(308, `${canonicalPath}${search}`);

	return withApiOrigin(await handleParaglide({ event, resolve }));
};
