import { vi } from 'vitest';

// Test stand-in for SvelteKit's `$app/forms` virtual module: a spy a spec can read (`vi.mocked(applyAction)`).
export const applyAction = vi.fn(async () => {});
