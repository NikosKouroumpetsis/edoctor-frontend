import type { RequestHandler } from './$types';

/** This server answers (the container's readiness and liveness checks). It asks nothing of the API: its fall is not ours. */
export const GET: RequestHandler = () =>
	new Response('ok', { headers: { 'cache-control': 'no-store', 'content-type': 'text/plain' } });
