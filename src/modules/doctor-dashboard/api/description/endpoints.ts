import { ApiError, httpSessionPatch, httpSessionPost } from '$shared/lib/http';

const TEXTS = '/doctor/profile/translations';
// 🔴 U-207.3: the page is written in Greek; its other languages are the server's.
const GREEK = 'el';

/** The document the server keeps, of plain paragraphs alone: words, never a mark, a link or an image. */
const documentOf = (paragraphs: readonly string[]) => ({
	blocks: paragraphs.map((text) => ({ type: 'paragraph', children: [{ text }] }))
});

/**
 * Wave 7.2 · screen 151 (U-207.2): the eDoctor team writes a doctor's Greek description; a doctor's own call is refused by
 * the server. A page without a Greek text yet gets one, under the name it is known by (`fullName`).
 */
export async function writeDoctorDescription(input: {
	paragraphs: readonly string[];
	fullName: string | null;
}): Promise<void> {
	const description = documentOf(input.paragraphs);
	if (await httpSessionPatch<unknown>(`${TEXTS}/${GREEK}`, { body: { description } })) return;
	if (!input.fullName) throw new ApiError('No Greek page', 0, TEXTS);
	await httpSessionPost<unknown>(TEXTS, {
		body: { language: GREEK, fullName: input.fullName, description }
	});
}
