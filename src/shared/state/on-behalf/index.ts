import { createContext } from '$shared/lib/headless';

/**
 * Wave 7.2 · screens 150, 151: a doctor's own pages opened by the eDoctor team for that doctor. One per page tree (context,
 * never a module singleton), set above the pages by whoever opens them; without it a page is its own doctor's, as always.
 */
export type OnBehalf = {
	/** Whether the one who works on the account may delete (an admin, a semi admin: the server refuses the support). */
	readonly mayDelete: boolean;
	/** Where a page of the doctor's stands for the team; an address outside the doctor's pages stays as it is. */
	pathOf: (path: string) => string;
};

export const [getOnBehalf, setOnBehalf, getOnBehalfOptional] = createContext<OnBehalf>('OnBehalf');

/** Whether whoever has this page open may delete from it: its own doctor always, the team by its role. */
export function mayDeleteHere(): boolean {
	return getOnBehalfOptional()?.mayDelete ?? true;
}
