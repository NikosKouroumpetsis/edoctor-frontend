/**
 * 🔴 Wave 6.1 · D-W61-2G: the till's reads in TanStack's cache, under ONE root — the issuer's root («Στοιχεία επιχείρησης»,
 * `GET /erp-issuer/issuer`), the VAT of the doctor's services (`GET /erp-item/items/defaults`) and what the till's own
 * readiness lacks (`GET /doctor/activation/readiness`, the till's blockers). Personal (`personalQueryMeta`): a sign-out
 * leaves none of it in the tab; a write of «Στοιχεία επιχείρησης» reads `readiness()` again. 🔴 D-W61-38 (screen 100): the
 * branches of the offices (`GET /erp-issuer/branches`) and the seat with what waits for it (`GET /erp-issuer/headquarters`).
 * 🔴 D-W61-42 (screen 101): the provider's account (`GET …/esp-settings`) and the registry's codes (`GET …/gsis-settings`) —
 * only what the server answers of them (masked names, `has…`), never a secret: none is ever answered (U-169). 🔴 D-W61-52
 * (screen 102): the series of one office (`GET /erp-document-series/document-series?financialBranchId`), its active ones and
 * its archived ones apart, and which offices of a till have none (98's dot) — all under `series()`, so a write of a series
 * makes every list of every office old at once. 🔴 D-W61-62 / 61 / 65 (screen 103): ONE series (`GET …/{id}`) with its tax rules
 * under it, the next free names of an office (`new-names`) — under `series()` too, so every write of a series makes them
 * old with the lists — and the server's catalogue of the two taxes, a key of its own (no write changes it). 🔴 D-W61-79
 * (screen 104): the doctor's items (`GET /erp-item/items`, every page), active and archived apart, and the services of his
 * profile without an item (`…/services-without-item`) — all under `items()`, so a write of an item makes them old at once.
 * 🔴 D-W61-89 / 81 / 82 (screen 105): ONE item, the services of the profile with their items (`…/profile-services`) and the
 * VAT a new item is born with (`…/defaults`, with the issuer's scheme) — under `items()` too; the server's catalogues of an
 * item (`…/reference-data`) a key of their own (no write changes them). 🔴 D-W61-A3 (screen 97): the active series of
 * several offices at once (under `series()`), the starter catalogue as it would be born for the doctor (under `items()`:
 * a write of «Στοιχεία επιχείρησης» or of an item reads it again) and the menus of payment of the offices (their own root).
 * 🔴 D-W61-B5 … B8 (screen 96): the readiness with each office's till (`readiness()` under it: what makes one old makes
 * both), how many items the doctor has (under `items()`), whether the provider's account is blocked for an office, and the
 * day of one office — its takings, what needs attention, its open receipt, its latest receipts, its appointments without a
 * receipt — all under `day()`, so one invalidation reads the whole day again.
 */
export const tillQueryKeys = {
	all: ['till'] as const,
	issuer: () => [...tillQueryKeys.all, 'issuer'] as const,
	servicesVat: () => [...tillQueryKeys.all, 'services-vat'] as const,
	readiness: () => [...tillQueryKeys.all, 'readiness'] as const,
	branches: () => [...tillQueryKeys.all, 'branches'] as const,
	headquarters: () => [...tillQueryKeys.all, 'headquarters'] as const,
	provider: () => [...tillQueryKeys.all, 'provider'] as const,
	registry: () => [...tillQueryKeys.all, 'registry'] as const,
	series: () => [...tillQueryKeys.all, 'series'] as const,
	seriesOf: (officeId: string, archived: boolean) =>
		[...tillQueryKeys.series(), officeId, archived ? 'archived' : 'active'] as const,
	seriesGaps: (officeIds: readonly string[]) =>
		[...tillQueryKeys.series(), 'gaps', officeIds.join(',')] as const,
	seriesOne: (seriesId: string) => [...tillQueryKeys.series(), 'one', seriesId] as const,
	seriesTaxes: (seriesId: string) => [...tillQueryKeys.seriesOne(seriesId), 'taxes'] as const,
	seriesNames: (officeId: string) => [...tillQueryKeys.series(), 'names', officeId] as const,
	seriesOfOffices: (officeIds: readonly string[]) =>
		[...tillQueryKeys.series(), 'offices', officeIds.join(',')] as const,
	taxCatalogue: () => [...tillQueryKeys.all, 'tax-catalogue'] as const,
	items: () => [...tillQueryKeys.all, 'items'] as const,
	itemsOf: (archived: boolean) =>
		[...tillQueryKeys.items(), archived ? 'archived' : 'active'] as const,
	itemsUnlinked: () => [...tillQueryKeys.items(), 'unlinked'] as const,
	itemOne: (itemId: string) => [...tillQueryKeys.items(), 'one', itemId] as const,
	itemsProfileServices: () => [...tillQueryKeys.items(), 'profile-services'] as const,
	itemsDefaults: () => [...tillQueryKeys.items(), 'defaults'] as const,
	itemsCatalogue: () => [...tillQueryKeys.items(), 'catalogue'] as const,
	itemReference: () => [...tillQueryKeys.all, 'item-reference'] as const,
	paymentMethods: () => [...tillQueryKeys.all, 'payment-methods'] as const,
	paymentMethodsOf: (officeIds: readonly string[]) =>
		[...tillQueryKeys.paymentMethods(), officeIds.join(',')] as const,
	readinessOffices: () => [...tillQueryKeys.readiness(), 'offices'] as const,
	itemsCount: () => [...tillQueryKeys.items(), 'count'] as const,
	accountBlocked: (officeId: string) => [...tillQueryKeys.provider(), 'account', officeId] as const,
	day: () => [...tillQueryKeys.all, 'day'] as const,
	dayTakings: (officeId: string, day: string) =>
		[...tillQueryKeys.day(), 'takings', officeId, day] as const,
	dayAttention: (officeId: string) => [...tillQueryKeys.day(), 'attention', officeId] as const,
	dayCart: (officeId: string) => [...tillQueryKeys.day(), 'cart', officeId] as const,
	dayReceipts: (officeId: string, day: string | null) =>
		[...tillQueryKeys.day(), 'receipts', officeId, day ?? 'any'] as const,
	dayUnbilled: (officeId: string, day: string) =>
		[...tillQueryKeys.day(), 'unbilled', officeId, day] as const
};
