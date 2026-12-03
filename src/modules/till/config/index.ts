/**
 * 🔴 U-65.6 · D-W61-23 / 24 (`w61-b2` §1, the server's `erp-issuer` schema and policy): the bounds of «Στοιχεία
 * επιχείρησης» — the business name and the activity at most 255 characters, the phone at most 32 (digits, spaces, `+`,
 * `-`, parentheses), the tax number its nine digits. The server checks each again; these only keep the fields inside them.
 */
export const TILL_BUSINESS_NAME_MAX_LENGTH = 255;
export const TILL_ACTIVITY_MAX_LENGTH = 255;
export const TILL_PHONE_MAX_LENGTH = 32;
export const TILL_TAX_NUMBER_LENGTH = 9;

/**
 * 🔴 U-65.6 · D-W61-35 / 3B (`w61-b3` §2, §4; `100-offices` `till.js` `fld`): «Δ.Ο.Υ.» at most 255 characters, «Αριθμός
 * εγκατάστασης» three digits as typed (the server takes 0–9999), «Τηλέφωνο στην απόδειξη» as the business's (32).
 */
export const TILL_TAX_OFFICE_MAX_LENGTH = 255;
export const TILL_BRANCH_NUMBER_LENGTH = 3;

/**
 * 🔴 D-W61-32 (`erp-document-series` `bootstrap-defaults.ts`): the series «Προσθήκη ταμείου» names first in its note — the
 * server's prefixes of the receipts of services (ΑΠΥ) and of their invoices (ΤΠΥ). Their letter (`-Α`, `-Β` …) is the first
 * one free across the doctor's offices, chosen by the server, so the note never guesses it.
 */
export const TILL_NEW_SERIES_NAMED = ['ΑΠΥ', 'ΤΠΥ'] as const;

/**
 * 🔴 U-65.6 · D-W61-49 (`w61-b4` §6, the server's `settings.schema.ts` `accountTextProperty`): every field of the provider's
 * account and of the registry's codes — the email, the names, the passwords, the subscription key — 1 to 255 characters,
 * no control character. The server checks each again; these only keep the fields inside them.
 */
export const TILL_ACCOUNT_FIELD_MAX_LENGTH = 255;

/**
 * 🔴 U-65.6 · D-W61-60 / 63 / 65 (`w61-b6` §1, §5, §7; the contract's `createErpDocumentSeries` / `putErpDocumentSeriesTaxes`):
 * «Όνομα σειράς» at most 50 characters (it goes into the abbreviation too), «Περιγραφή» 255, «Ξεκινά από τον αριθμό» seven
 * digits (1 to 9 999 999), and the threshold of a tax in cents the column's 2 147 483 647 — typed in euros with at most two
 * decimals (eight digits, the sign, two decimals). The server checks each again; these only keep the fields inside them.
 */
export const TILL_SERIES_NAME_MAX_LENGTH = 50;
export const TILL_SERIES_DESCRIPTION_MAX_LENGTH = 255;
export const TILL_SERIES_START_LENGTH = 7;
export const TILL_SERIES_START_MAX = 9_999_999;
export const TILL_TAX_THRESHOLD_MAX_CENTS = 2_147_483_647;
export const TILL_TAX_AMOUNT_LENGTH = 11;

/**
 * 🔴 U-65.6 · D-W61-79 (`w61-b7` §5, the contract's `listErpItems`): «Αναζήτηση είδους» at most 200 characters, the
 * server's own bound of `search` (the prototype's `maxlength`), though the page searches in the browser; the list read
 * 100 rows a page — the contract's most — and every page of it, at most 20 (2 000 items: far more than a doctor has, so a
 * broken `total` never reads on and on).
 */
export const TILL_ITEMS_SEARCH_MAX_LENGTH = 200;
export const TILL_ITEMS_PAGE_ROWS = 100;
export const TILL_ITEMS_MAX_PAGES = 20;

/**
 * 🔴 U-65.6 · D-W61-83 / 89 (`w61-b8` §4, the contract's `createErpItem` / `updateErpItem`): «Περιγραφή στην απόδειξη» 1 to
 * 500 characters; «Τελική τιμή (€)» and «Ανώτατη τιμή (€)» in cents the column's 2 147 483 647 — typed in euros with at most
 * two decimals (eight digits, the sign, two decimals); «Ανώτατη ποσότητα» at most 9 999 999 (seven digits, two decimals at
 * most). The server checks each again; these only keep the fields inside them.
 */
export const TILL_ITEM_DESCRIPTION_MAX_LENGTH = 500;
export const TILL_ITEM_AMOUNT_MAX_CENTS = 2_147_483_647;
export const TILL_ITEM_AMOUNT_LENGTH = 11;
export const TILL_ITEM_QUANTITY_MAX = 9_999_999;
export const TILL_ITEM_QUANTITY_LENGTH = 10;

/**
 * 🔴 U-65.6 · D-W61-90 (`w61-b9` §1, the contract's `createErpItemsFromServices`): «Από τις υπηρεσίες μου» sends 1 to 100
 * services at once (each description 1 to 500, each price the column's cents, as «Το είδος»). A doctor has a few: more
 * services without an item than that is a broken answer, cut here. The server checks each again.
 */
export const TILL_FROM_SERVICES_MAX_ROWS = 100;

/**
 * 🔴 U-65.6 · D-W61-A2 (`w61-b10` §3, the contract's `replaceErpOfficePaymentMethods`): an office's menu of payment is 1 to
 * 18 rows, each at a place of -1 (hidden) or 1 … 18. The server checks each again; these only keep the body inside them.
 */
export const TILL_PAYMENT_METHODS_MAX_ROWS = 18;

/**
 * 🔴 D-W61-B6 (screen 96, `till.js` `DAY`, `rows`): the day's page reads again every 60″ while it shows (never in the
 * background), as «Σήμερα» does (D-W51-24); «Τελευταίες αποδείξεις» the latest five; «Θέλουν προσοχή» at most twenty
 * documents of the server's pending list.
 */
export const TILL_HOME_POLL_MS = 60_000;
export const TILL_HOME_LATEST_ROWS = 5;
export const TILL_HOME_ATTENTION_ROWS = 20;

/**
 * 🔴 U-65.6 · D-W61-B1 (`w61-b11` §2, the contract's `listErpFinancialDocuments` / `listAppointments`): «Ραντεβού χωρίς
 * απόδειξη» reads the completed appointments of the day in one page of 100 (the server's largest), then their documents
 * 50 ids at a time (the contract's `appointmentIds` most) in pages of 200 (the list's most).
 */
export const TILL_HOME_APPOINTMENTS_LIMIT = 100;
export const TILL_DOCUMENTS_APPOINTMENT_IDS_MAX = 50;
export const TILL_DOCUMENTS_LIST_MAX = 200;
