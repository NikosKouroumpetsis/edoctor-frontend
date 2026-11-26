import { describe, expect, it } from 'vitest';
import { policyOrigin, withPolicyOrigins } from './index';

const POLICY =
	"default-src 'self'; script-src 'self' 'nonce-abc'; img-src 'self' data:; connect-src 'self' https://tiles.example";

describe('policyOrigin (U-243.2)', () => {
	it('the origin of an http(s) address, its path and query gone', () => {
		expect(policyOrigin('https://api.example.gr/api/v1?x=1')).toBe('https://api.example.gr');
		expect(policyOrigin('http://localhost:8080/api/v1')).toBe('http://localhost:8080');
		expect(policyOrigin('http://[::1]:8080/api')).toBe('http://[::1]:8080');
	});

	it('(negative) nothing for another scheme, a keyword or no address', () => {
		for (const address of [
			'javascript:alert(1)',
			'data:text/html,x',
			"'unsafe-inline'",
			'*',
			'api.example.gr',
			'',
			null,
			undefined
		]) {
			expect(policyOrigin(address), String(address)).toBeNull();
		}
	});
});

describe('withPolicyOrigins (U-243.2)', () => {
	it('adds the origin to the directives it names, once each', () => {
		const out = withPolicyOrigins(POLICY, ['connect-src', 'img-src'], ['http://localhost:8080']);
		expect(out).toBe(
			"default-src 'self'; script-src 'self' 'nonce-abc'; img-src 'self' data: http://localhost:8080; connect-src 'self' https://tiles.example http://localhost:8080"
		);
		expect(withPolicyOrigins(out, ['connect-src', 'img-src'], ['http://localhost:8080'])).toBe(out);
	});

	it('(negative) never touches a directive it does not name, nor adds one the policy lacks', () => {
		const out = withPolicyOrigins(POLICY, ['connect-src', 'frame-src'], ['https://api.example.gr']);
		expect(out).toContain("script-src 'self' 'nonce-abc';");
		expect(out).toContain("img-src 'self' data:;");
		expect(out).not.toContain('frame-src');
	});

	it('(negative) an origin that could change the policy is dropped: `;`, a space, a path, a keyword', () => {
		const tries = [
			"https://evil.example; script-src 'unsafe-inline'",
			'https://a.example https://b.example',
			'https://a.example/x',
			"'unsafe-inline'",
			'*',
			null
		];
		expect(withPolicyOrigins(POLICY, ['connect-src', 'script-src'], tries)).toBe(POLICY);
	});
});
