import { error } from '@sveltejs/kit';
import { appEnv } from '$shared/config/env';
import type { PageServerLoad } from './$types';

/** The components' workshop is a page of the developers: a deployed site (`preview`, `production`) has none. */
export const load: PageServerLoad = () => {
	if (appEnv !== 'development' && appEnv !== 'test') error(404);
};
