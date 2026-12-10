export { default } from './page/index.svelte';
export { default as TillPatientBusiness } from './components/patient-business.svelte';
export { TillCustomerMemory } from './hooks';
export { default as TillNewCustomer } from './components/new.svelte';
export type {
	TillCustomerLinkedPatient,
	TillCustomerLinks,
	TillCustomerPage,
	TillCustomerPatientChoice,
	TillCustomerPatients,
	TillCustomerProps,
	TillCustomerStep,
	TillNewCustomerByHand,
	TillNewCustomerEnd,
	TillNewCustomerOutcome
} from './types';
