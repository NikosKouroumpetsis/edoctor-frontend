/** Runes mode for the project's own code, never for a library: shared by the build, the tests and the linter. */
export const svelteCompilerOptions = {
	/** @param {{ filename: string }} file */
	runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
};
