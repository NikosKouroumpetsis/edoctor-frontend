import { describe, expect, it } from 'vitest';
import { readUserAgent, userAgentLabel } from '.';

/*
 * D-W63-13 · U-301.1 (wave 6.3, screen 124): «Chrome σε Mac» / «Safari σε iPhone» from the browser's own user agent, and
 * whether it is held in a hand («Αυτός ο browser»). Real user agents of each browser and system (no person's).
 */

const MAC_CHROME =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAC_SAFARI =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const MAC_FIREFOX =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0';
const WINDOWS_EDGE =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';
const WINDOWS_OPERA =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0';
const LINUX_FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';
const CHROMEBOOK =
	'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const IPHONE_SAFARI =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
const IPAD_OLD =
	'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
	'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const ANDROID_SAMSUNG =
	'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36';
const ANDROID_FIREFOX = 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0';

describe('D-W63-13 · the browser and its system, from its own user agent (shared, screen 124)', () => {
	it('each browser by its maker’s word — Edge, Opera and Samsung Internet before Chrome, Chrome on iOS too', () => {
		expect(readUserAgent(MAC_CHROME)).toEqual({
			browser: 'Chrome',
			system: 'Mac',
			handheld: false
		});
		expect(readUserAgent(MAC_SAFARI)).toEqual({
			browser: 'Safari',
			system: 'Mac',
			handheld: false
		});
		expect(readUserAgent(MAC_FIREFOX).browser).toBe('Firefox');
		expect(readUserAgent(WINDOWS_EDGE)).toEqual({
			browser: 'Edge',
			system: 'Windows',
			handheld: false
		});
		expect(readUserAgent(WINDOWS_OPERA).browser).toBe('Opera');
		expect(readUserAgent(LINUX_FIREFOX)).toEqual({
			browser: 'Firefox',
			system: 'Linux',
			handheld: false
		});
		expect(readUserAgent(CHROMEBOOK).system).toBe('ChromeOS');
		expect(readUserAgent(IPHONE_CHROME).browser).toBe('Chrome');
		expect(readUserAgent(ANDROID_SAMSUNG).browser).toBe('Samsung Internet');
		expect(readUserAgent(ANDROID_FIREFOX).browser).toBe('Firefox');
	});

	it('🔴 U-301.1: an iPhone, an iPad and an Android are held in a hand («Αυτός ο browser»); a computer is not', () => {
		expect(readUserAgent(IPHONE_SAFARI)).toEqual({
			browser: 'Safari',
			system: 'iPhone',
			handheld: true
		});
		expect(readUserAgent(IPAD_OLD)).toEqual({ browser: 'Safari', system: 'iPad', handheld: true });
		expect(readUserAgent(ANDROID_CHROME)).toEqual({
			browser: 'Chrome',
			system: 'Android',
			handheld: true
		});
		expect(readUserAgent(MAC_SAFARI).handheld).toBe(false);
		expect(readUserAgent(WINDOWS_EDGE).handheld).toBe(false);
	});

	it('an iPad asks for the desktop’s pages: a «Macintosh» with a touch screen of more than one point is an iPad', () => {
		expect(readUserAgent(MAC_SAFARI, 5)).toEqual({
			browser: 'Safari',
			system: 'iPad',
			handheld: true
		});
		expect(readUserAgent(MAC_SAFARI, 1).system).toBe('Mac');
		expect(readUserAgent(WINDOWS_EDGE, 10).system).toBe('Windows');
	});

	it('«Chrome σε Mac», «Safari σε iPhone» (in English «on»); one it does not name — «Browser σε …», the browser alone, «Browser»', () => {
		expect(userAgentLabel(readUserAgent(MAC_CHROME), 'el')).toBe('Chrome σε Mac');
		expect(userAgentLabel(readUserAgent(IPHONE_SAFARI), 'el')).toBe('Safari σε iPhone');
		expect(userAgentLabel(readUserAgent(ANDROID_SAMSUNG), 'el')).toBe(
			'Samsung Internet σε Android'
		);
		expect(userAgentLabel(readUserAgent(MAC_CHROME), 'en')).toBe('Chrome on Mac');
		expect(userAgentLabel({ browser: null, system: 'Mac', handheld: false }, 'el')).toBe(
			'Browser σε Mac'
		);
		expect(userAgentLabel({ browser: 'Firefox', system: null, handheld: false }, 'el')).toBe(
			'Firefox'
		);
		expect(userAgentLabel({ browser: null, system: null, handheld: false }, 'en')).toBe('Browser');
	});

	it('(negative) U-65.6: an empty, a made-up or an endless user agent names nothing it does not know — none of its text is kept', () => {
		expect(readUserAgent('')).toEqual({ browser: null, system: null, handheld: false });
		expect(readUserAgent('<script>alert(1)</script>')).toEqual({
			browser: null,
			system: null,
			handheld: false
		});
		// Past the first 512 characters nothing is read: a browser's word there names none.
		expect(readUserAgent(`${'x'.repeat(600)} Chrome/131.0 Macintosh`)).toEqual({
			browser: null,
			system: null,
			handheld: false
		});
		expect(readUserAgent(undefined as unknown as string)).toEqual({
			browser: null,
			system: null,
			handheld: false
		});
		const label = userAgentLabel(readUserAgent('Evil/1.0 <img src=x>'), 'el');
		expect(label).toBe('Browser');
	});
});
