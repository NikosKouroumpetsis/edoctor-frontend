import * as values from '$app/env/public';

type PublicEnv = Partial<Record<keyof typeof values, string>>;

/** The public settings of `src/env.ts` as one object, so the config reads them in one place and a test sets its own. */
export const env: PublicEnv = { ...values };
