import { describe, expect, it } from 'vitest';
import { siteAddressOfLocalVisit, type LocalVisit } from './index';

const SITE = 'http://192.168.1.10:5173';

const addressOf = (visit: Partial<LocalVisit> = {}) =>
	siteAddressOfLocalVisit({
		deployed: false,
		siteOrigin: SITE,
		host: 'localhost:5173',
		method: 'GET',
		pathname: '/doctors/dr-athena',
		search: '?office=2',
		...visit
	});

describe('shared/lib/local-visit (one address: the site and its API on one host)', () => {
	it('🔴 a page on `localhost` or `127.0.0.1` opens on the site’s own host, its path and query kept', () => {
		const there = `${SITE}/doctors/dr-athena?office=2`;
		for (const host of ['localhost:5173', 'localhost', 'LOCALHOST:5173', '127.0.0.1:5173']) {
			expect(addressOf({ host }), host).toBe(there);
		}
		expect(addressOf({ method: 'HEAD' })).toBe(there);
		expect(addressOf({ pathname: '/', search: '' })).toBe(`${SITE}/`);
		expect(addressOf({ pathname: '/en/%CE%B1', search: '?q=%2F%2Fx&next=//y' })).toBe(
			`${SITE}/en/%CE%B1?q=%2F%2Fx&next=//y`
		);
	});

	it('🔴 (negative) never on a deployed site, never without the site’s address', () => {
		expect(addressOf({ deployed: true })).toBeNull();
		expect(addressOf({ siteOrigin: null })).toBeNull();
		expect(addressOf({ siteOrigin: 'http://' })).toBeNull();
	});

	it('🔴 (negative) never to an https site: a developer’s `localhost` does not open the live one', () => {
		expect(addressOf({ siteOrigin: 'https://edoctor.gr' })).toBeNull();
		expect(addressOf({ siteOrigin: 'https://stage.edoctor.gr' })).toBeNull();
	});

	it('🔴 (negative) the container’s check is answered on `localhost`', () => {
		expect(addressOf({ pathname: '/healthz', search: '' })).toBeNull();
		expect(addressOf({ pathname: '/healthz-page' })).not.toBeNull();
	});

	it('(negative) another host stays where it is, whatever it looks like', () => {
		for (const host of [
			'192.168.1.10:5173',
			'10.0.0.7:3000',
			'edoctor.invalid',
			'localhost.evil.example',
			'localhost@evil.example',
			'evil.example/localhost',
			' ',
			'',
			null
		]) {
			expect(addressOf({ host }), String(host)).toBeNull();
		}
	});

	it('(negative) a site that is itself on the asked host never turns back to it: no loop, any port', () => {
		expect(addressOf({ siteOrigin: 'http://localhost:5173', host: 'localhost:5174' })).toBeNull();
		expect(addressOf({ siteOrigin: 'http://localhost:5173', host: '127.0.0.1:5173' })).toBe(
			'http://localhost:5173/doctors/dr-athena?office=2'
		);
	});

	it('(negative) only a page is moved: a write is never sent elsewhere', () => {
		for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
			expect(addressOf({ method }), method).toBeNull();
		}
	});

	it('🔴 (negative) no path leaves the site’s origin', () => {
		for (const pathname of [
			'//evil.example',
			'///evil.example/x',
			'/\\evil.example',
			'\\\\evil.example',
			'@evil.example/x',
			'.evil.example',
			':80@evil.example',
			'https://evil.example/x',
			'/%2F%2Fevil.example'
		]) {
			const address = addressOf({ pathname });
			expect(address, pathname).not.toBeNull();
			expect(new URL(address ?? '').origin, pathname).toBe(SITE);
		}
		expect(addressOf({ pathname: '//evil.example', search: '' })).toBe(`${SITE}//evil.example`);
	});
});
