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
 * 🔴 D-W62-13 (screen 120): ONE office's menu with `configured` (`officeMenu`, from its bundle) under that same root, so a
 * write of «Τρόποι πληρωμής» or of the first set-up makes every menu old at once; 🔴 D-W62-1A (screen 97) those of several
 * offices at once (`officeMenusOf`) there too.
 * 🔴 D-W62-28 · D-W62-2C (screen 121): ONE office's devices with their cards, its IRIS and the Worldline account
 * (`cardTerminals`), and its WebECR terminals (`webEcrOf`) — under `terminals()`, so a write of «Τερματικά καρτών» makes
 * both old at once (and 120's line of «Κάρτα», which reads the devices too). 🔴 D-W62-38 (screen 122): ONE WebECR terminal
 * (`webEcrOne`) and the doctor's every terminal (`webEcrAll`, for «Αυτό το τερματικό υπάρχει ήδη: «…»») under it too, so a
 * write of a terminal makes 121's lists and its page old at once; the banks the environment routes (`webEcrRoutes`) a key
 * of their own (no write changes them).
 * 🔴 D-W62-48 (screen 118 «Πελατολόγιο»): the doctor's businesses (`GET /erp-trader/traders?type=customer`), the active ones
 * for the words searched (page after page) and the archived ones — under `customers()`, so «Επαναφορά» makes both old at once.
 * 🔴 D-W62-55 · D-W62-53 (screen 119 «Ο πελάτης»): ONE business's card (`customerCard`, `GET …/traders/{id}`) and the doctor's
 * links of a patient to a business (`patientLinks`, `GET …/traders/patient-links`, every one or one patient's) — under
 * `customers()` too, so every write of a business (a change, the registry, a link, an archive, a new one) makes the lists,
 * the card and the links old at once. 🔴 D-W62-5K (α): the doctor's businesses of ONE tax number (`customersOfTaxNumber`,
 * «Νέος πελάτης» asks them before the registry) under it too, never kept once read.
 * 🔴 D-W61-B5 … B8 (screen 96): the readiness with each office's till (`readiness()` under it: what makes one old makes
 * both), how many items the doctor has (under `items()`), whether the provider's account is blocked for an office, and the
 * day of one office — its takings, what needs attention, its open receipt, its latest receipts, its appointments without a
 * receipt — all under `day()`, so one invalidation reads the whole day again.
 * 🔴 D-W62-C7 · C8 (screen 113 «Κάρτα σε εξέλιξη»): ONE running payment of the sale (`saleRun`, `GET …/payment-attempts/{id}`)
 * under the sale's root, beside its receipt.
 * 🔴 D-W62-E4 … E8 (screen 115 «Εκδόθηκε»): the issued receipt (`saleDone`, `GET …/documents/{id}`) with what may be sent
 * again under it (`saleDoneFollowUp`); rewritten by D-W64-2J: «Δόθηκαν» is the payment's own now, no key of the page's memory.
 * 🔴 D-W63-11 (wave 6.3, screen 124 «Συσκευές και εκτυπωτές»): ONE office's devices with their printers summed up
 * (`devicesOf`, `GET /erp-print-station/office/stations`) under `devices()`, so what changes a device (125, 126) makes every
 * office's list old at once; 🔴 D-W63-26 (screen 125) ONE device's printers (`devicePrinters`, `GET …/{id}/printers`) under it
 * too.
 * 🔴 D-W63-43 … 46 (screen 127 «Εμφάνιση απόδειξης»): the offices' print settings (`lookOffices`, `GET …/print-settings`
 * of each), the two A4 designs with the doctor's (`lookDesign`) and the previews of one office (`lookRoll`, `lookA4`, `GET
 * …/receipt-preview`) — all under `look()`, so a write of the look (a logo, a message, a copy, the design) makes every
 * one of them old at once.
 * 🔴 D-W63-50 · D-W63-56 (screen 128 «Αποστολή με email και SMS»): the doctor's ways with who sends the SMS (`deliveryWays`,
 * `GET …/delivery-preferences`) and what the patient gets from one office (`deliveryPreview`, `GET …/receipt-message-preview`)
 * — under `delivery()`, so a switch makes both old at once.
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
	itemsAmount: () => [...tillQueryKeys.items(), 'amount-item'] as const,
	itemReference: () => [...tillQueryKeys.all, 'item-reference'] as const,
	paymentMethods: () => [...tillQueryKeys.all, 'payment-methods'] as const,
	paymentMethodsOf: (officeIds: readonly string[]) =>
		[...tillQueryKeys.paymentMethods(), officeIds.join(',')] as const,
	officeMenu: (officeId: string) =>
		[...tillQueryKeys.paymentMethods(), 'office', officeId] as const,
	officeMenusOf: (officeIds: readonly string[]) =>
		[...tillQueryKeys.paymentMethods(), 'offices', officeIds.join(',')] as const,
	terminals: () => [...tillQueryKeys.all, 'terminals'] as const,
	cardTerminals: (officeId: string) => [...tillQueryKeys.terminals(), 'card', officeId] as const,
	webEcrOf: (officeId: string) => [...tillQueryKeys.terminals(), 'webecr', officeId] as const,
	webEcrAll: () => [...tillQueryKeys.terminals(), 'webecr-all'] as const,
	webEcrOne: (terminalId: string) =>
		[...tillQueryKeys.terminals(), 'webecr-one', terminalId] as const,
	webEcrRoutes: () => [...tillQueryKeys.all, 'webecr-routes'] as const,
	devices: () => [...tillQueryKeys.all, 'devices'] as const,
	devicesOf: (officeId: string) => [...tillQueryKeys.devices(), officeId] as const,
	devicePrinters: (stationId: string, officeId: string) =>
		[...tillQueryKeys.devices(), 'printers', stationId, officeId] as const,
	look: () => [...tillQueryKeys.all, 'look'] as const,
	lookOffices: (officeIds: readonly string[]) =>
		[...tillQueryKeys.look(), 'offices', officeIds.join(',')] as const,
	lookDesign: () => [...tillQueryKeys.look(), 'design'] as const,
	lookRoll: (officeId: string, roll: string) =>
		[...tillQueryKeys.look(), 'roll', officeId, roll] as const,
	lookA4: (officeId: string) => [...tillQueryKeys.look(), 'a4', officeId] as const,
	delivery: () => [...tillQueryKeys.all, 'delivery'] as const,
	deliveryWays: () => [...tillQueryKeys.delivery(), 'ways'] as const,
	deliveryPreview: (officeId: string) =>
		[...tillQueryKeys.delivery(), 'preview', officeId] as const,
	customers: () => [...tillQueryKeys.all, 'customers'] as const,
	customersActive: (search: string) => [...tillQueryKeys.customers(), 'active', search] as const,
	customersArchived: () => [...tillQueryKeys.customers(), 'archived'] as const,
	customerCard: (traderId: string) => [...tillQueryKeys.customers(), 'card', traderId] as const,
	customersOfTaxNumber: (taxNumber: string) =>
		[...tillQueryKeys.customers(), 'of-tax-number', taxNumber] as const,
	patientLinks: (patientId: string | null) =>
		[...tillQueryKeys.customers(), 'patient-links', patientId ?? 'all'] as const,
	readinessOffices: () => [...tillQueryKeys.readiness(), 'offices'] as const,
	itemsCount: () => [...tillQueryKeys.items(), 'count'] as const,
	accountBlocked: (officeId: string) => [...tillQueryKeys.provider(), 'account', officeId] as const,
	// 🔴 w64-w6c (D-W64-6H): the block with its reason — of one office, or the doctor's (`null`) — under the provider's root.
	accountBlock: (officeId: string | null) =>
		[...tillQueryKeys.provider(), 'account-block', officeId ?? 'doctor'] as const,
	day: () => [...tillQueryKeys.all, 'day'] as const,
	dayTakings: (officeId: string, day: string) =>
		[...tillQueryKeys.day(), 'takings', officeId, day] as const,
	// 🔴 D-W64-62: «Θέλουν προσοχή» of every office, under the day's root (one invalidation reads it again with the day).
	dayAttention: () => [...tillQueryKeys.day(), 'attention'] as const,
	dayCart: (officeId: string) => [...tillQueryKeys.day(), 'cart', officeId] as const,
	dayReceipts: (officeId: string, day: string | null) =>
		[...tillQueryKeys.day(), 'receipts', officeId, day ?? 'any'] as const,
	dayUnbilled: (officeId: string, day: string) =>
		[...tillQueryKeys.day(), 'unbilled', officeId, day] as const,
	// 🔴 D-W64-14 · D-W64-15 (screen 130 «Παραστατικά»): the documents of one filter page by page, and the count of the
	// filters' choices before they apply — under `documents()`, keyed by the filter's own words (`tillDocumentsKey`).
	documents: () => [...tillQueryKeys.all, 'documents'] as const,
	documentsList: (filter: string) => [...tillQueryKeys.documents(), 'list', filter] as const,
	documentsCount: (filter: string) => [...tillQueryKeys.documents(), 'count', filter] as const,
	// 🔴 D-W64-A6 · D-W64-A8 (screen 139): the documents of ONE person (73's key or 119's id) — the card's first rows (`limit`)
	// and the list for one page by page — under `documents()`, so whatever makes the lists old reads them again.
	documentsPerson: (person: string, limit: number | 'pages') =>
		[...tillQueryKeys.documents(), 'person', person, limit] as const,
	// 🔴 D-W64-33 (screen 132 «Πιστωτικό»): what a credit note of ONE document would be now — under `documents()`, so the
	// issue of any document (and of the credit note itself) makes it old with the lists.
	documentsCredit: (documentId: string) =>
		[...tillQueryKeys.documents(), 'credit', documentId] as const,
	// 🔴 D-W64-42 (screen 133 «Επιστροφή σε εξέλιξη»): ONE card refund that runs — under `documents()` too, so what makes
	// the lists old reads it again.
	documentsRefund: (attemptId: string) =>
		[...tillQueryKeys.documents(), 'refund', attemptId] as const,
	// 🔴 D-W64-51 (screen 134 «Διόρθωση»): the next free number of ONE refused document's series — under `documents()`, so
	// the issue of any document makes it old with the lists.
	documentsNextNumber: (documentId: string) =>
		[...tillQueryKeys.documents(), 'next-number', documentId] as const,
	// 🔴 D-W64-81 (screen 137 «Αναφορές»): ONE period's summary — under `documents()`, so the issue of any document makes
	// every report old with the lists; keyed by the period's own words (`tillReportKey`).
	documentsReport: (period: string) => [...tillQueryKeys.documents(), 'report', period] as const,
	// 🔴 D-W64-95 (screen 138 «Εξαγωγή για τον λογιστή»): «Τι θα πάρει» of ONE period and office — under `documents()`, so
	// the issue of any document makes it old with the lists and the reports; keyed by the period's own words.
	documentsExport: (period: string) => [...tillQueryKeys.documents(), 'export', period] as const,
	// 🔴 D-W64-92 · D-W64-93 (screen 138): the accountant (masked) and «Κάθε μήνα αυτόματα», and the history of the sends —
	// under ONE root of their own, so a write of the accountant or a send makes both old at once.
	exportAccountant: () => [...tillQueryKeys.all, 'export-accountant'] as const,
	exportSettings: () => [...tillQueryKeys.exportAccountant(), 'settings'] as const,
	exportSends: () => [...tillQueryKeys.exportAccountant(), 'sends'] as const,
	// 🔴 D-W64-2E (screen 131): the list's words, period and filters between 96's pill and the list beside a document — the
	// page's memory alone, a key of its own (never under `documents()`: no read of the server).
	documentsMemory: () => [...tillQueryKeys.all, 'documents-memory'] as const,
	sale: () => [...tillQueryKeys.all, 'sale'] as const,
	saleCart: (cartId: string) => [...tillQueryKeys.sale(), 'cart', cartId] as const,
	saleRun: (attemptId: string) => [...tillQueryKeys.sale(), 'run', attemptId] as const,
	// 🔴 D-W62-ED (screen 96): the newest payment of one document, read on «Δείτε την πληρωμή» alone.
	saleRunOf: (documentId: string) => [...tillQueryKeys.sale(), 'run-of', documentId] as const,
	// 🔴 D-W64-7C (screen 136, w64-w7c): where one payment's own page is (113 / 114, 133 or its document's 131).
	salePlace: (attemptId: string) => [...tillQueryKeys.sale(), 'place', attemptId] as const,
	saleDone: (documentId: string) => [...tillQueryKeys.sale(), 'done', documentId] as const,
	saleDoneFollowUp: (documentId: string) =>
		[...tillQueryKeys.saleDone(documentId), 'follow-up'] as const,
	// 🔴 D-W62-E9: ONE press of «Εκτύπωση» — each press its own read, never kept past its print.
	salePrint: (documentId: string, press: number) =>
		[...tillQueryKeys.sale(), 'print', documentId, press] as const
};
