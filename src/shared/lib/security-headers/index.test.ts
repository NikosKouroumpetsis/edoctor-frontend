import { describe, expect, it } from 'vitest';
import { withSecurityHeaders } from './index';

const headersOf = (init: HeadersInit = {}, https = true) =>
	withSecurityHeaders(new Response('page', { headers: init }), { https }).headers;

describe('shared/lib/security-headers (Τ12)', () => {
	it('🔴 every answer says its type is final, sends only the origin elsewhere and closes what the site does not use', () => {
		const headers = headersOf();
		expect(headers.get('x-content-type-options')).toBe('nosniff');
		expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
		const permissions = headers.get('permissions-policy') ?? '';
		for (const closed of ['camera', 'microphone', 'payment', 'usb', 'serial', 'bluetooth']) {
			expect(permissions).toContain(`${closed}=()`);
		}
		expect(permissions).toContain('geolocation=(self)');
	});

	it('🔴 the cancel link’s own `no-referrer` stays: the secret is in its address', () => {
		expect(headersOf({ 'referrer-policy': 'no-referrer' }).get('referrer-policy')).toBe(
			'no-referrer'
		);
	});

	it('a deployed site is https alone for a year; a developer’s http one says nothing', () => {
		expect(headersOf().get('strict-transport-security')).toBe('max-age=31536000');
		expect(headersOf({}, false).has('strict-transport-security')).toBe(false);
	});
});
