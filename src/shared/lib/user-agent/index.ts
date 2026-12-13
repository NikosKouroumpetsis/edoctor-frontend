import { browser as inBrowser } from '$app/environment';
import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/*
 * 🔴 D-W63-13 (wave 6.3, screen 124 · U-301.1): which browser this is and on what, read from the browser's own user agent —
 * «Chrome σε Mac», «Safari σε iPhone» — for a page that names «this computer» / «this browser». Read and said in the
 * browser alone: nothing of it is ever sent, stored or logged (U-65.6).
 */

/** The browsers named by their maker's word; any other is none. */
export type UserAgentBrowser =
	| 'Chrome'
	| 'Safari'
	| 'Firefox'
	| 'Edge'
	| 'Opera'
	| 'Samsung Internet';

/** The systems named by their maker's word; any other is none. */
export type UserAgentSystem =
	| 'Mac'
	| 'Windows'
	| 'Linux'
	| 'ChromeOS'
	| 'iPhone'
	| 'iPad'
	| 'Android';

/** What the user agent says — its browser and its system (`null` one it does not name), and whether it is held in a hand. */
export type UserAgentFacts = {
	browser: UserAgentBrowser | null;
	system: UserAgentSystem | null;
	handheld: boolean;
};

// A user agent is a few hundred characters; anything past this is not read (a bound on a value the browser hands in).
const USER_AGENT_MAX_LENGTH = 512;

// The order matters: Edge, Opera and Samsung Internet carry «Chrome/» too, and every browser of iOS carries «Safari/».
const BROWSERS: readonly [RegExp, UserAgentBrowser][] = [
	[/\bEdg(?:e|A|iOS)?\//u, 'Edge'],
	[/\b(?:OPR|OPiOS|Opera)\//u, 'Opera'],
	[/\bSamsungBrowser\//u, 'Samsung Internet'],
	[/\b(?:Firefox|FxiOS)\//u, 'Firefox'],
	[/\b(?:Chrome|CriOS|Chromium)\//u, 'Chrome'],
	[/\bVersion\/[\d.]+.*\bSafari\//u, 'Safari']
];

const SYSTEMS: readonly [RegExp, UserAgentSystem][] = [
	[/\biPhone\b|\biPod\b/u, 'iPhone'],
	[/\biPad\b/u, 'iPad'],
	[/\bAndroid\b/u, 'Android'],
	[/\bCrOS\b/u, 'ChromeOS'],
	[/\bMacintosh\b|\bMac OS X\b/u, 'Mac'],
	[/\bWindows\b/u, 'Windows'],
	[/\bLinux\b/u, 'Linux']
];

const HANDHELD: readonly UserAgentSystem[] = ['iPhone', 'iPad', 'Android'];

/**
 * A user agent read against closed lists: its browser, its system, and whether it is a phone or a tablet (iPhone, iPad,
 * Android). An iPad asks for the desktop's pages and says «Macintosh»: a Mac with a touch screen of more than one point is
 * an iPad. Anything it does not name is `null`; nothing of the text itself is kept.
 */
export function readUserAgent(userAgent: string, maxTouchPoints = 0): UserAgentFacts {
	const text = typeof userAgent === 'string' ? userAgent.slice(0, USER_AGENT_MAX_LENGTH) : '';
	const browser = BROWSERS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
	const named = SYSTEMS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
	const system = named === 'Mac' && maxTouchPoints > 1 ? 'iPad' : named;
	return { browser, system, handheld: system !== null && HANDHELD.includes(system) };
}

/** This browser's own facts (none on the server, where there is no browser). */
export function readThisUserAgent(): UserAgentFacts {
	if (!inBrowser || typeof navigator === 'undefined') {
		return { browser: null, system: null, handheld: false };
	}
	return readUserAgent(navigator.userAgent, navigator.maxTouchPoints ?? 0);
}

/**
 * «Chrome σε Mac» («Chrome on Mac»); a browser it does not name «Browser σε Mac»; a system it does not name the browser
 * alone; neither «Browser».
 */
export function userAgentLabel(facts: UserAgentFacts, locale: SupportedLocale): string {
	const options = { locale };
	const browser = facts.browser ?? m.user_agent_browser({}, options);
	return facts.system ? m.user_agent_on({ browser, system: facts.system }, options) : browser;
}
