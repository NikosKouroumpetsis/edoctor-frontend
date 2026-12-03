export {
	createTillBranch,
	getTillBranches,
	getTillHeadquarters,
	makeTillSeat,
	relocateTillHeadquarters,
	removeTillBranch,
	updateTillBranch
} from './endpoints';
export {
	mapTillBranch,
	mapTillBranchAdded,
	mapTillBranches,
	mapTillHeadquarters,
	toTillBranchCreateBody,
	toTillBranchUpdateBody
} from './map';
export { tillBranchesQuery, tillHeadquartersQuery } from './queries';
export type {
	TillBranchAdded,
	TillBranchChange,
	TillBranchFacts,
	TillBranchInput,
	TillHeadquartersFacts
} from './types';
