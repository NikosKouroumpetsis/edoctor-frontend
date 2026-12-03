export {
	archiveTillSeries,
	bootstrapTillSeries,
	createTillSeries,
	deleteTillSeries,
	getTillSeries,
	getTillSeriesDetail,
	getTillSeriesGaps,
	getTillSeriesNewNames,
	getTillSeriesOfOffices,
	getTillSeriesTaxes,
	getTillTaxCatalogue,
	putTillSeriesTax,
	restoreTillSeries,
	startTillSeries,
	updateTillSeries
} from './endpoints';
export {
	mapTillSeries,
	mapTillSeriesBootstrapped,
	mapTillSeriesDetail,
	mapTillSeriesList,
	mapTillSeriesNewNames,
	mapTillSeriesTaxes,
	mapTillTaxCatalogue,
	TILL_SERIES_KINDS,
	toTillSeriesBootstrapBody,
	toTillSeriesCreateBody,
	toTillSeriesTaxBody,
	toTillSeriesUpdateBody
} from './map';
export {
	tillSeriesDetailQuery,
	tillSeriesGapsQuery,
	tillSeriesNewNamesQuery,
	tillSeriesOfOfficesQuery,
	tillSeriesQuery,
	tillSeriesTaxesQuery,
	tillTaxCatalogueQuery
} from './queries';
export type {
	TillSeriesChange,
	TillSeriesDetailFacts,
	TillSeriesDocumentKind,
	TillSeriesFacts,
	TillSeriesInput,
	TillSeriesKind,
	TillSeriesNewNames,
	TillSeriesRef,
	TillSeriesStartNumbers,
	TillSeriesTaxInput,
	TillSeriesTaxRule,
	TillTaxCatalogue,
	TillTaxCategory,
	TillTaxOption,
	TillTaxPolicy
} from './types';
