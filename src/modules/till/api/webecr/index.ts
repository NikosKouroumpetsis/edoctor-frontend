export {
	activateTillWebEcrTerminal,
	getTillWebEcrDoctorTerminals,
	getTillWebEcrRoutes,
	getTillWebEcrTerminal,
	linkTillWebEcrOffice,
	registerTillWebEcrTerminal,
	removeTillWebEcrTerminal,
	setTillWebEcrShownOnDevice,
	TILL_WEBECR_PATH,
	TILL_WEBECR_ROUTES_PATH,
	unlinkTillWebEcrOffice,
	updateTillWebEcrTerminal
} from './endpoints';
export {
	mapTillWebEcrRoutes,
	mapTillWebEcrTerminal,
	mapTillWebEcrTerminalList,
	toTillWebEcrCreateBody,
	toTillWebEcrUpdateBody
} from './map';
export {
	tillWebEcrDoctorTerminalsQuery,
	tillWebEcrRoutesQuery,
	tillWebEcrTerminalQuery
} from './queries';
export type {
	TillWebEcrChange,
	TillWebEcrNsp,
	TillWebEcrRegistration,
	TillWebEcrRoute,
	TillWebEcrTerminalFacts
} from './types';
