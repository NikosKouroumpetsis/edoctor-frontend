/** A description as its field holds it: the page's paragraphs with an empty line between them. */
export function toDescriptionText(paragraphs: readonly string[]): string {
	return paragraphs.join('\n\n');
}

/** The paragraphs of what was typed: every line with words on it is one, as the public page draws them. */
export function readDescriptionText(text: string): string[] {
	return text
		.split(/\r?\n/u)
		.map((line) => line.trim())
		.filter(Boolean);
}
