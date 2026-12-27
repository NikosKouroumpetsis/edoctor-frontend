import type { LayoutServerLoad } from './$types';

/**
 * Wave 7.1 · screen 141 (`140-web-contract.md` §3): the documents of the backoffice are never kept by a cache, never indexed,
 * and the browser sends their addresses to nobody (a search may carry a mobile or a tax number) — on the first answer,
 * before any script. Nothing is read here: the cookies live on the API, so who is asking is the browser's question.
 */
export const load: LayoutServerLoad = ({ setHeaders }) => {
	setHeaders({
		'cache-control': 'no-store',
		'referrer-policy': 'no-referrer',
		'x-robots-tag': 'noindex, nofollow'
	});
};
