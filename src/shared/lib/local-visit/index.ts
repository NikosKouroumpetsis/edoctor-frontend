const LOCAL_HOSTNAMES: readonly string[] = ['localhost', '127.0.0.1'];
const PAGE_METHODS: readonly string[] = ['GET', 'HEAD'];
const HEALTH_PATH = '/healthz';

/**
 * A page request as the server got it. `host` is its own `Host` header (`event.url` shows `ORIGIN` whatever was asked),
 * `siteOrigin` is `PUBLIC_SITE_ORIGIN` or `null` when none is set, `deployed` a site people reach.
 */
export type LocalVisit = {
	deployed: boolean;
	siteOrigin: string | null;
	host: string | null;
	method: string;
	pathname: string;
	search: string;
};

function parseUrl(address: string): URL | null {
	try {
		return new URL(address);
	} catch {
		return null;
	}
}

/**
 * The site's own address of a page asked on this machine's `localhost`, or `null` when the request stays: the session
 * cookie belongs to the host, so a sign-in to an API on another host is lost there. Only to an `http:` site: the local
 * cluster, never the live one. The path is written INTO the configured origin, so `//evil.example` stays a path of it.
 */
export function siteAddressOfLocalVisit(visit: LocalVisit): string | null {
	if (visit.deployed || !visit.siteOrigin || !visit.host) return null;
	if (!PAGE_METHODS.includes(visit.method) || visit.pathname === HEALTH_PATH) return null;

	const asked = parseUrl(`http://${visit.host}`)?.hostname;
	const site = parseUrl(visit.siteOrigin);
	if (!asked || !LOCAL_HOSTNAMES.includes(asked)) return null;
	if (site?.protocol !== 'http:' || site.hostname === asked) return null;

	const address = new URL(site.origin);
	address.pathname = visit.pathname;
	address.search = visit.search;
	return address.href;
}
