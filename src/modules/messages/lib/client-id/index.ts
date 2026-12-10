import { newUuid } from '$shared/lib/ids';

/** The id a message carries from the moment it is written, so a retry never doubles (U-84): a new v4 of the shared maker. */
export function newClientMessageId(): string {
	return newUuid();
}
