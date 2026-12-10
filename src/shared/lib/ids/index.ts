const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * 🔴 U-65.6: whether `value` is a server id (every id of the API is a UUID, `@db.Uuid`), read at an address's boundary
 * before a route takes it — anything else is no page.
 */
export function isUuid(value: string): boolean {
	return UUID.test(value);
}

/**
 * A new random v4 UUID (U-84 · D-W62-BD: a message's id, a payment's reservation key). The page's secure context has
 * `randomUUID`; elsewhere (an address with no TLS in development) the same v4 from the same source of randomness.
 */
export function newUuid(): string {
	if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	bytes[6] = (bytes[6] & 0x0f) | 0x40;
	bytes[8] = (bytes[8] & 0x3f) | 0x80;
	const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
