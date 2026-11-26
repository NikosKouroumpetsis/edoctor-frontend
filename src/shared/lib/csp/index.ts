/**
 * 🔴 U-243.2: the origin of an http(s) address (`https://api.example.gr/api/v1` ⇒ `https://api.example.gr`), or `null`
 * for anything else. The one shape a source added to the page's policy may take: no path, no `;`, no space, no keyword.
 */
export function policyOrigin(address: string | null | undefined): string | null {
	if (!address) return null;
	try {
		const url = new URL(address);
		return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
	} catch {
		return null;
	}
}

/**
 * 🔴 U-243.2: the policy with `origins` added, once each, to every directive of `directives` it already lists. A directive
 * it does not list stays absent (its `default-src` fallback is never widened); anything but an http(s) origin is dropped.
 */
export function withPolicyOrigins(
	policy: string,
	directives: readonly string[],
	origins: readonly (string | null)[]
): string {
	const added = origins.filter(
		(origin): origin is string => origin !== null && policyOrigin(origin) === origin
	);
	if (added.length === 0) return policy;
	return policy
		.split(';')
		.map((part) => part.trim())
		.filter(Boolean)
		.map((part) => {
			const sources = part.split(/\s+/u);
			if (!directives.includes(sources[0] ?? '')) return part;
			return [...sources, ...added.filter((origin) => !sources.includes(origin))].join(' ');
		})
		.join('; ');
}
