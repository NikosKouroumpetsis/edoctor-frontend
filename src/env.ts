import { defineEnvVars } from '@sveltejs/kit/env';

/** Every setting has a default in `src/shared/config`, so a missing one never stops the build (`src/hooks.server.ts` judges). */
const optional = (value: string | undefined): string | undefined => value;

/**
 * The settings this site reads from its environment, at run time. `public: true` reaches the browser: never a secret there.
 * Read them through `src/shared/config`, never directly; `documentation/development-workflow.md` says what each one does.
 */
export const variables = defineEnvVars({
	PUBLIC_API_BASE_URL: {
		public: true,
		schema: optional,
		description: 'The marketplace API as the browser reaches it (`{origin}/api/v1`).'
	},
	PUBLIC_APP_ENV: {
		public: true,
		schema: optional,
		description: '`development`, `test`, `preview` or `production`.'
	},
	PUBLIC_APP_VARIANT: {
		public: true,
		schema: optional,
		description: '`development`, `preview` or `production`.'
	},
	PUBLIC_SITE_ORIGIN: {
		public: true,
		schema: optional,
		description: 'The public origin of the site, the base of every absolute address.'
	},
	PUBLIC_SUPPORT_EMAIL: {
		public: true,
		schema: optional,
		description: 'The support mailbox of the public pages.'
	},
	PUBLIC_TENANT_SLUG: {
		public: true,
		schema: optional,
		description: 'The tenant every sign-in request names.'
	},
	API_INTERNAL_BASE_URL: {
		schema: optional,
		description:
			'The same API inside the cluster, for the server’s own reads. Never sent to a browser.'
	}
});
