import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-item/items[?archived][&limit][&offset]` as the contract writes it (one page); it stays in `api/`. */
export type TillItemsPageView = ApiResponseData<'listErpItems', 200>;

/** One row of either list, and what `restore` answers (the item as the active list shows it). */
export type TillItemView = ApiResponseData<'restoreErpItem', 200>;

/** `GET /erp-item/items/services-without-item`: the services of the profile without an active item, the profile's order. */
export type TillUnlinkedServicesView = ApiResponseData<'listErpItemServicesWithoutItem', 200>;

/** «Έτοιμα είδη» as `seed-defaults` answers it: how many it made, how many were there. */
export type TillItemsSeedView = ApiResponseData<'seedErpItemDefaults', 200>;

/** 🔴 D-W61-A1: the body of `seed-defaults`, the contract's own (never a `tenantUserId`). */
export type TillItemsSeedBody = ApiRequestBody<'seedErpItemDefaults'>;

/** 🔴 D-W61-A1: `GET /erp-item/items/catalogue` — the starter items as they would be born for the doctor. */
export type TillItemCatalogueView = ApiResponseData<'getErpItemStarterCatalogue', 200>;

/** 🔴 D-W61-A1: the fixed code of each starter item (no video call, U-89.1). */
export type TillItemCatalogueCode =
	| 'visit'
	| 'medical-act'
	| 'recheck'
	| 'opinion'
	| 'consumables'
	| 'taxed-service';

/**
 * 🔴 D-W61-A1: one starter item as the server would make it for the doctor — its code, its description (the server's
 * words, U-140: never the prototype's), its type and its VAT (the doctor's default, under «Απαλλαγή από ΦΠΑ σε όλα» only
 * what is born at 0 %). No price: the doctor gives it.
 */
export type TillItemCatalogueEntry = {
	code: TillItemCatalogueCode;
	description: string;
	type: TillItemType;
	vatRate: TillItemVatRate;
	vatExemption: number | null;
};

/**
 * 🔴 D-W61-A1: what «Έτοιμα είδη» makes — every starter item (nothing named), or the ones `codes` names; and the final
 * price of some (`prices`, in cents; one without a price is born at 0, «Τιμή στην απόδειξη»).
 */
export type TillItemsSeedChoice = {
	codes?: readonly TillItemCatalogueCode[];
	prices?: readonly { code: TillItemCatalogueCode; totalInCents: number }[];
};

/** 🔴 D-W61-79: the server's three types of an item — «Υπηρεσίες» the first, «Αγαθά» the other two («προϊόν» with them). */
export type TillItemType = 'service' | 'good' | 'product';

/** 🔴 D-W61-72: the service of the profile an item is tied to — its id and its Greek title (the server's, U-260). */
export type TillItemProfileService = { id: string; title: string };

/**
 * FACTS of one item of the doctor's (D-W61-72 / 73, screen 104), field by field — its id, its description (what the
 * receipt writes, U-260), its type, its VAT rate and whether it is the article 22's exemption (`vatRate 0` with the
 * exemption 7), its FINAL price in cents (0: «Τιμή στην απόδειξη»), when it was archived (`null` active) and the service of
 * the profile it is tied to (`null` none, or one the profile no longer has). Nothing else is kept (no net amount, no unit,
 * no price of the service; U-65.6).
 */
export type TillItemFacts = {
	id: string;
	description: string;
	type: TillItemType;
	vatRate: number;
	article22: boolean;
	totalInCents: number;
	archivedAt: string | null;
	profileService: TillItemProfileService | null;
};

/** 🔴 D-W61-74: a service of the profile without an item — its id and its Greek title, the profile's order kept. */
export type TillUnlinkedService = { id: string; title: string };

/** One page of a list as read: its items, field by field, and how many the server says there are in all. */
export type TillItemsPage = { items: TillItemFacts[]; total: number };

/** 🔴 D-W61-89 (screen 105): `GET /erp-item/items/{itemId}` — one item whole; it stays in `api/`. */
export type TillItemDetailView = ApiResponseData<'getErpItem', 200>;

/** 🔴 D-W61-80: what `POST` (201) and `PATCH` (200) answer — the item as the list shows it, with its service. */
export type TillItemWrittenView = ApiResponseData<'createErpItem', 201>;

/** 🔴 D-W61-84: what `DELETE` answers — the item, archived. */
export type TillItemArchivedView = ApiResponseData<'archiveErpItem', 200>;

/** 🔴 D-W61-81: `GET /erp-item/items/profile-services` — every service of the profile with its active item. */
export type TillProfileServicesView = ApiResponseData<'listErpItemProfileServices', 200>;

/** `GET /erp-item/items/reference-data` — the server's catalogues (the 31 reasons, the reduced rates). */
export type TillItemReferenceView = ApiResponseData<'getErpItemReferenceData', 200>;

/** 🔴 D-W61-82: `GET /erp-item/items/defaults` — the VAT a new item is born with, and the issuer's special scheme. */
export type TillItemDefaultsView = ApiResponseData<'getErpItemDefaults', 200>;

/** The bodies of the two writes, the contract's own. */
export type TillItemCreateBody = ApiRequestBody<'createErpItem'>;
export type TillItemUpdateBody = ApiRequestBody<'updateErpItem'>;

/** 🔴 D-W61-89: how an item is measured — a service always in pieces, goods in one of four (the server's four). */
export type TillItemUnit = 'piece' | 'kilogram' | 'litre' | 'cubicMetre';

/** 🔴 D-W61-89: the VAT rates an item takes (the contract's `enum`); 0 always with a reason of exemption. */
export type TillItemVatRate = 24 | 13 | 6 | 0;

/** 🔴 U-253.1 · D-W61-82: «Ειδικό καθεστώς ΦΠΑ» of the doctor's issuer — `null` before there is one. */
export type TillItemRegime = 'standard' | 'reduced' | 'zero';

/**
 * FACTS of ONE item of the doctor's (screen 105, D-W61-89), field by field — its id, its description (what the receipt
 * writes, U-260), its type and unit, its VAT rate and its reason of exemption (1–31, only with the rate 0), its FINAL
 * price in cents (0: «Τιμή στην απόδειξη»), its two warning limits (`null` none: 0 counts as none) and when it was
 * archived (`null` active). Nothing else is kept (no net amount, no rounding; U-65.6).
 */
export type TillItemDetailFacts = {
	id: string;
	description: string;
	type: TillItemType;
	unit: TillItemUnit;
	vatRate: TillItemVatRate;
	vatExemption: number | null;
	totalInCents: number;
	maxPriceInCents: number | null;
	maxQuantity: number | null;
	archivedAt: string | null;
};

/**
 * 🔴 D-W61-81: one service of the doctor's profile as «Υπηρεσία στο προφίλ» offers it — its id, its Greek title (the
 * server's, U-260), its price on the profile in cents, and the ACTIVE item it is tied to now (`null` none).
 */
export type TillProfileServiceChoice = {
	id: string;
	title: string;
	priceInCents: number;
	item: { id: string; description: string } | null;
};

/** One reason of exemption of the AADE's official list: its code (1–31) and the server's words. */
export type TillItemExemption = { code: number; label: string };

/**
 * The server's catalogues the item's page writes with: the 31 reasons of exemption in their order and words, and the
 * reduced rate of the islands' scheme for each nominal rate (`ERP_VAT_REDUCED_RATE_BY_NOMINAL`: 24 ⇒ 17, 13 ⇒ 9, 6 ⇒ 4).
 */
export type TillItemReference = {
	exemptions: TillItemExemption[];
	reducedRates: Partial<Record<TillItemVatRate, number>>;
};

/**
 * 🔴 U-253 · D-W61-82: the VAT a new item of the doctor is born with — its rate and its reason (`null` with a rate), the
 * doctor's own choice or his profession's — and «Ειδικό καθεστώς ΦΠΑ» of his issuer (`null` before there is one).
 */
export type TillItemDefaults = {
	vatRate: TillItemVatRate;
	vatExemption: number | null;
	regime: TillItemRegime | null;
};

/**
 * 🔴 D-W61-80 / 89: «Δημιουργία είδους» — every field of the form: the description, the type and unit, the VAT pair (the
 * reason only with 0), the final price in cents (0: «Τιμή στην απόδειξη»), the two limits (`null` none) and the service of
 * the profile (`null` none; left out for goods and for the till's licence alone).
 */
export type TillItemInput = {
	description: string;
	type: TillItemType;
	unit: TillItemUnit;
	vatRate: TillItemVatRate;
	vatExemption: number | null;
	totalInCents: number;
	maxPriceInCents: number | null;
	maxQuantity: number | null;
	doctorServiceId?: string | null;
};

/** 🔴 D-W61-80 / 89: «Αποθήκευση» — ONLY what changed (`PATCH`); a field left out is kept as it is. */
export type TillItemChange = Partial<TillItemInput>;

/** 🔴 D-W61-90: the body of `POST /erp-item/items/actions/from-services`, the contract's own. */
export type TillItemsFromServicesBody = ApiRequestBody<'createErpItemsFromServices'>;

/** 🔴 D-W61-90: what it answers (201) — the new items as the list shows them, in the body's order. */
export type TillItemsFromServicesView = ApiResponseData<'createErpItemsFromServices', 201>;

/**
 * 🔴 D-W61-90 · U-260: one item «Από τις υπηρεσίες μου» makes — the service of the profile it is tied to, the text of the
 * receipt and the FINAL price in cents (0: «Τιμή στην απόδειξη»); the profile only proposed them.
 */
export type TillItemFromService = {
	doctorServiceId: string;
	description: string;
	totalInCents: number;
};

/**
 * 🔴 D-W61-90 · U-253: «Δημιουργία {ν} ειδών» — the chosen services' items, and the reason of exemption ONLY under
 * «Απαλλαγή από ΦΠΑ σε όλα» for services that carry VAT (`null` everywhere else: the VAT is the server's).
 */
export type TillItemsFromServicesInput = {
	rows: TillItemFromService[];
	vatExemption: number | null;
};

export type TillAmountItemView = ApiResponseData<'getErpItemAmountItem', 200>;
export type TillAmountItemSavedView = ApiResponseData<'putErpItemAmountItem', 200>;
export type TillAmountItemBody = ApiRequestBody<'putErpItemAmountItem'>;

export type TillAmountItemSource = 'SAVED' | 'FIRST_SERVICE' | 'NONE';

export type TillAmountItem = { item: TillItemFacts | null; source: TillAmountItemSource };
