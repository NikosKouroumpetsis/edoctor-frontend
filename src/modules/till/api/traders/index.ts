export {
	applyTillCustomerRegistry,
	archiveTillCustomer,
	checkTillCustomerRegistry,
	createTillCustomer,
	getTillArchivedCustomers,
	getTillCustomerCard,
	getTillCustomers,
	getTillCustomersOfTaxNumber,
	getTillPatientLinks,
	lookupTillTaxNumber,
	restoreTillCustomer,
	TILL_TRADERS_PATH,
	updateTillCustomer
} from './endpoints';
export {
	mapTillCustomer,
	mapTillCustomerCard,
	mapTillCustomerRestored,
	mapTillCustomersPage,
	mapTillCustomerWritten,
	mapTillLookup,
	mapTillPatientLinks,
	mapTillRegistryCheck,
	mergeTillCustomers,
	tillEmailMask,
	tillTaxTail,
	toTillCustomerCreateBody,
	toTillCustomerUpdateBody
} from './map';
export {
	tillArchivedCustomersQuery,
	tillCustomerCardQuery,
	tillCustomersOfTaxNumberQuery,
	tillCustomersQuery,
	tillPatientLinksQuery
} from './queries';
export type {
	TillCustomerCard,
	TillCustomerChange,
	TillCustomerCheck,
	TillCustomerDocument,
	TillCustomerDocumentState,
	TillCustomerFacts,
	TillCustomerInvoices,
	TillCustomerNew,
	TillCustomersPage,
	TillLookup,
	TillPatientLink,
	TillRegistryChange,
	TillRegistryCheck,
	TillRegistryDetails,
	TillRegistryField
} from './types';
