/** What the site itself uses of the device: the map's «near me», and the full screen of an article's video. */
const PERMISSIONS = [
	'geolocation=(self)',
	'fullscreen=(self "https://www.youtube-nocookie.com" "https://player.vimeo.com")',
	'camera=()',
	'microphone=()',
	'payment=()',
	'usb=()',
	'serial=()',
	'bluetooth=()'
].join(', ');

const ONE_YEAR_SECONDS = 31_536_000;

/**
 * Τ12: the headers every answer of the site carries beside its policy (`src/shared/config/csp.ts`). One the page set itself
 * stays (the cancel link's `referrer-policy: no-referrer`). `https` is a deployed site: from then on the browser asks for
 * this host over https alone; its subdomains are not spoken for here.
 */
export function withSecurityHeaders(response: Response, { https }: { https: boolean }): Response {
	const { headers } = response;
	headers.set('x-content-type-options', 'nosniff');
	headers.set('permissions-policy', PERMISSIONS);
	if (!headers.has('referrer-policy')) {
		headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	}
	if (https) headers.set('strict-transport-security', `max-age=${ONE_YEAR_SECONDS}`);
	return response;
}
