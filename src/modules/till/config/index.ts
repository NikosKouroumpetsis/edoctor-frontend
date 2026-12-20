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
 * 19 rows, each at a place of -1 (hidden) or 1 … 19 — one per pair of the server (`w62-b1` §2: 18 ⇒ 19 with `iris-remote`,
 * U-289). The server checks each again; these only keep the body inside them.
 */
export const TILL_PAYMENT_METHODS_MAX_ROWS = 19;

/**
 * 🔴 D-W61-B6 (screen 96, `till.js` `DAY`, `rows`): the day's page reads again every 60″ while it shows (never in the
 * background), as «Σήμερα» does (D-W51-24); «Τελευταίες αποδείξεις» the latest five. Rewritten by D-W64-61 · D-W64-68
 * (screen 135; before: at most twenty documents of one office): «Θέλουν προσοχή» reads the pending list of every office
 * in ONE read of the backend's largest page (200, `ERP_FINANCIAL_DOCUMENT_LIST_MAX_LIMIT`) — 96 keeps its first two cards,
 * 135 shows them all.
 */
export const TILL_HOME_POLL_MS = 60_000;
export const TILL_HOME_LATEST_ROWS = 5;
export const TILL_ATTENTION_ROWS = 200;
export const TILL_HOME_ATTENTION_CARDS = 2;

/**
 * 🔴 U-65.6 · D-W61-B1 · 🔴 D-W62-G5 (`w62-b16` §8.9, the contract's `listAppointments`): «Ραντεβού χωρίς απόδειξη» reads the
 * day's appointments that arrived or were completed in ONE page of 100 (the server's largest) — its `status` a list of
 * values — each with the server's `receipt` (no read of documents any more).
 */
export const TILL_HOME_APPOINTMENTS_LIMIT = 100;
export const TILL_HOME_UNBILLED_STATUSES = 'checked_in,completed';

/**
 * 🔴 U-65.6 · D-W64-13 · D-W64-15 (screen 130 «Παραστατικά», `w64-b1` §1, the contract's `listErpFinancialDocuments`): the
 * search at most 100 characters (the server's own bound; no hidden character — the page drops them before it asks), sent
 * after a quiet moment (118's 300 ms); the documents read 25 a page by the server's cursor as the end of the list nears the
 * screen (within its 200); «Εμφάνιση {ν} παραστατικών» of the filters asks the count once the choices rest for as long.
 */
export const TILL_DOCUMENTS_SEARCH_MAX_LENGTH = 100;
export const TILL_DOCUMENTS_SEARCH_DEBOUNCE_MS = 300;
export const TILL_DOCUMENTS_PAGE_ROWS = 25;
export const TILL_DOCUMENTS_COUNT_DEBOUNCE_MS = 300;

/** 🔴 D-W64-A6 (screen 139, `docs.js` `ptDocs`): 73's «Αποδείξεις» shows the person's three latest documents. */
export const TILL_PERSON_CARD_ROWS = 3;

/**
 * 🔴 U-65.6 · D-W62-30 / 32 (`w62-b3` §2, the backend's `ERP_WEBECR_TID_*` / `ERP_WEBECR_LABEL_MAX_LENGTH`, the contract's
 * `provisionErpWebEcrTerminal`): a WebECR terminal's bank TID is WRITTEN with 4 to 64 Latin letters or digits, its name is
 * none or 1 to 120 characters without a control character, and the code the terminal prints is 1 to 128. The server checks
 * each again; these only keep the fields inside them.
 */
export const TILL_WEBECR_TID_MIN_LENGTH = 4;
export const TILL_WEBECR_TID_MAX_LENGTH = 64;
export const TILL_WEBECR_NAME_MAX_LENGTH = 120;
export const TILL_WEBECR_CODE_MAX_LENGTH = 128;

/**
 * 🔴 U-65.6 · D-W62-48 (`w62-b4` §5, the contract's `listErpTraders`): «Επωνυμία ή ΑΦΜ» at most 200 characters, the server's
 * own bound of `search` (no character of control: the page drops them before it asks), sent after a quiet moment (screen
 * 73's 300 ms); the businesses read 50 a page as the end of the list nears the screen, the archived ones every page of the
 * contract's most (200), at most 10 (2 000: far more than a doctor has, so a broken `total` never reads on and on).
 */
