import { ApiError } from '$shared/lib/http';
import type { StaffPartState } from './types';

/**
 * What a part draws of its read: the facts once they are there (a later read that fails never takes them away), else why
 * there are none. An ended session is still a wait: the frame leads to the sign-in.
 */
export function staffPartState(read: {
	data: unknown;
	isError: boolean;
	error: unknown;
}): StaffPartState {
	if (read.data !== undefined) return 'ready';
	if (!read.isError) return 'loading';
	const status = read.error instanceof ApiError ? read.error.status : 0;
	if (status === 401) return 'loading';
	if (status === 403) return 'denied';
	return status === 404 ? 'missing' : 'failed';
}
