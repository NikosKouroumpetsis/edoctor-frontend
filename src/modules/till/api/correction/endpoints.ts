import { httpSessionGet, httpSessionPatch, httpSessionPost } from '$shared/lib/http';
import { TILL_DOCUMENT_PATH } from '$modules/till/api/issued';
import { mapTillNextNumber } from './map';
import type {
	TillFix,
	TillFixCancelBody,
	TillFixCounterpartBody,
	TillFixIssueDateBody,
	TillFixRestoreBody,
	TillFixSeriesNumberBody,
	TillNextNumber,
	TillNextNumberView
} from './types';

const documentPath = (documentId: string) =>
	`${TILL_DOCUMENT_PATH}/${encodeURIComponent(documentId)}`;

/**
 * 🔴 D-W64-51 … 55 (screen 134 «Διόρθωση»): ONE write on a refused document of the session's doctor, by its id (escaped),
 * with the cookies and its reason — «Ξανά αποστολή» (`restore-transmission`), «Αλλαγή ημερομηνίας» (`issue-date`), «Αλλαγή
 * πελάτη» (`counterpart`: a stored customer by its id alone, D-W64-52), «Αλλαγή αριθμού» (`series-number`: the number the
 * doctor saw), «Ακύρωση της απόδειξης» (`cancel`). Nothing of the answer is kept: the page reads the document again.
 */
export async function correctTillDocument(
	documentId: string,
	fix: TillFix,
	reason: string
): Promise<void> {
	const path = documentPath(documentId);
	switch (fix.kind) {
		case 'restore': {
			const body: TillFixRestoreBody = { reason };
			await httpSessionPost<unknown>(`${path}/actions/restore-transmission`, { body });
			return;
		}
		case 'issue-date': {
			const body: TillFixIssueDateBody = { issueDate: fix.issueDate, reason };
			await httpSessionPatch<unknown>(`${path}/issue-date`, { body });
			return;
		}
		case 'counterpart': {
			const body: TillFixCounterpartBody = { counterpart: { id: fix.traderId }, reason };
			await httpSessionPatch<unknown>(`${path}/counterpart`, { body });
			return;
		}
		case 'series-number': {
			const body: TillFixSeriesNumberBody = { number: fix.number, reason };
			await httpSessionPatch<unknown>(`${path}/series-number`, { body });
			return;
		}
		case 'cancel': {
			const body: TillFixCancelBody = { reason };
			await httpSessionPost<unknown>(`${path}/actions/cancel`, { body });
			return;
		}
	}
}

/**
 * 🔴 D-W64-51 (screen 134 «Αλλαγή αριθμού»): the next free number of ONE refused document's own series, with the cookies — a
 * read that reserves nothing; `null` for an answer that is none.
 */
export async function getTillNextSeriesNumber(
	documentId: string,
	signal?: AbortSignal
): Promise<TillNextNumber | null> {
	return mapTillNextNumber(
		await httpSessionGet<TillNextNumberView>(`${documentPath(documentId)}/next-series-number`, {
			signal
		})
	);
}