export const TILL_CUSTOMERS_SEARCH_MAX_LENGTH = 200;
export const TILL_CUSTOMERS_SEARCH_DEBOUNCE_MS = 300;
export const TILL_CUSTOMERS_PAGE_ROWS = 50;
export const TILL_CUSTOMERS_ARCHIVED_ROWS = 200;
export const TILL_CUSTOMERS_ARCHIVED_MAX_PAGES = 10;

/**
 * 🔴 U-65.6 · D-W62-57 (`w62-b5` §2, the contract's `createErpTrader` / `updateErpTrader`, the backend's `TraderPolicy`): a
 * business's name, address, city, tax office and activity at most 255, its postal code 10 (the prototype's field; the
 * server takes 50), its phone 20 (ten digits for Greece), its email for the invoices 3 to 254, an EU VAT number 2 to 12 Latin
 * letters or digits after its country's prefix (the field takes the prefix too: 14). The server checks each again (422).
 * The card lists the 5 latest documents (D-W62-55); the patients of «Σύνδεση με ασθενή» are asked 40 characters at most
 * (screen 73's search), quiet a moment as the list's.
 */
export const TILL_CUSTOMER_NAME_MAX_LENGTH = 255;
export const TILL_CUSTOMER_ADDRESS_MAX_LENGTH = 255;
export const TILL_CUSTOMER_CITY_MAX_LENGTH = 255;
export const TILL_CUSTOMER_POSTAL_CODE_MAX_LENGTH = 10;
export const TILL_CUSTOMER_TAX_OFFICE_MAX_LENGTH = 255;
export const TILL_CUSTOMER_ACTIVITY_MAX_LENGTH = 255;
export const TILL_CUSTOMER_PHONE_MAX_LENGTH = 20;
export const TILL_CUSTOMER_PHONE_DOMESTIC_DIGITS = 10;
export const TILL_CUSTOMER_EMAIL_MIN_LENGTH = 3;
export const TILL_CUSTOMER_EMAIL_MAX_LENGTH = 254;
export const TILL_CUSTOMER_EU_TAX_NUMBER_MAX_LENGTH = 14;
export const TILL_CUSTOMER_RECENT_ROWS = 5;
export const TILL_CUSTOMER_PATIENT_SEARCH_MAX_LENGTH = 40;

