import type { Handle, HandleFetch, ServerInit } from '@sveltejs/kit/hooks';
import { redirect, type RequestEvent } from '@sveltejs/kit';
import { building } from '$app/env';
import { getTextDirection } from '$paraglide/runtime';
import { paraglideMiddleware } from '$paraglide/server';
import { getApiBaseUrl } from '$shared/config/api';
import { internalApiRequest } from '$shared/config/api-internal.server';
import { appEnv, doctorModeStorageKey, preferencesStorageKey } from '$shared/config/env';
import { getConfiguredSiteOrigin } from '$shared/config/site';
import { policyOrigin, withPolicyOrigins } from '$shared/lib/csp';
import { siteAddressOfLocalVisit } from '$shared/lib/local-visit';
import { withSecurityHeaders } from '$shared/lib/security-headers';
import { canonicalGreekPath } from '$shared/preferences/i18n';

const POLICY_HEADER = 'content-security-policy';
const API_DIRECTIVES = ['connect-src', 'img-src'] as const;
/** A site people reach (`preview`, `production`), not a developer's machine or a test. */
const deployed = appEnv === 'preview' || appEnv === 'production';

/**
 * A deployed site without its API's https address does not start: its default is the developer's `http://localhost:8080`,
 * so every page would come out empty with no error at all. `PUBLIC_APP_ENV=development` runs a build on one's own machine.
 */
export const init: ServerInit = () => {
	if (!deployed || building) return;
	if (policyOrigin(getApiBaseUrl())?.startsWith('https://')) return;
	throw new Error(
		`PUBLIC_API_BASE_URL must be the API's https address when PUBLIC_APP_ENV is ${appEnv}.`
	);
};

/** Τ18: the pages' own reads of the API stay inside the cluster. */
export const handleFetch: HandleFetch = ({ request, fetch }) => fetch(internalApiRequest(request));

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

/**
 * 🔴 The local Kubernetes serves the site and its API on the Mac's network address: a page opened there on `localhost` goes
 * to that address (`siteAddressOfLocalVisit`), so its sign-in is kept. Never on a deployed site, nor on `bun run dev`,
 * which is given no `PUBLIC_SITE_ORIGIN`; the target is only ever that setting.
 */
function leaveLocalhost({ url, request, isDataRequest }: RequestEvent): void {
	if (isDataRequest) return;
	const siteOrigin = getConfiguredSiteOrigin();
	const address = siteAddressOfLocalVisit({
		deployed,
		siteOrigin,
		host: request.headers.get('host'),
		method: request.method,
		pathname: url.pathname,
		search: url.search
	});
	if (siteOrigin !== null && address !== null) redirect(307, address, { external: [siteOrigin] });
}

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ locale }) =>
		resolve(event, {
			transformPageChunk: ({ html }) =>
				html
					.replace('%paraglide.lang%', locale)
					.replace('%paraglide.dir%', getTextDirection(locale))
					.replace('%edoctor.preferences.key%', preferencesStorageKey)
					.replace('%edoctor.doctor-mode.key%', doctorModeStorageKey)
		})
	);

export const handle: Handle = async ({ event, resolve }) => {
	const { pathname, search } = event.url;

	leaveLocalhost(event);

	// 🔴 D-W3-38: `/el/…` ⇒ the Greek canonical `/…`, with ONE leading `/` (never `//host`), the query kept.
	const canonicalPath = canonicalGreekPath(pathname);
	if (canonicalPath !== null) redirect(308, `${canonicalPath}${search}`);

	return withSecurityHeaders(withApiOrigin(await handleParaglide({ event, resolve })), {
		https: deployed
	});
};
