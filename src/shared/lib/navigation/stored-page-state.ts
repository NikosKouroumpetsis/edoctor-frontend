/** A count of steps a page state may carry: a whole number from 0, never a guess. */
function isDepth(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 100;
}

/**
 * The keys of `App.PageState` whose state counts the pages behind it (`{ depth: number }`): whichever flows declare one
 * — the shared code names none of them (review w3-w4 R1 NIT-1).
 */
export type HistoryDepthFlow = {
	[Key in keyof App.PageState]-?: NonNullable<App.PageState[Key]> extends { depth: number }
		? Key
		: never;
}[keyof App.PageState];

/**
 * Review w3-w3 R1 MINOR-5 (U-112.2, D-W3-31): how many pages of a flow lie behind the current entry of the history —
 * under `flow`, a key of `App.PageState` that carries a `depth`. A reload keeps it because every `goto` that counts steps
 * asks for `persistState: true` (guard: `stored-page-state.test.ts`). `0` when it says nothing (a link, a new tab), so
 * the caller goes on in place instead of out of the site.
 */
export function readHistoryDepth(flow: HistoryDepthFlow, pageState: App.PageState): number {
	const depth = (pageState[flow] as { depth?: unknown } | undefined)?.depth;
	return isDepth(depth) ? depth : 0;
}