export const TILL_SALE_NOTE_MAX_LENGTH = 500;
export const TILL_SALE_MAX_LINES = 500;
export const TILL_SALE_QUANTITY_DECIMALS = 3;
export const TILL_SALE_AMOUNT_DIGITS = 7;
export const TILL_SALE_AMOUNT_DECIMALS = 2;
export const TILL_SALE_AMOUNT_LENGTH = 8;
// 🔴 D-W62-A8 · D-W62-A9 (screen 111): the server is asked from three characters, a moment after the last key.
export const TILL_SALE_CUSTOMER_SEARCH_MIN_LENGTH = 3;
export const TILL_SALE_CUSTOMER_SEARCH_DEBOUNCE_MS = 300;
// D-W62-B3 · D-W62-BB (screen 112): «Αναφορά της τράπεζας» 40 (the server's), «Κινητό» 20 (`sale.js`), «Email» 254.
export const TILL_SALE_PAY_REFERENCE_MAX_LENGTH = 40;
export const TILL_SALE_PAY_MOBILE_MAX_LENGTH = 20;
export const TILL_SALE_PAY_EMAIL_MAX_LENGTH = 254;
// 🔴 D-W64-2C (U-318): «Δόθηκαν» sent with a payment in cash — whole cents up to the server's 1 000 000
// (`ERP_PAYMENT_CASH_GIVEN_MAX_IN_CENTS`).
export const TILL_SALE_PAY_CASH_GIVEN_MAX_CENTS = 1_000_000;
// 🔴 D-W62-BB: the name this browser's station asks for in an office (the application's `edoctor <platform>`), then
// «(2)», «(3)» … while the office holds it; never a fact of the person or of the computer.
export const TILL_BROWSER_STATION_NAME = 'edoctor web';
export const TILL_BROWSER_STATION_NAME_TRIES = 5;
// 🔴 D-W62-C7 · C8 · C2 · CC (screen 113): the payment is read every `pollIntervalMs` of the server (2″ when the answer has
// none or one out of 1″ … 60″), every 10″ after a 429 (it slows down, never breaks); three misses in a row say «Χωρίς
// σύνδεση…»; «δεν την άνοιξε ακόμη» at 30″ or less before the target device's acceptance ends; the count ticks each second.
export const TILL_SALE_RUN_POLL_MS = 2_000;
export const TILL_SALE_RUN_POLL_MIN_MS = 1_000;
export const TILL_SALE_RUN_POLL_MAX_MS = 60_000;
export const TILL_SALE_RUN_SLOW_POLL_MS = 10_000;
export const TILL_SALE_RUN_MISSES = 3;
export const TILL_SALE_RUN_NOPICK_MS = 30_000;
export const TILL_SALE_RUN_TICK_MS = 1_000;
// 🔴 D-W62-EM (screen 113 ⇒ 115): «Πληρώθηκε · Εκδίδεται η απόδειξη…» stays this long once the receipt is issued, then its
// 115 — the prototype's two ticks (`sale.js` `runTick`), the application's `PAYMENTS_SALE_RUN_DONE_AFTER_MS`.
export const TILL_SALE_RUN_DONE_AFTER_MS = 2_000;
// 🔴 D-W63-65 · D-W63-6F (screen 129, 115 of the web): a print its device has not taken 20″ after its job was written
// (`delivery.createdAt`), by the server's clock, is «Η {συσκευή} δεν απαντά».
export const TILL_SALE_PRINT_SILENT_MS = 20_000;
// 🔴 D-W62-EH (screen 115): the receipt's QR link the page draws — `https:`, no credentials, the server's 1 000 at most.
export const TILL_SALE_QR_URL_MAX_LENGTH = 1_000;
// 🔴 D-W62-E9 (screen 115, the browser's print): the colours a printed receipt wears when its template gives none that is a
// `#rrggbb` — the server's own default (`ERP_PRINT_TEMPLATE_DEFAULT_PALETTE`, the classic template's), word for word.
export const TILL_SALE_PRINT_PALETTE = {
	accent: '#0f4c81',
	background: '#ffffff',
	text: '#111111'
} as const;
// 🔴 D-W63-56 (screen 128 «Τι παίρνει ο ασθενής»: «το email μένει άσπρο και στο σκούρο»): the colours of the receipt's email
// as the patient's mail shows it — the server's own (`erp-receipt-email` `INK`, `MUTED`, `FAINT`, `LINE`, its white page and
// the head of a mail, `print.css` `.y-mhead`) — and of the phone the SMS lands on (`.y-phone`, `.y-bub`), the same in both
// themes.
export const TILL_RECEIPT_MESSAGE_PALETTE = {
	paper: '#ffffff',
	head: '#f9fafb',
	ink: '#101828',
	muted: '#475467',
	faint: '#667085',
	line: '#e4e7ec',
	bubble: '#e9e9eb'
} as const;
// 🔴 D-W63-12 (screen 124, `124-devices.html` «Όσες δεν έχουν χρησιμοποιηθεί για καιρό»): a device last used more than this
// many days ago reads «Δεν έχει χρησιμοποιηθεί από {ημερομηνία}» instead of «Τελευταία χρήση {πότε}».
export const TILL_DEVICE_IDLE_DAYS = 30;
// 🔴 D-W63-0M · D-W63-20 (screen 125): a device's name is 1–60 characters on a write (the server's `PRINT_STATION_NAME_MAX_LENGTH`).
export const TILL_DEVICE_NAME_MAX_LENGTH = 60;
// 🔴 D-W63-40 · D-W63-43 · D-W63-45 (screen 127, the server's `erp-payments/print` config): the message at the end of a
// receipt is 255 characters at most; the logo a PNG, JPEG or WebP of 2 MB at most and 200 pixels wide at least (the server
// checks all of it again); the A4 rendition the page draws is a `data:` image of 600 × 600 at most and 200 KB (its base64
// a third longer, with its prefix).
export const TILL_LOOK_MESSAGE_MAX_LENGTH = 255;
export const TILL_LOOK_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const TILL_LOOK_LOGO_MAX_BYTES = 2_097_152;
export const TILL_LOOK_LOGO_LEAST_ACROSS = 200;
export const TILL_LOOK_LOGO_LEAST_DOWN = 1;
export const TILL_LOOK_LOGO_RENDITION_MOST = 600;
export const TILL_LOOK_LOGO_DATA_MAX_LENGTH = 280_000;
