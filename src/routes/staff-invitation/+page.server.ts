import type { PageServerLoad } from './$types';

/**
 * Wave 7.1 · screen 140: the page an invited member of the eDoctor team opens from the email
 * (`/staff-invitation#<token>`). The token is in the fragment, so neither this server nor its log ever sees it; the
 * document is kept by no cache, indexed by nobody, and the browser sends its address to nobody (as the cancel link's).
 */
export const load: PageServerLoad = ({ setHeaders }) => {
	setHeaders({
		'cache-control': 'no-store',
		'referrer-policy': 'no-referrer',
		'x-robots-tag': 'noindex, nofollow'
	});
};
