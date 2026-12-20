import { useQueryClient } from '@tanstack/svelte-query';
import { tillExportSendsQuery } from '$modules/till/api/accountant-export';
import { tillExportAddressOfSend, type TillExportAddress } from '$modules/till/lib/export';

/**
 * 🔴 D-W64-93 (screen 136's lines «Η εξαγωγή … στάλθηκε / δεν παραδόθηκε», card w64-w9): where a line of the export opens
 * 138 — the period of ITS send, read fresh from the history on the press (the line names the send by its id alone, never
 * its days); a send that is not among the last ones, or no answer, is none (`null`: 138 opens as it opens). Reads only.
 */
export function useTillExportSendPlace() {
	const client = useQueryClient();
	let reading = false;

	return {
		/** The address of 138 at one send's period and office, `null` when the history does not name it (or no answer). */
		async addressOf(sendId: string): Promise<TillExportAddress | null> {
			if (reading) return null;
			reading = true;
			try {
				const sends = await client.fetchQuery({ ...tillExportSendsQuery(), staleTime: 0 });
				const send = sends.find((entry) => entry.id === sendId);
				return send ? tillExportAddressOfSend(send) : null;
			} catch {
				return null;
			} finally {
				reading = false;
			}
		}
	};
}

export type TillExportSendPlace = ReturnType<typeof useTillExportSendPlace>;
