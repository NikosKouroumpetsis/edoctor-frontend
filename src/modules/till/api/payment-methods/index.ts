export {
	getTillOfficeMenu,
	getTillOfficeMenusOfOffices,
	getTillPaymentMethods,
	getTillPaymentMethodsOfOffices,
	setTillPaymentMethods,
	TILL_PAYMENT_METHODS_PATH
} from './endpoints';
export {
	mapTillOfficeMenu,
	mapTillPaymentMethods,
	mapTillPaymentMethodsList,
	toTillPaymentMethodsBody
} from './map';
export { tillOfficeMenuQuery, tillOfficeMenusQuery, tillPaymentMethodsQuery } from './queries';
export type {
	TillOfficeMenuFacts,
	TillOfficeMenuRow,
	TillOfficeWebEcrTerminal,
	TillPaymentMethod,
	TillPaymentMethodRow,
	TillPaymentMethodsFacts,
	TillPaymentProvider
} from './types';
