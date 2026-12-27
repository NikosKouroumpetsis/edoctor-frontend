import type { Session } from '$shared/state/session';
import type { ProfileViewer } from '$modules/profile/types';

/**
 * Who reads a page of the «Προφίλ» (the tab, «Ρυθμίσεις λογαριασμού», «Απόρρητο»), as the session tells it (D-W45-05): a
 * member, a guest, or — until the browser has asked the session — the wait. A read that got no answer (an outage) is a
 * guest's: what a guest has there lives on the device and needs no server, so the page never waits on. Wave 7.1: a member
 * of the eDoctor team has no profile here, so «Απόρρητο» and «Εργαλεία τρίτων και cookies» are a guest's to them too.
 */
export function profileViewerOf(
	session: Pick<Session, 'isMember' | 'status' | 'readFailed'> | undefined
): ProfileViewer {
	if (session?.isMember) return 'member';
	if (!session || session.readFailed) return 'guest';
	return session.status === 'guest' || session.status === 'staff' ? 'guest' : 'waiting';
}
