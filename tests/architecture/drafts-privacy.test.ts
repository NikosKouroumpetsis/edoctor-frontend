import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { projectRoot, readSourceFiles, stripComments, type SourceFile } from './source-scan';

/**
 * 🔴 U-112.2 (the owner, 07/11: «context provider… να μην χανονται τα στοιχεια»), U-65.6: the drafts of wave 3 — the
 * doctor's sign-up and the booking — live in a provider at the
 * root of the site, one per page tree, and nowhere else: no storage, cookie, log or analytics, no raw HTML, no module
 * singleton that would outlive a request on the server. Every read of their APIs wears the sign-out's mark.
 * W-5 / security web MINOR-1: the scope holds their routes (where a personal read would fall into the SSR), the
 * history's reader (`shared/lib/navigation`) and the profile's two screens that read the booking's draft; and no draft
 * goes into the history, the address (beyond the booking's closed hints), another window or a cache of the browser.
 * Wave 4.0 (U-65.6 web · D-W4-63 · P-W4 Σ-28 · security review of the web MINOR-3 · review w4-w7 R1 NIT-4): the scope
 * holds the patient's signed-in pages too — the screens and the routes of `/appointments`, `/ratings`, `/profile`, the
 * doctors those pages read (`doctor/ui/public-profiles`: which doctors a person sees is a fact of their health) and the
 * profile's addresses — so no relative's name, hour, note or review's words reaches an address, a storage or a log.
 */
const SCOPE = new RegExp(
	`^src/(?:${[
		'modules/(?:doctor-onboarding|appointments)/',
		'screens/doctor/onboarding/',
		'screens/doctors/\\[slug\\]/booking/',
		'screens/doctors/\\[slug\\]/hooks/use-screen\\.svelte\\.ts$',
		'screens/doctors/\\[slug\\]/details/\\[section\\]/hooks/use-screen\\.svelte\\.ts$',
		'routes/doctor/onboarding/',
		'routes/doctors/\\[slug\\]/booking/',
		'shared/lib/navigation/',
		// Wave 4.0 · screens 50–55.
		'screens/(?:appointments|ratings|profile)/',
		'routes/(?:appointments|ratings|profile)/',
		'modules/doctor/ui/public-profiles/',
		'modules/profile/lib/paths/',
		// 🔴 D-W53-03 (card w53-w1): the sign-up's address search, moved with its code to the shared client — path only;
		// 🔴 D-W53-21: and a new office of the doctor's dashboard, whose address lives in the page's memory alone; 🔴
		// D-W53-40 (card w53-w2): and one office's page and its pages with «Αποθήκευση», whose values live there alone too;
		// 🔴 D-W53-58 (card w53-w3): and the choice of the insurers with «Σε ποια ιατρεία;», in the page's memory alone.
		'shared/lib/address-search/',
		'modules/doctor-dashboard/ui/(?:practice-settings|offices|new-office|office|office-edit|insurers)/',
		// 🔴 D-W61-2G (card w61-w2, wave 6.1): the till's module — «Στοιχεία επιχείρησης» and every setting of the till after
		// it (the provider's codes of screen 101 among them) — its screen and its route.
		'modules/till/',
		'screens/doctor/till-settings/',
		'routes/doctor/\\(dashboard\\)/till-settings/',
		// 🔴 D-W61-A6 (card w61-w10, screen 97): the first set-up's screen and route — its steps in the page's memory alone
		// (the provider's codes of its third step among them), never an address, a storage or a log.
		'screens/doctor/till-setup/',
		'routes/doctor/\\(dashboard\\)/till-setup/',
		// 🔴 D-W61-B5 (card w61-w11, screen 96): the tab «Ταμείο»'s screen and route — the day's receipts, customers and
		// appointments in the page's memory alone; the office of this device goes through `$shared/storage` alone.
		'screens/doctor/till/',
		'routes/doctor/\\(dashboard\\)/till/',
		// 🔴 D-W62-45 · D-W62-48 (card w62-w4, screen 118): «Πελατολόγιο», whose screen and route compose the till's
		// businesses — the words searched in the page's memory alone, never an address, a storage or a log.
		'screens/doctor/patients/',
		'routes/doctor/\\(dashboard\\)/patients/',
		// D-W62-66 … 6B (card w62-w6, screen 107): the sale's screen and route — the receipt, its customer and its note in
		// the page's memory alone, never an address beyond the receipt's id, a storage or a log.
		'screens/doctor/till-sale/',
		'routes/doctor/\\(dashboard\\)/till-sale/',
		// 🔴 D-W64-2E (card w64-w2, screen 131): a document's screen and route — the document, its customer and its sends in
		// the page's memory alone, never an address beyond the document's id, a storage or a log.
		'screens/doctor/till-documents/',
		'routes/doctor/\\(dashboard\\)/till-documents/'
	].join('|')})`,
	'u'
);
/** The files whose reads are the drafts' own: each of their reads wears the sign-out's mark (MINOR-1 δ). */
const OWN_READS =
	/^src\/(modules\/(doctor-onboarding|appointments|till)|modules\/doctor\/ui\/public-profiles|shared\/lib\/address-search|screens\/doctor\/onboarding|screens\/doctors\/\[slug\]\/booking|screens\/(appointments|ratings|profile))\//u;
/**
 * Rewrites «every read of the module's files wears the sign-out's mark» (MINOR-1 δ) for ONE slice: 🔴 D-W51-72 (wave
 * 5.1, card w51-w8 round 2) — the cancel link's page has NO session, its one read is the link holder's, not a person's
 * of the session. Marked, it was forgotten on its way by the auth host's guest answer (`removePersonalQueries`) and the
 * page stayed «loading» (live 15/11, ~21″). Every other rule of the scope holds for it; its read must wear NO mark.
 */
const SESSIONLESS_READS = /^src\/modules\/appointments\/ui\/cancel-link\//u;
/** The only file that writes the address's search: the booking's closed, non-personal hints (P-W3 §3.2.5). */
const HINTS_WRITER = 'src/modules/appointments/lib/booking/url/index.ts';
// D-W62-D4 (card w62-w13, screen 114): the till's ONE writer of an address's search — `?from=<a receipt's uuid>` alone.
const HELD_WRITER = 'src/modules/till/lib/sale-fail/index.ts';

const WAYS_OUT: { pattern: RegExp; reason: string }[] = [
	{ pattern: /\b(localStorage|sessionStorage|indexedDB)\b/u, reason: 'a storage' },
	{ pattern: /\bdocument\.cookie\b/u, reason: 'a cookie' },
	{ pattern: /\bconsole\s*\./u, reason: 'a log' },
	{ pattern: /\b(sendBeacon|gtag|dataLayer|analytics)\b/iu, reason: 'analytics' },
	{ pattern: /\bpersistQueryClient\b|\bsetItem\b/u, reason: 'a persisted cache' },
	{ pattern: /\{@html\b|\binnerHTML\b|\binsertAdjacentHTML\b/u, reason: 'raw HTML' },
	// MINOR-1 β: the history's entries (D-W3-31: a real navigation only, with a depth), another window, the browser's cache.
	{ pattern: /\b(pushState|replaceState)\s*\(/u, reason: 'a history entry' },
	{ pattern: /\b(postMessage|BroadcastChannel)\b|\bwindow\.name\b/u, reason: 'another window' },
	{ pattern: /\bcaches\s*\.|\bCacheStorage\b/u, reason: 'a browser cache' }
];

/** MINOR-1 β: what writes an address's search, outside the booking's closed hints. */
const ADDRESS_WRITE =
	/\bnew\s+URLSearchParams\b|\bsearchParams\s*\.\s*(set|append)\s*\(|[?&][\w-]+=\$\{/u;
/**
 * MINOR-1 α: a mutable binding or container at a module's top level (`let`, `var`, `new Map()` …): one for every
 * visitor of the server, which the contract forbids («no mutable user/request state in module-level variables»).
 */
const MODULE_MUTABLE =
	/^(?:export\s+)?(?:(?:let|var)\s+[\w$]|const\s+[\w$]+(?:\s*:[^=]+)?\s*=\s*new\s+(?:Map|Set|WeakMap|WeakSet|Array|Object)\b)/mu;

/** A rune state written at a module's top level (not inside a class or a function): one for every visitor. */
const MODULE_STATE = /^(?:export\s+)?(?:let|const|var)\s+[\w$]+(?:\s*:[^=]+)?\s*=\s*\$state\b/mu;
/** A draft made once at a module's top level (review w3-w1 MINOR-5): one draft for every visitor of the server. */
const MODULE_DRAFT =
	/^(?:export\s+)?(?:let|const|var)\s+[\w$]+(?:\s*:[^=]+)?\s*=\s*new\s+(?:OnboardingDraft|BookingDraft)\b/mu;
/** A component's `<script module>` (or `context="module"`): its body runs once per server, not once per page. */
const SCRIPT_MODULE =
	/<script\b[^>]*\b(?:module|context=["']module["'])[^>]*>([\s\S]*?)<\/script>/gu;
/** The top level of a `<script module>`'s body: Prettier indents it by one tab. */
const indentless = (body: string) => body.replace(/^\t/gmu, '');

const scoped = () => readSourceFiles().filter((file) => SCOPE.test(file.path));

/** Every finding of the drafts' rules in `files`, as `path: reason`. */
function findings(files: SourceFile[]): string[] {
	return files.flatMap((file) => {
		if (/\.stories\./u.test(file.path)) return [];
		const found = WAYS_OUT.filter(({ pattern }) => pattern.test(file.text)).map(
			({ reason }) => `${file.path}: ${reason}`
		);
		if (/\.svelte\.ts$/u.test(file.path) && MODULE_STATE.test(file.text)) {
			found.push(`${file.path}: rune state at the module's top level`);
		}
		if (/\.ts$/u.test(file.path) && MODULE_DRAFT.test(file.text)) {
			found.push(`${file.path}: a draft at the module's top level`);
		}
		if (/\.ts$/u.test(file.path) && MODULE_MUTABLE.test(file.text)) {
			found.push(`${file.path}: mutable state at the module's top level`);
		}
		if (![HINTS_WRITER, HELD_WRITER].includes(file.path) && ADDRESS_WRITE.test(file.text)) {
			found.push(`${file.path}: an address's search written`);
		}
		if (/\.svelte$/u.test(file.path)) {
			for (const [, body] of file.text.matchAll(SCRIPT_MODULE)) {
				const top = indentless(body);
				if (MODULE_STATE.test(top)) found.push(`${file.path}: rune state in <script module>`);
				if (MODULE_DRAFT.test(top)) found.push(`${file.path}: a draft in <script module>`);
				if (MODULE_MUTABLE.test(top)) found.push(`${file.path}: mutable state in <script module>`);
			}
		}
		// Review w3-w2 R1 MAJOR-1: an answer written into the cache by hand gets no `meta` of its own — the file that
		// writes one marks the key first (`setQueryDefaults(…, { meta: personalQueryMeta })`), as the messages do.
		if (
			/\bsetQueryData\b/u.test(file.text) &&
			!/\bsetQueryDefaults\([^)]*personalQueryMeta/u.test(file.text)
		) {
			found.push(`${file.path}: a cache write without the sign-out's mark`);
		}
		// MINOR-1 δ: every read of the drafts' own files, `api/` or not (a `fetchQuery({ queryKey, queryFn })` in `ui/`).
		if (OWN_READS.test(file.path) && !SESSIONLESS_READS.test(file.path)) {
			const reads = [...file.text.matchAll(/\bqueryFn\b/gu)].length;
			const marks = [...file.text.matchAll(/meta: personalQueryMeta/gu)].length;
			if (marks < reads) found.push(`${file.path}: a read without the sign-out's mark`);
		}
		return found;
	});
}

const layout = () =>
	stripComments(readFileSync(join(projectRoot, 'src/routes/+layout.svelte'), 'utf8'));

describe('🔴 U-112.2: the drafts live in the root’s provider, and go nowhere', () => {
	it('the scan reads what it says', () => {
		const paths = scoped().map((file) => file.path);
		expect(paths).toContain(
			'src/modules/doctor-onboarding/ui/draft-host/hooks/onboarding-draft.svelte.ts'
		);
		expect(paths).toContain('src/modules/doctor-onboarding/ui/draft-host/page/index.svelte');
		expect(paths).toContain(
			'src/modules/appointments/ui/booking-draft/hooks/booking-draft.svelte.ts'
		);
		expect(paths).toContain('src/modules/appointments/api/readiness/queries.ts');
		// Card w3-w4: the sign-up's pages, its reads and its screen.
		expect(paths).toContain('src/modules/doctor-onboarding/ui/steps/hooks/use-step.svelte.ts');
		// 🔴 D-W53-03 (card w53-w1): the address search moved to the shared client — path only.
		expect(paths).toContain('src/shared/lib/address-search/queries.ts');
		expect(paths).toContain('src/screens/doctor/onboarding/[...step]/hooks/use-screen.svelte.ts');
		// W-5: every file of the two flows by name — the sign-up's 38–42 and their reads (w3-w5), the booking's change
		// screens, its 31 and its address (w3-w3), their routes and the history's reader, the profile reading the draft.
		for (const path of [
			'src/modules/doctor-onboarding/api/progress/endpoints.ts',
			'src/modules/doctor-onboarding/api/terms/queries.ts',
			'src/shared/lib/address-search/town.ts',
			'src/modules/doctor-onboarding/api/professions/queries.ts',
			'src/modules/doctor-onboarding/lib/payload/index.ts',
			'src/modules/doctor-onboarding/ui/steps/page/office.svelte',
			'src/modules/doctor-onboarding/ui/steps/page/amenities.svelte',
			'src/modules/doctor-onboarding/ui/steps/page/terms.svelte',
			'src/modules/doctor-onboarding/ui/steps/page/access.svelte',
			'src/modules/doctor-onboarding/ui/steps/page/done.svelte',
			'src/shared/lib/address-search/use-address-search.svelte.ts',
			'src/modules/appointments/api/relatives/endpoints.ts',
			'src/modules/appointments/api/phone/endpoints.ts',
			'src/modules/appointments/lib/booking/url/index.ts',
			'src/modules/appointments/lib/booking/note/index.ts',
			'src/modules/appointments/ui/booking/page/relative.svelte',
			'src/modules/appointments/ui/booking/page/phone.svelte',
			'src/modules/appointments/ui/booking/page/success.svelte',
			'src/modules/appointments/ui/booking/hooks/use-review.svelte.ts',
			'src/screens/doctors/[slug]/booking/[...step]/hooks/use-review.svelte.ts',
			'src/screens/doctors/[slug]/hooks/use-screen.svelte.ts',
			'src/screens/doctors/[slug]/details/[section]/hooks/use-screen.svelte.ts',
			'src/routes/doctors/[slug]/booking/+layout.server.ts',
			'src/routes/doctors/[slug]/booking/[...step]/+page.ts',
			'src/routes/doctor/onboarding/[...step]/+page.ts',
			'src/shared/lib/navigation/stored-page-state.ts',
			// Wave 4.0 (card w4-w9): the patient's signed-in pages, their routes, their doctors and the profile's addresses.
			'src/screens/appointments/[...path]/page/index.svelte',
			'src/screens/appointments/[...path]/hooks/use-screen.svelte.ts',
			'src/screens/appointments/[...path]/hooks/use-time.svelte.ts',
			'src/screens/ratings/[invitationId]/page/index.svelte',
			'src/screens/ratings/[invitationId]/hooks/use-screen.svelte.ts',
			'src/screens/profile/[...path]/page/index.svelte',
			'src/screens/profile/[...path]/hooks/use-screen.svelte.ts',
			'src/routes/appointments/[...path]/+page.ts',
			'src/routes/ratings/[invitationId]/+page.ts',
			'src/routes/profile/[...path]/+page.ts',
			'src/modules/doctor/ui/public-profiles/hooks/use-public-profiles.svelte.ts',
			'src/modules/profile/lib/paths/index.ts',
			'src/modules/appointments/ui/list/hooks/use-pages.svelte.ts',
			'src/modules/appointments/ui/relatives/page/index.svelte',
			'src/modules/appointments/ui/rating/page/index.svelte',
			// 🔴 D-W61-2G (card w61-w2): the till's module, its screen and its route.
			'src/modules/till/api/issuer/queries.ts',
			'src/modules/till/api/services-vat/queries.ts',
			'src/modules/till/api/readiness/index.ts',
			'src/modules/till/ui/business/hooks/use-business.svelte.ts',
			'src/modules/till/ui/settings/page/index.svelte',
			'src/screens/doctor/till-settings/[...path]/hooks/use-screen.svelte.ts',
			'src/routes/doctor/(dashboard)/till-settings/[...path]/+page.ts',
			// 🔴 D-W61-38 (card w61-w3, screen 100): «Έδρα και ιατρεία» — the tills' reads and writes, the page of an office.
			'src/modules/till/api/branches/queries.ts',
			'src/modules/till/api/branches/endpoints.ts',
			'src/modules/till/ui/offices/hooks/use-offices.svelte.ts',
			'src/modules/till/ui/offices/hooks/use-office.svelte.ts',
			'src/modules/till/ui/offices/components/office.svelte',
			// 🔴 D-W61-4F (card w61-w4, screen 101): the provider's account and the registry's codes — their reads and writes,
			// the two forms where the secrets are typed, and the 99's lookup.
			'src/modules/till/api/provider/queries.ts',
			'src/modules/till/api/provider/endpoints.ts',
			'src/modules/till/api/registry/queries.ts',
			'src/modules/till/api/registry/endpoints.ts',
			'src/modules/till/lib/provider/index.ts',
			'src/modules/till/ui/provider/hooks/use-provider.svelte.ts',
			'src/modules/till/ui/provider/hooks/use-connection.svelte.ts',
			'src/modules/till/ui/provider/hooks/use-registry.svelte.ts',
			'src/modules/till/ui/provider/components/connection.svelte',
			'src/modules/till/ui/provider/components/registry.svelte',
			// 🔴 D-W61-59 (card w61-w5, screen 102): the series of an office — their reads and writes, the page that takes its
			// office from the address (a server id only, never a draft).
			'src/modules/till/api/series/queries.ts',
			'src/modules/till/api/series/endpoints.ts',
			'src/modules/till/lib/series/index.ts',
			'src/modules/till/ui/series/hooks/use-series.svelte.ts',
			'src/modules/till/ui/series/page/index.svelte',
			'src/modules/till/ui/series/components/list.svelte',
			// 🔴 D-W61-69 (card w61-w6, screen 103): one series, a new one, one of its taxes — their reads and writes, the
			// pages whose values live in the page's memory alone, and the bounds and words they keep.
			'src/modules/till/lib/series-form/index.ts',
			'src/modules/till/ui/series/hooks/use-create.svelte.ts',
			'src/modules/till/ui/series/hooks/use-detail.svelte.ts',
			'src/modules/till/ui/series/hooks/use-tax.svelte.ts',
			'src/modules/till/ui/series/hooks/refresh.ts',
			'src/modules/till/ui/series/components/hub.svelte',
			'src/modules/till/ui/series/components/create.svelte',
			'src/modules/till/ui/series/components/detail.svelte',
			'src/modules/till/ui/series/components/tax.svelte',
			'src/modules/till/ui/series/components/confirm.svelte',
			// 🔴 D-W61-79 (card w61-w7, screen 104): the doctor's items — their reads and writes, and the page whose search and
			// filter live in its memory alone (never in an address, a storage or a log).
			'src/modules/till/api/items/queries.ts',
			'src/modules/till/api/items/endpoints.ts',
			'src/modules/till/lib/items/index.ts',
			'src/modules/till/ui/items/hooks/use-items.svelte.ts',
			'src/modules/till/ui/items/page/index.svelte',
			'src/modules/till/ui/items/components/list.svelte',
			'src/modules/till/ui/items/components/archived.svelte',
			// 🔴 D-W61-89 (card w61-w8, screen 105): one item, a new one — their reads and writes, the form whose values live in
			// the page's memory alone, the window of its archive, and the bounds and words they keep.
			'src/modules/till/lib/item-form/index.ts',
			'src/modules/till/ui/items/hooks/use-item.svelte.ts',
			'src/modules/till/ui/items/hooks/refresh.ts',
			'src/modules/till/ui/items/components/hub.svelte',
			'src/modules/till/ui/items/components/form.svelte',
			'src/modules/till/ui/items/components/confirm.svelte',
			'src/modules/till/ui/items/components/pick-row.svelte',
			// 🔴 D-W61-94 (card w61-w9, screen 106): one item for each service without one — the write of many, the page whose
			// rows (text and price as typed) live in its memory alone, and the rules and words they keep.
			'src/modules/till/lib/from-services/index.ts',
			'src/modules/till/ui/items/hooks/use-from-services.svelte.ts',
			'src/modules/till/ui/items/components/from-services.svelte',
			// 🔴 D-W61-A6 (card w61-w10, screen 97): the first set-up — its reads and writes (the catalogue, the menus of payment,
			// the series' first numbers), the wizard's rules, its steps (the provider's codes typed in its third), its screen and
			// route, and the two forms it shares with 99 and 101.
			'src/modules/till/api/payment-methods/endpoints.ts',
			'src/modules/till/api/payment-methods/queries.ts',
			'src/modules/till/lib/setup/index.ts',
			'src/modules/till/ui/setup/hooks/use-setup.svelte.ts',
			'src/modules/till/ui/setup/hooks/use-offices.svelte.ts',
			'src/modules/till/ui/setup/hooks/use-series.svelte.ts',
			'src/modules/till/ui/setup/hooks/use-items.svelte.ts',
			'src/modules/till/ui/setup/hooks/use-pay.svelte.ts',
			'src/modules/till/ui/setup/components/provider.svelte',
			'src/modules/till/ui/setup/page/index.svelte',
			'src/modules/till/ui/business/components/fields.svelte',
			'src/modules/till/ui/provider/components/connection-fields.svelte',
			'src/screens/doctor/till-setup/hooks/use-screen.svelte.ts',
			'src/routes/doctor/(dashboard)/till-setup/+page.svelte',
			// 🔴 D-W61-B5 (card w61-w11, screen 96): the tab «Ταμείο» — the day's reads (receipts, customers' names,
			// appointments, the open receipt), the page, its screen and route.
			'src/modules/till/api/documents/endpoints.ts',
			'src/modules/till/api/documents/queries.ts',
			'src/modules/till/api/documents/map.ts',
			'src/modules/till/api/cart/queries.ts',
			'src/modules/till/lib/home/index.ts',
			'src/modules/till/ui/home/hooks/use-home.svelte.ts',
			'src/modules/till/ui/home/page/index.svelte',
			'src/screens/doctor/till/hooks/use-screen.svelte.ts',
			'src/routes/doctor/(dashboard)/till/+page.svelte',
			// 🔴 D-W62-14 (card w62-w1, screen 120): «Τρόποι πληρωμής» — the office's menu from its bundle and its write, the
			// page whose order lives in its memory alone (never in an address, a storage or a log), and the rules it keeps.
			'src/modules/till/api/payment-methods/map.ts',
			'src/modules/till/lib/pay-methods/index.ts',
			'src/modules/till/ui/pay-methods/hooks/use-pay-methods.svelte.ts',
			'src/modules/till/ui/pay-methods/page/index.svelte',
			'src/modules/till/ui/pay-methods/components/row.svelte',
			// D-W62-66 … 6B (card w62-w6, screen 107): «Νέα απόδειξη» — the receipt's read and writes, its mapper, the page
			// whose note is typed in its memory alone, its screen and route.
			'src/modules/till/api/cart/endpoints.ts',
			'src/modules/till/api/cart/map.ts',
			'src/modules/till/lib/sale/index.ts',
			'src/modules/till/ui/sale/hooks/use-sale.svelte.ts',
			'src/modules/till/ui/sale/page/index.svelte',
			'src/modules/till/ui/sale/components/note.svelte',
			'src/screens/doctor/till-sale/[...path]/hooks/use-screen.svelte.ts',
			'src/screens/doctor/till-sale/[...path]/page/index.svelte',
			'src/routes/doctor/(dashboard)/till-sale/[...path]/+page.ts',
			// D-W62-75 … 7A (card w62-w7, screen 108): «Προσθήκη στην απόδειξη» — the item «Ποσό» opens with (its read and its
			// write), the page whose search, price and amount typed live in its memory alone, its sheets and the rules they keep.
			'src/modules/till/api/items/map.ts',
			'src/modules/till/ui/sale/hooks/use-add.svelte.ts',
			'src/modules/till/ui/sale/components/add.svelte',
			'src/modules/till/ui/sale/components/catalogue.svelte',
			'src/modules/till/ui/sale/components/amount.svelte',
			'src/modules/till/ui/sale/components/sheets.svelte',
			// D-W62-84 … 8B (card w62-w8, screen 109): «Η γραμμή» — its one write through the receipt's writer, the page whose
			// quantity and price live in its memory alone (never in an address, a storage or a log), and the rules they keep.
			'src/modules/till/lib/sale-line/index.ts',
			'src/modules/till/ui/sale/hooks/use-line.svelte.ts',
			'src/modules/till/ui/sale/components/line.svelte',
			// D-W62-94 … 99 (card w62-w9, screen 110): «Παραστατικό για αυτή την απόδειξη» and «Φόροι του τιμολογίου» — the
			// office's series read while the window is open, the series and the tax's answer through the receipt's one writer.
			'src/modules/till/lib/sale-series/index.ts',
			'src/modules/till/lib/sale-taxes/index.ts',
			'src/modules/till/ui/sale/hooks/use-series.svelte.ts',
			'src/modules/till/ui/sale/components/series-sheet.svelte',
			'src/modules/till/ui/sale/components/taxes.svelte',
			// D-W62-A7 … AB (card w62-w10, screen 111): «Πελάτης» — the patient's and the business's write through the
			// receipt's one writer, the words searched and the tax number typed in the page's memory alone (never an address,
			// a storage or a log), the new customer of 119 with the receipt's end.
			'src/modules/till/lib/sale-customer/index.ts',
			'src/modules/till/ui/sale/hooks/use-customer.svelte.ts',
			'src/modules/till/ui/sale/components/customer.svelte',
			'src/modules/till/ui/sale/components/customer-new.svelte',
			'src/modules/till/ui/sale/components/choice-rows.svelte',
			'src/modules/till/ui/customer/hooks/use-new.svelte.ts',
			'src/modules/till/ui/customer/components/new.svelte',
			// D-W62-B7 … BD (card w62-w11, screen 112): «Πληρωμή» — the choices, the mobile / email typed and the payment's key
			// in the page's memory alone (never an address, a storage or a log); this browser's station by its id alone.
			'src/modules/till/lib/sale-pay/index.ts',
			'src/modules/till/api/stations/endpoints.ts',
			// 🔴 D-W62-EI (card w62-w14b): this browser's station, read and written in ONE place for 112, 114 and 115.
			'src/modules/till/api/stations/browser.ts',
			'src/modules/till/ui/sale/hooks/use-pay.svelte.ts',
			'src/modules/till/ui/sale/components/pay.svelte',
			'src/modules/till/ui/sale/components/pay-bar.svelte',
			// D-W62-C5 … CB (card w62-w12, screen 113): «Κάρτα σε εξέλιξη» — the payment's read and its one cancel, its mapper
			// (the closed fields alone), the page's words and the page: the press's id in the page's memory alone.
			'src/modules/till/api/attempts/endpoints.ts',
			'src/modules/till/api/attempts/map.ts',
			'src/modules/till/api/attempts/queries.ts',
			'src/modules/till/lib/sale-run/index.ts',
			'src/modules/till/ui/run/hooks/use-run.svelte.ts',
			'src/modules/till/ui/run/components/view.svelte',
			'src/modules/till/ui/run/page/index.svelte',
			// D-W62-D4 … DC (card w62-w13, screen 114): «Η πληρωμή δεν ολοκληρώθηκε» — the statement and the question to the
			// provider, the pick and the keys in the page's memory alone; the page's words; «Δοκιμάστε ξανά» reads this
			// browser's station by the office's id (never writes it), and 112's «Η σύνδεση χάθηκε…» keeps its plan in memory.
			'src/modules/till/lib/sale-fail/index.ts',
			'src/modules/till/ui/run/hooks/use-fail.svelte.ts',
			'src/modules/till/ui/run/components/fail.svelte',
			// D-W62-E4 … EB (card w62-w14, screen 115): «Εκδόθηκε» — the issued receipt read only, «Δόθηκαν» in the page's memory,
			// «Στείλτε ξανά» with its picks, its typed recipient and its key in the page's memory alone; this browser's station.
			'src/modules/till/api/issued/map.ts',
			'src/modules/till/api/issued/queries.ts',
			'src/modules/till/api/delivery/map.ts',
			'src/modules/till/api/delivery/endpoints.ts',
			'src/modules/till/lib/sale-done/index.ts',
			'src/modules/till/ui/done/hooks/use-done.svelte.ts',
			// Rewritten by D-W64-2J (card w64-w2): «Δόθηκαν» is the payment's own (the server keeps it) — the page's memory
			// of it (`hooks/given.ts`) is gone.
			'src/modules/till/ui/done/components/view.svelte',
			'src/modules/till/ui/done/components/again.svelte',
			'src/modules/till/ui/done/page/index.svelte',
			// 🔴 D-W62-E9 (card w62-w14p, screen 115): the browser's print — the print model read anew with each press (the tax
			// numbers an invoice prints among it), the template's layout, the paper's words, the sheet; nothing of it kept.
			'src/modules/till/api/receipt-print/endpoints.ts',
			'src/modules/till/api/receipt-print/map.ts',
			'src/modules/till/api/receipt-print/queries.ts',
			'src/modules/till/lib/sale-print/index.ts',
			// Widened by D-W63-41 (card w63-w4): the paper in its own slice, 115's print and 127's A4 preview.
			'src/modules/till/ui/receipt/page/index.svelte',
			// 🔴 D-W62-ED (card w62-w14b, round B of 115): «Νέα απόδειξη» of 96 and 115 and its question, the open receipt read
			// in the query cache alone; 96's way to a payment's 113 / 114, read on the press alone.
			'src/modules/till/ui/new-receipt/hooks/use-new-receipt.svelte.ts',
			'src/modules/till/ui/new-receipt/page/index.svelte',
			'src/modules/till/ui/home/hooks/use-home.svelte.ts',
			// 🔴 D-W62-G7 … GB (card w62-w16, screen 117): «Απόδειξη από ραντεβού» — the appointment's receipt in its three
			// forms, its one write and the question; 107's «Ραντεβού», the service without an item and its window (the
			// choice and «πάντα» in the page's memory alone, never an address, a storage or a log).
			'src/modules/till/lib/appointment-receipt/index.ts',
			'src/modules/till/lib/sale-appointment/index.ts',
			'src/modules/till/ui/appointment-receipt/hooks/use-appointment-receipt.svelte.ts',
			'src/modules/till/ui/appointment-receipt/components/block.svelte',
			'src/modules/till/ui/appointment-receipt/components/row.svelte',
			'src/modules/till/ui/appointment-receipt/page/index.svelte',
			'src/modules/till/ui/sale/hooks/use-appointment-item.svelte.ts',
			'src/modules/till/ui/sale/components/missing.svelte',
			'src/modules/till/ui/sale/components/item-dialog.svelte',
			// 🔴 D-W63-40 … 46 (card w63-w4, screen 127): «Εμφάνιση απόδειξης» — the logo read on the device and sent once, the
			// message in the page's memory until «Αποθήκευση», the preview's paper in the query cache alone, its picture a
			// `blob:` address given back at each change and on leaving.
			'src/modules/till/api/look/endpoints.ts',
			'src/modules/till/api/look/map.ts',
			'src/modules/till/api/look/queries.ts',
			'src/modules/till/lib/look/index.ts',
			'src/modules/till/ui/look/hooks/use-look.svelte.ts',
			'src/modules/till/ui/look/page/index.svelte',
			// 🔴 D-W63-50 … 58 (card w63-w5, screen 128): «Αποστολή με email και SMS» — the doctor's ways and units, the test's
			// address ONLY masked and in the page's memory alone, the patient's email and SMS in the query cache alone while
			// shown, drawn from data (no HTML, no frame), the logo a `data:` image of the mapper's.
			'src/modules/till/api/delivery-settings/endpoints.ts',
			'src/modules/till/api/delivery-settings/map.ts',
			'src/modules/till/api/delivery-settings/queries.ts',
			'src/modules/till/lib/delivery/index.ts',
			'src/modules/till/ui/delivery/hooks/use-delivery.svelte.ts',
			'src/modules/till/ui/delivery/page/index.svelte',
			'src/modules/till/ui/delivery/components/mail.svelte',
			'src/modules/till/ui/delivery/components/sms.svelte',
			'src/modules/till/ui/delivery/components/preview.svelte',
			// 🔴 D-W64-21 … 2L (card w64-w2, screen 131): «Το παραστατικό» — the same read as 115 with its customer, its sends
			// (masked) and its lines, its words, its page and its PDF handed to the browser; the list's words, period and
			// filters in the page's memory alone (marked), never an address beyond the document's id, a storage or a log.
			'src/modules/till/lib/document/index.ts',
			'src/modules/till/ui/done/components/document.svelte',
			'src/modules/till/ui/document/page/index.svelte',
			'src/modules/till/ui/documents/hooks/memory.ts',
			'src/screens/doctor/till-documents/[documentId]/hooks/use-screen.svelte.ts',
			'src/routes/doctor/(dashboard)/till-documents/[documentId]/+page.ts',
			// 🔴 D-W64-31 … 3A (card w64-w3, screen 132): «Πιστωτικό» — the preview read only, its masked recipient, the way
			// and the recipient typed and the refund's key in the page's memory alone, this browser's station; the issued
			// credit note's «Εκδόθηκε» in the navigation's memory alone; the list beside it shared with 131.
			'src/modules/till/api/credit/endpoints.ts',
			'src/modules/till/api/credit/map.ts',
			'src/modules/till/api/credit/queries.ts',
			'src/modules/till/lib/credit/index.ts',
			'src/modules/till/ui/credit/hooks/use-credit.svelte.ts',
			'src/modules/till/ui/credit/components/view.svelte',
			'src/modules/till/ui/credit/page/index.svelte',
			'src/modules/till/ui/document/components/list.svelte',
			'src/screens/doctor/till-documents/[documentId]/credit/hooks/use-screen.svelte.ts',
			'src/routes/doctor/(dashboard)/till-documents/[documentId]/credit/+page.ts',
			// 🔴 D-W64-41 … 4E (card w64-w4, screen 133): «Επιστροφή σε εξέλιξη» — the refund read only, its masked recipient,
			// the keys of «Ακύρωση», «Μετρητά αντί για κάρτα», «Δοκιμάστε ξανά», «Δήλωση» and the pick in the page's memory
			// alone, this browser's station; the credit note's «Εκδόθηκε» in the navigation's memory alone.
			'src/modules/till/lib/refund/index.ts',
			'src/modules/till/ui/refund/hooks/use-refund.svelte.ts',
			'src/modules/till/ui/refund/components/view.svelte',
			'src/modules/till/ui/refund/page/index.svelte',
			'src/screens/doctor/till-documents/[documentId]/refund/[attemptId]/hooks/use-screen.svelte.ts',
			'src/routes/doctor/(dashboard)/till-documents/[documentId]/refund/[attemptId]/+page.ts',
			// 🔴 D-W64-51 … 5C (card w64-w5, screen 134): «Διόρθωση απορριφθέντος» — the refused document read only, the day,
			// the reason of a cancel and the choice of a customer in the page's memory alone; the correction's «Διορθώθηκε» in the
			// navigation's memory alone (what changed, the old number); the writes with the till's reason, never kept.
			'src/modules/till/api/correction/endpoints.ts',
			'src/modules/till/api/correction/map.ts',
			'src/modules/till/api/correction/queries.ts',
			'src/modules/till/lib/fix/index.ts',
			'src/modules/till/ui/fix/hooks/use-fix.svelte.ts',
			'src/modules/till/ui/fix/hooks/use-other.svelte.ts',
			'src/modules/till/ui/fix/components/view.svelte',
			'src/modules/till/ui/fix/components/dialogs.svelte',
			'src/modules/till/ui/fix/components/other.svelte',
			'src/modules/till/ui/fix/components/new.svelte',
			'src/modules/till/ui/fix/page/index.svelte',
			'src/screens/doctor/till-documents/[documentId]/fix/[...step]/hooks/use-screen.svelte.ts',
			'src/routes/doctor/(dashboard)/till-documents/[documentId]/fix/[...step]/+page.ts'
		])
			expect(paths, path).toContain(path);
		expect(paths.every((path) => SCOPE.test(path))).toBe(true);
	});

	it('🔴 U-112.2 / U-65.6: κανένα προσωπικό στοιχείο σε storage, URL, log — no code of the drafts holds a way out', () => {
		expect(findings(scoped())).toEqual([]);
	});

	// Rewritten by D-W62-EI (card w62-w14b, round B of 115): «the one storage 112 touches is this browser's station» — still
	// so, through the till's ONE place of the station (`api/stations/browser.ts`), never a copy in a page.
	it('🔴 D-W62-BD · D-W62-BB · EI (cards w62-w11, w62-w14b, screen 112): the payment’s key lives in the page’s memory alone — the one storage 112 touches is this browser’s station, by two ids, in ONE place', () => {
		const pay = scoped().filter((file) =>
			/till\/(?:ui\/sale|lib\/sale-pay|api\/stations)\//u.test(file.path)
		);
		expect(pay.length).toBeGreaterThan(4);
		const stores = pay.flatMap((file) =>
			[...file.text.matchAll(/from '\$shared\/storage[^']*'/gu)].map(
				(match) => `${file.path}: ${match[0]}`
			)
		);
		expect(stores).toEqual([
			"src/modules/till/api/stations/browser.ts: from '$shared/storage/till-station-storage'"
		]);
		const station = pay.find((file) => file.path.endsWith('api/stations/browser.ts'))?.text ?? '';
		// Widened by D-W63-23 (card w63-w2, screen 125): «ξέχνα ένα ιατρείο» — still the ONE place, still by the office's id.
		expect(
			[...station.matchAll(/(?:read|write|forget)TillStation\w*\(([^)]*)\)/gu)].map((m) => m[0])
		).toEqual([
			'readTillStation(officeId)',
			'readTillStation(officeId)',
			'writeTillStation(officeId, station)',
			'forgetTillStation(officeId)'
		]);
		const hook = pay.find((file) => file.path.endsWith('use-pay.svelte.ts'))?.text ?? '';
		expect(hook).toMatch(/ensureTillBrowserStation\(officeId\)/u);
		expect(hook).not.toMatch(/writeTill\w*\([^)]*(?:key|reservation)/u);
	});

	it('🔴 D-W62-EI (negative): no page of the till reads or writes this browser’s station itself — `api/stations/browser.ts` alone', () => {
		const touching = scoped()
			.filter((file) => /\b(?:read|write|forget)TillStation\w*\(/u.test(file.text))
			.map((file) => file.path);
		expect(touching).toEqual(['src/modules/till/api/stations/browser.ts']);
	});

	it('🔴 D-W62-CB (card w62-w12, screen 113): nothing of a running payment is kept by the browser — its files touch no storage at all, its id lives in the address alone, the cancel’s id in the page’s memory', () => {
		const run = scoped().filter((file) =>
			/till\/(?:ui\/run|lib\/sale-run|lib\/sale-fail|api\/attempts)\//u.test(file.path)
		);
		expect(run.length).toBeGreaterThan(9);
		const stores = run.flatMap((file) =>
			[...file.text.matchAll(/from '\$shared\/storage[^']*'/gu)].map(
				(match) => `${file.path}: ${match[0]}`
			)
		);
		// D-W62-D6 · DB (card w62-w13, screen 114): «Δοκιμάστε ξανά» READS this browser's station by the office's id — the
		// one storage of 113 / 114, never written there, nothing of the payment in it. Rewritten by D-W62-EI (card w62-w14b):
		// read through the till's ONE place of the station (`api/stations`) — no storage import in 113 / 114 any more.
		expect(stores).toEqual([]);
		const fail = run.find((file) => file.path.endsWith('use-fail.svelte.ts'))?.text ?? '';
		const stored = [...fail.matchAll(/(?:read|write|ensure|forget)Till\w*Station\w*\([^)]*\)/gu)];
		expect(stored.map((match) => match[0])).toEqual(['readTillBrowserStation(cart.officeId)']);
		const hook = run.find((file) => file.path.endsWith('use-run.svelte.ts'))?.text ?? '';
		expect(hook).toMatch(/let reservation: string \| null = null;/u);
		expect(hook).not.toMatch(/\$state[^;]*reservation|reservation[^;]*\$state/u);
		// D-W62-D4: the one search 114 writes is `?from=` with a receipt's uuid, checked before it is written.
		const writer = run.find((file) => file.path === HELD_WRITER)?.text ?? '';
		expect(writer.match(/[?&][\w-]+=\$\{/gu)).toEqual(['?from=${']);
		expect(writer).toMatch(
			/isUuid\(fromCartId\) \? `\$\{runAddress\}\?from=\$\{encodeURIComponent\(fromCartId\)\}`/u
		);
		// D-W62-D7 · D9: the statement's key and «Δοκιμάστε ξανά»'s plan in the page's memory alone, never a rune.
		expect(fail).toMatch(
			/let decision: \{ key: string; pick: TillSaleFailPick \} \| null = null;/u
		);
		expect(fail).not.toMatch(
			/\$state[^;]*(?:decision|again)\b[^;]*;|(?:decision|again) = \$state/u
		);
	});

	// Rewritten by D-W64-2J (U-318 over D-W62-B9 / E5, card w64-w2): «Δόθηκαν lives in the page’s memory (marked)» ⇒ it is the
	// payment's own, read with the receipt — the files of 115 / 131 write no cache by hand at all.
	it('🔴 D-W62-E4 … EB · D-W64-2J (cards w62-w14, w64-w2; screens 115, 131): nothing of the issued receipt is kept by the browser — its one storage is this browser’s station by two ids, «Δόθηκαν» the payment’s own, no cache written by hand, the send’s key never in a rune, no address written', () => {
		const done = scoped().filter((file) =>
			/till\/(?:ui\/done|lib\/sale-done|api\/issued|api\/delivery)\//u.test(file.path)
		);
		expect(done.length).toBeGreaterThan(9);
		const stores = done.flatMap((file) =>
			[...file.text.matchAll(/from '\$shared\/storage[^']*'/gu)].map(
				(match) => `${file.path}: ${match[0]}`
			)
		);
		// D-W62-E1 · BB: «Στείλτε ξανά» sends from this browser's station — read by the office's id, written once with a press.
		// Rewritten by D-W62-EI (card w62-w14b): through the till's ONE place of the station (`api/stations`) — no storage
		// import in 115 any more.
		expect(stores).toEqual([]);
		const hook = done.find((file) => file.path.endsWith('use-done.svelte.ts'))?.text ?? '';
		expect(hook).toMatch(/ensureTillBrowserStation\(officeId\)/u);
		expect(hook).not.toMatch(/(?:read|write|forget)TillStation\w*\(/u);
		expect(hook).toMatch(/let reservation: \{ send: string; key: string \} \| null = null;/u);
		expect(hook).not.toMatch(/\$state[^;]*reservation|reservation[^;]*= \$state/u);
		// D-W64-2J: «Δόθηκαν» comes with the read — nothing of the receipt is written into the query cache by hand.
		expect(done.some((file) => file.path.endsWith('hooks/given.ts'))).toBe(false);
		expect(
			done.filter((file) => /\bsetQueryData\b/u.test(file.text)).map((file) => file.path)
		).toEqual([]);
		expect(done.filter((file) => ADDRESS_WRITE.test(file.text))).toEqual([]);
	});

	it('🔴 D-W64-3A · D-W64-34 (card w64-w3, screen 132): nothing of «Πιστωτικό» is kept by the browser — no storage of its own (this browser’s station through the till’s ONE place), no cache written by hand, the refund’s key never in a rune, the navigation’s memory the credit note’s id alone, no address written', () => {
		const credit = scoped().filter((file) =>
			/till\/(?:ui\/credit|lib\/credit|api\/credit)\//u.test(file.path)
		);
		expect(credit.length).toBeGreaterThan(6);
		expect(credit.filter((file) => /from '\$shared\/storage/u.test(file.text))).toEqual([]);
		expect(credit.filter((file) => /\bsetQueryData\b/u.test(file.text))).toEqual([]);
		expect(credit.filter((file) => ADDRESS_WRITE.test(file.text))).toEqual([]);
		const hook = credit.find((file) => file.path.endsWith('use-credit.svelte.ts'))?.text ?? '';
		expect(hook).toMatch(/ensureTillBrowserStation\(officeId\)/u);
		expect(hook).toMatch(/let key: string \| null = null;/u);
		expect(hook).not.toMatch(/\$state[^;]*\bkey\b|\bkey[^;]*= \$state/u);
		expect(hook.match(/state: \{[^}]*\}/gu)).toEqual(['state: { tillCreditIssued: { documentId }']);
	});

	it('🔴 D-W64-44 · D-W64-46 (card w64-w4, screen 133): nothing of «Επιστροφή σε εξέλιξη» is kept by the browser — no storage of its own (this browser’s station through the till’s ONE place), no cache written by hand, no key in a rune, the navigation’s memory the credit note’s id alone, no address written', () => {
		const refund = scoped().filter((file) => /till\/(?:ui\/refund|lib\/refund)\//u.test(file.path));
		expect(refund.length).toBeGreaterThan(4);
		expect(refund.filter((file) => /from '\$shared\/storage/u.test(file.text))).toEqual([]);
		expect(refund.filter((file) => /\bsetQueryData\b/u.test(file.text))).toEqual([]);
		expect(refund.filter((file) => ADDRESS_WRITE.test(file.text))).toEqual([]);
		const hook = refund.find((file) => file.path.endsWith('use-refund.svelte.ts'))?.text ?? '';
		expect(hook).toMatch(/ensureTillBrowserStation\(officeId\)/u);
		for (const key of ['reservation', 'cashKey', 'againKey', 'decision']) {
			expect(hook).toMatch(new RegExp(`let ${key}: [^\\n]+ = null;`, 'u'));
			expect(hook).not.toMatch(new RegExp(`let ${key}[^\\n]*= \\$state`, 'u'));
		}
		expect(hook.match(/state: \{[^}]*\}/gu)).toEqual([
			'state: { tillCreditIssued: { documentId: issuedCredit }'
		]);
	});

	it('🔴 D-W64-53 · D-W64-54 (card w64-w5, screen 134): nothing of «Διόρθωση» is kept by the browser — no storage, no cache written by hand, no address written; the navigation’s memory the document’s id, what changed and the number it had alone', () => {
		const fix = scoped().filter((file) =>
			/till\/(?:ui\/fix|lib\/fix|api\/correction)\//u.test(file.path)
		);
		expect(fix.length).toBeGreaterThan(8);
		expect(fix.filter((file) => /from '\$shared\/storage/u.test(file.text))).toEqual([]);
		expect(fix.filter((file) => /\bsetQueryData\b/u.test(file.text))).toEqual([]);
		expect(fix.filter((file) => ADDRESS_WRITE.test(file.text))).toEqual([]);
		const hook = fix.find((file) => file.path.endsWith('use-fix.svelte.ts'))?.text ?? '';
		expect(hook).toMatch(
			/tillFixed: \{\s*documentId,\s*correction: done\.correction as TillCorrection,\s*\.\.\.\(done\.correction === 'counterpart' \? \{ registry: done\.registry \} : \{\}\),\s*\.\.\.\(from \? \{ from \} : \{\}\)\s*\}/u
		);
		expect(hook.match(/tillFixed/gu)).toHaveLength(1);
	});

	// Widened by D-W63-41 (card w63-w4): the paper's path (`ui/receipt`), its own slice since 127.
	it('🔴 D-W62-E9 (card w62-w14p, screen 115): nothing of the printed receipt is kept by the browser — its files touch no storage, write no cache by hand and no address; its read lives in the query cache alone, removed after its print', () => {
		const print = scoped().filter((file) =>
			/till\/(?:api\/receipt-print|lib\/sale-print)\/|till\/ui\/receipt\/page\/index\.svelte$/u.test(
				file.path
			)
		);
		expect(print.length).toBeGreaterThan(4);
		expect(print.filter((file) => /from '\$shared\/storage/u.test(file.text))).toEqual([]);
		expect(print.filter((file) => /\bsetQueryData\b/u.test(file.text))).toEqual([]);
		expect(print.filter((file) => ADDRESS_WRITE.test(file.text))).toEqual([]);
		const hook = scoped().find((file) => file.path.endsWith('done/hooks/use-done.svelte.ts'));
		expect(hook?.text).toMatch(/client\.removeQueries\(\{\s*queryKey: tillQueryKeys\.salePrint\(/u);
		expect(hook?.text).not.toMatch(/\$state[^;]*TillSaleReceipt/u);
	});

	it('🔴 U-112.2: provider στη ρίζα, όχι module singleton — the root layout composes the sign-up’s host inside the session and around the frame', () => {
		const text = layout();
		expect(text).toMatch(
			/import OnboardingDraftHost from '\$modules\/doctor-onboarding\/ui\/draft-host';/u
		);
		const auth = text.indexOf('<AuthHost');
		const host = text.indexOf('<OnboardingDraftHost>');
		const frame = text.indexOf('<SiteFrame>');
		expect(auth).toBeGreaterThan(-1);
		expect(host).toBeGreaterThan(auth);
		expect(frame).toBeGreaterThan(host);
		expect(text.indexOf('</OnboardingDraftHost>')).toBeGreaterThan(text.indexOf('</SiteFrame>'));
		const draft = scoped().find((file) => file.path.endsWith('onboarding-draft.svelte.ts'));
		expect(draft?.text).toContain("createContext<OnboardingDraft>('OnboardingDraft')");
	});

	it('🔴 U-112.2 (P-W3 §3.2.8): the root layout composes the booking’s host too — inside the session, around the frame', () => {
		const text = layout();
		expect(text).toMatch(
			/import BookingDraftHost from '\$modules\/appointments\/ui\/booking-draft';/u
		);
		const auth = text.indexOf('<AuthHost');
		const host = text.indexOf('<BookingDraftHost>');
		const frame = text.indexOf('<SiteFrame>');
		expect(host).toBeGreaterThan(auth);
		expect(frame).toBeGreaterThan(host);
		expect(text.indexOf('</BookingDraftHost>')).toBeGreaterThan(text.indexOf('</SiteFrame>'));
		const draft = scoped().find((file) => file.path.endsWith('booking-draft.svelte.ts'));
		expect(draft?.text).toContain("createContext<BookingDraft>('BookingDraft')");
	});

	it('(negative) the scan finds a way out, a singleton (a rune state, a draft or any mutable at the top, a `<script module>`), the history, the address, another window, a browser cache and an unmarked read when they are planted — security web MINOR-1', () => {
		const planted = (path: string, text: string): SourceFile => ({
			path,
			text: stripComments(text)
		});
		expect(
			findings([
				planted(
					'src/modules/doctor-onboarding/ui/steps/hooks/use-basic.svelte.ts',
					"export const memory = $state({});\nsessionStorage.setItem('dob', value);\nconsole.log(value);"
				),
				planted(
					'src/modules/doctor-onboarding/ui/steps/page/office.svelte',
					'<p>{@html gettingThere}</p>'
				),
				planted(
					'src/modules/doctor-onboarding/api/progress/index.ts',
					'export const progressQuery = () => ({ queryKey: [], queryFn: read });'
				),
				planted(
					'src/modules/doctor-onboarding/ui/draft-host/hooks/ok.svelte.ts',
					'class A {\n\tedits = $state({});\n}\nfunction b() {\n\tlet c = $state(0);\n\tconst d = new OnboardingDraft();\n}'
				),
				planted(
					'src/modules/doctor-onboarding/ui/steps/hooks/use-shared.svelte.ts',
					'export const draft = new OnboardingDraft();'
				),
				planted(
					'src/modules/appointments/ui/booking/page/index.svelte',
					'<script lang="ts" module>\n\tlet memory = $state({});\n\texport const shared = new BookingDraft();\n</script>\n<script lang="ts">\n\tlet own = $state(0);\n</script>'
				),
				planted(
					'src/modules/appointments/ui/booking/hooks/use-review.svelte.ts',
					'client.setQueryData(appointmentsQueryKeys.detail(id), appointment);'
				),
				planted(
					'src/modules/appointments/ui/booking/hooks/use-marked.svelte.ts',
					'client.setQueryDefaults(appointmentsQueryKeys.all, { meta: personalQueryMeta });\nclient.setQueryData(key, value);'
				),
				// Security web MINOR-1 (α): a singleton of a module that is no rune and no draft.
				planted(
					'src/modules/appointments/lib/booking/note/index.ts',
					"let lastNote = '';\nexport const lastNotes = new Map();\nexport function keep(note: string) {\n\tlet local = note;\n\tlastNote = local;\n}"
				),
				// (β) the history, the address, another window, the browser's cache.
				planted(
					'src/modules/appointments/ui/booking/hooks/use-history.svelte.ts',
					"history.pushState({ note }, '');\nreplaceState(page.url, { note });"
				),
				planted(
					'src/modules/appointments/ui/booking/page/name.svelte',
					'<script lang="ts">\n\tvoid goto(`/doctors/x/booking?note=${note}`);\n\tconst q = new URLSearchParams({ firstName });\n</script>'
				),
				planted(
					'src/modules/doctor-onboarding/ui/steps/page/basic.svelte',
					"<script lang=\"ts\">\n\twindow.name = firstName;\n\tnew BroadcastChannel('x').postMessage(dateOfBirth);\n\tvoid caches.open('x');\n</script>"
				),
				// (γ) the routes and the history's reader are in the scope now.
				planted('src/routes/doctors/[slug]/booking/+layout.server.ts', 'console.log(cookies);'),
				planted(
					'src/shared/lib/navigation/stored-page-state.ts',
					"sessionStorage.getItem('depth');"
				),
				// (δ) a read outside `api/`, without the mark.
				planted(
					'src/modules/doctor-onboarding/ui/steps/page/office.svelte',
					'<script lang="ts">\n\tvoid client.fetchQuery({ queryKey: [], queryFn: read });\n</script>'
				),
				// … and what the rules allow: the hints' own writer, a `let` inside a function, a `goto` with `replaceState: true`.
				planted(
					'src/modules/appointments/lib/booking/url/index.ts',
					"export function hints() {\n\tconst search = new URLSearchParams();\n\tsearch.set('office', id);\n\tlet i = 0;\n\treturn `?appointment=${id}`;\n}"
				),
				planted(
					'src/modules/appointments/ui/booking/hooks/use-navigation.svelte.ts',
					'void goto(path, { replaceState: true, noScroll: true, keepFocus: true, state: page.state });'
				)
			])
		).toEqual([
			'src/modules/doctor-onboarding/ui/steps/hooks/use-basic.svelte.ts: a storage',
			'src/modules/doctor-onboarding/ui/steps/hooks/use-basic.svelte.ts: a log',
			'src/modules/doctor-onboarding/ui/steps/hooks/use-basic.svelte.ts: a persisted cache',
			"src/modules/doctor-onboarding/ui/steps/hooks/use-basic.svelte.ts: rune state at the module's top level",
			'src/modules/doctor-onboarding/ui/steps/page/office.svelte: raw HTML',
			"src/modules/doctor-onboarding/api/progress/index.ts: a read without the sign-out's mark",
			"src/modules/doctor-onboarding/ui/steps/hooks/use-shared.svelte.ts: a draft at the module's top level",
			'src/modules/appointments/ui/booking/page/index.svelte: rune state in <script module>',
			'src/modules/appointments/ui/booking/page/index.svelte: a draft in <script module>',
			'src/modules/appointments/ui/booking/page/index.svelte: mutable state in <script module>',
			"src/modules/appointments/ui/booking/hooks/use-review.svelte.ts: a cache write without the sign-out's mark",
			"src/modules/appointments/lib/booking/note/index.ts: mutable state at the module's top level",
			'src/modules/appointments/ui/booking/hooks/use-history.svelte.ts: a history entry',
			"src/modules/appointments/ui/booking/page/name.svelte: an address's search written",
			'src/modules/doctor-onboarding/ui/steps/page/basic.svelte: another window',
			'src/modules/doctor-onboarding/ui/steps/page/basic.svelte: a browser cache',
			'src/routes/doctors/[slug]/booking/+layout.server.ts: a log',
			'src/shared/lib/navigation/stored-page-state.ts: a storage',
			"src/modules/doctor-onboarding/ui/steps/page/office.svelte: a read without the sign-out's mark"
		]);
	});
	it('🔴 U-65.6 (web) · D-W4-63 (negative, planted — one per new folder of wave 4.0): a relative’s name in an address, an hour in a storage, a note in a log, a review’s words as HTML, an unmarked read or cache write on the patient’s pages — each is reported', () => {
		const planted = (path: string, text: string): SourceFile => ({
			path,
			text: stripComments(text)
		});
		// Only what the SCOPE names is scanned, as the guard itself reads the tree (`scoped()`).
		const inScope = (files: SourceFile[]) => files.filter((file) => SCOPE.test(file.path));
		expect(
			findings(
				inScope([
					planted(
						'src/screens/appointments/[...path]/page/index.svelte',
						'<script lang="ts">\n\tvoid goto(`/appointments/${id}?was=${oldHour}`);\n</script>'
					),
					planted(
						'src/screens/appointments/[...path]/hooks/use-screen.svelte.ts',
						"sessionStorage.setItem('note', appointment.patientNote);"
					),
					planted(
						'src/screens/ratings/[invitationId]/page/index.svelte',
						'<p>{@html draft.body}</p>'
					),
					planted(
						'src/screens/ratings/[invitationId]/hooks/use-screen.svelte.ts',
						'client.setQueryData(key, review);'
					),
					planted(
						'src/screens/profile/[...path]/page/index.svelte',
						'<script lang="ts">\n\tvoid goto(`/profile/relatives?done=del&name=${relative.firstName}`);\n</script>'
					),
					planted(
						'src/screens/profile/[...path]/hooks/use-screen.svelte.ts',
						'const read = createQuery(() => ({ queryKey: [], queryFn: readUpcoming }));'
					),
					planted(
						'src/routes/appointments/[...path]/+page.ts',
						'console.log(params.path, url.searchParams);'
					),
					planted(
						'src/routes/ratings/[invitationId]/+page.ts',
						"url.searchParams.set('name', patientName);"
					),
					planted('src/routes/profile/[...path]/+page.ts', "let lastRelative = '';"),
					planted(
						'src/modules/doctor/ui/public-profiles/hooks/use-public-profiles.svelte.ts',
						"localStorage.setItem('doctors', ids.join());\nconst read = { queryKey: [], queryFn: readDoctor };"
					),
					planted(
						'src/modules/profile/lib/paths/index.ts',
						'export const relativeDonePath = (name: string) => `/profile/relatives?done=del&name=${name}`;'
					),
					// … and what the rules allow there: an id in a path, a fixed word in the search, `replaceState: true`.
					planted(
						'src/screens/profile/[...path]/hooks/use-screen.svelte.ts',
						'const editHref = (id: string) => href(`/profile/relatives/${id}`);\nvoid goto(list, { replaceState: true });'
					),
					planted(
						'src/modules/appointments/lib/paths/index.ts',
						"export const APPOINTMENTS_HISTORY_SEARCH = '?tab=history';"
					),
					// … and a page outside the scope is not this guard's.
					planted('src/screens/help/page/index.svelte', '<p>{@html answer}</p>')
				])
			)
		).toEqual([
			"src/screens/appointments/[...path]/page/index.svelte: an address's search written",
			'src/screens/appointments/[...path]/hooks/use-screen.svelte.ts: a storage',
			'src/screens/appointments/[...path]/hooks/use-screen.svelte.ts: a persisted cache',
			'src/screens/ratings/[invitationId]/page/index.svelte: raw HTML',
			"src/screens/ratings/[invitationId]/hooks/use-screen.svelte.ts: a cache write without the sign-out's mark",
			"src/screens/profile/[...path]/page/index.svelte: an address's search written",
			"src/screens/profile/[...path]/hooks/use-screen.svelte.ts: a read without the sign-out's mark",
			'src/routes/appointments/[...path]/+page.ts: a log',
			"src/routes/ratings/[invitationId]/+page.ts: an address's search written",
			"src/routes/profile/[...path]/+page.ts: mutable state at the module's top level",
			'src/modules/doctor/ui/public-profiles/hooks/use-public-profiles.svelte.ts: a storage',
			'src/modules/doctor/ui/public-profiles/hooks/use-public-profiles.svelte.ts: a persisted cache',
			"src/modules/doctor/ui/public-profiles/hooks/use-public-profiles.svelte.ts: a read without the sign-out's mark",
			"src/modules/profile/lib/paths/index.ts: an address's search written"
		]);
	});

	it('🔴 U-65.6 · D-W61-2G (negative, planted — one per new folder of card w61-w2): the till’s tax number in an address, a business name in a storage, the provider’s answer in a log, the issuer as HTML, an unmarked read or cache write of the till — each is reported', () => {
		const planted = (path: string, text: string): SourceFile => ({
			path,
			text: stripComments(text)
		});
		const inScope = (files: SourceFile[]) => files.filter((file) => SCOPE.test(file.path));
		expect(
			findings(
				inScope([
					planted(
						'src/modules/till/ui/business/page/index.svelte',
						'<script lang="ts">\n\tvoid goto(`/doctor/till-settings?afm=${taxNumber}`);\n</script>\n<p>{@html issuer.businessName}</p>'
					),
					planted(
						'src/modules/till/ui/business/hooks/use-business.svelte.ts',
						"localStorage.setItem('business', values.businessName);\nclient.setQueryData(key, answer);"
					),
					planted(
						'src/modules/till/api/issuer/queries.ts',
						'export const read = () => ({ queryKey: [], queryFn: getTillIssuer });\nconsole.error(answer);'
					),
					planted(
						'src/screens/doctor/till-settings/[...path]/hooks/use-screen.svelte.ts',
						"history.replaceState({ phone }, '');"
					),
					planted(
						'src/routes/doctor/(dashboard)/till-settings/[...path]/+page.ts',
						"url.searchParams.set('afm', taxNumber);"
					),
					// … and what the rules allow there: a marked read, a marked cache write, a section in a path.
					planted(
						'src/modules/till/api/services-vat/queries.ts',
						'export const read = () => ({ queryKey: [], queryFn: getVat, meta: personalQueryMeta });'
					),
					planted(
						'src/modules/till/ui/settings/page/index.svelte',
						'<script lang="ts">\n\tclient.setQueryDefaults(key, { meta: personalQueryMeta });\n\tclient.setQueryData(key, answer);\n\tconst to = href(`/doctor/till-settings/${section}`);\n</script>'
					)
				])
			)
		).toEqual([
			'src/modules/till/ui/business/page/index.svelte: raw HTML',
			"src/modules/till/ui/business/page/index.svelte: an address's search written",
			'src/modules/till/ui/business/hooks/use-business.svelte.ts: a storage',
			'src/modules/till/ui/business/hooks/use-business.svelte.ts: a persisted cache',
			"src/modules/till/ui/business/hooks/use-business.svelte.ts: a cache write without the sign-out's mark",
			'src/modules/till/api/issuer/queries.ts: a log',
			"src/modules/till/api/issuer/queries.ts: a read without the sign-out's mark",
			'src/screens/doctor/till-settings/[...path]/hooks/use-screen.svelte.ts: a history entry',
			"src/routes/doctor/(dashboard)/till-settings/[...path]/+page.ts: an address's search written"
		]);
	});

	it('🔴 U-168 · D-W61-4F (negative, planted — card w61-w4, screen 101): a typed password in a log, a storage, an address or the history, a masked name as HTML, an unmarked read of the provider — each is reported; a marked read and a page that leaves the history are not', () => {
		const planted = (path: string, text: string): SourceFile => ({
			path,
			text: stripComments(text)
		});
		const inScope = (files: SourceFile[]) => files.filter((file) => SCOPE.test(file.path));
		expect(
			findings(
				inScope([
					planted(
						'src/modules/till/ui/provider/components/connection.svelte',
						'<script lang="ts">\n\tvoid goto(`/doctor/till-settings/provider?pw=${values.password}`);\n</script>\n<p>{@html saved.account}</p>'
					),
					planted(
						'src/modules/till/ui/provider/hooks/use-connection.svelte.ts',
						"console.log(values.password);\nlocalStorage.setItem('pw', values.password);"
					),
					planted(
						'src/modules/till/api/provider/queries.ts',
						'export const read = () => ({ queryKey: [], queryFn: getTillProvider });'
					),
					planted(
						'src/modules/till/ui/provider/hooks/use-registry.svelte.ts',
						"history.pushState({ password: values.password }, '');"
					),
					// … and what the rules allow there: a marked read, a page that leaves the history by its option.
					planted(
						'src/modules/till/api/registry/queries.ts',
						'export const read = () => ({ queryKey: [], queryFn: getTillRegistry, meta: personalQueryMeta });'
					),
					planted(
						'src/modules/till/ui/provider/hooks/use-provider.svelte.ts',
						'void goto(options.links().provider, { replaceState: true });'
					)
				])
			)
		).toEqual([
			'src/modules/till/ui/provider/components/connection.svelte: raw HTML',
			"src/modules/till/ui/provider/components/connection.svelte: an address's search written",
			'src/modules/till/ui/provider/hooks/use-connection.svelte.ts: a storage',
			'src/modules/till/ui/provider/hooks/use-connection.svelte.ts: a log',
			'src/modules/till/ui/provider/hooks/use-connection.svelte.ts: a persisted cache',
			"src/modules/till/api/provider/queries.ts: a read without the sign-out's mark",
			'src/modules/till/ui/provider/hooks/use-registry.svelte.ts: a history entry'
		]);
	});

	/**
	 * Review w3-w6 R1 NIT-3: each branch of each rule alone, in a file of its own — one broken alternative of a pattern
	 * turns its row red, where the planted files above (2–3 patterns in one file, compared by file and reason) would not.
	 */
	const TS = 'src/modules/appointments/lib/booking/note/index.ts';
	const RUNES = 'src/modules/doctor-onboarding/ui/steps/hooks/use-basic.svelte.ts';
	const PAGE = 'src/modules/appointments/ui/booking/page/name.svelte';
	const OWN = 'src/modules/doctor-onboarding/api/progress/index.ts';
	const BRANCHES: [path: string, text: string, reason: string][] = [
		[TS, "localStorage.getItem('k');", 'a storage'],
		[TS, "sessionStorage.getItem('k');", 'a storage'],
		[TS, "indexedDB.open('k');", 'a storage'],
		[TS, 'document.cookie;', 'a cookie'],
		[TS, 'console.info(value);', 'a log'],
		[TS, "navigator.sendBeacon('/x', value);", 'analytics'],
		[TS, "gtag('event', value);", 'analytics'],
		[TS, 'dataLayer.length;', 'analytics'],
		[TS, 'Analytics.track(value);', 'analytics'],
		[TS, 'persistQueryClient(options);', 'a persisted cache'],
		[TS, "store.setItem('k', value);", 'a persisted cache'],
		[PAGE, '<p>{@html value}</p>', 'raw HTML'],
		[TS, 'node.innerHTML;', 'raw HTML'],
		[TS, "node.insertAdjacentHTML('beforeend', value);", 'raw HTML'],
		[TS, "history.pushState({ value }, '');", 'a history entry'],
		[TS, 'replaceState(page.url, { value });', 'a history entry'],
		[TS, "parent.postMessage(value, '*');", 'another window'],
		[TS, "new BroadcastChannel('x');", 'another window'],
		[TS, 'window.name = value;', 'another window'],
		[TS, "void caches.open('x');", 'a browser cache'],
		[TS, "void window.caches.open('x');", 'a browser cache'],
		[TS, 'void CacheStorage;', 'a browser cache'],
		[TS, 'void new URLSearchParams({ value });', "an address's search written"],
		[TS, "url.searchParams.set('k', value);", "an address's search written"],
		[TS, "url.searchParams.append('k', value);", "an address's search written"],
		[TS, 'void goto(`/x?note=${value}`);', "an address's search written"],
		[TS, 'void goto(`/x?a=1&note=${value}`);', "an address's search written"],
		[TS, "let last = '';", "mutable state at the module's top level"],
		[TS, "var last = '';", "mutable state at the module's top level"],
		[TS, 'export const kept = new Map();', "mutable state at the module's top level"],
		[TS, 'const kept: Map<string, string> = new Map();', "mutable state at the module's top level"],
		[TS, 'const kept = new Set();', "mutable state at the module's top level"],
		[TS, 'const kept = new WeakMap();', "mutable state at the module's top level"],
		[TS, 'const kept = new WeakSet();', "mutable state at the module's top level"],
		[TS, 'const kept = new Array();', "mutable state at the module's top level"],
		[TS, 'const kept = new Object();', "mutable state at the module's top level"],
		[RUNES, 'export const kept = $state({});', "rune state at the module's top level"],
		[
			RUNES,
			'const kept: { a: number } = $state({ a: 0 });',
			"rune state at the module's top level"
		],
		[TS, 'export const draft = new OnboardingDraft();', "a draft at the module's top level"],
		[TS, 'const draft = new BookingDraft();', "a draft at the module's top level"],
		[
			PAGE,
			'<script lang="ts" module>\n\tconst kept = $state({});\n</script>',
			'rune state in <script module>'
		],
		[
			PAGE,
			'<script lang="ts" module>\n\tconst draft = new BookingDraft();\n</script>',
			'a draft in <script module>'
		],
		[
			PAGE,
			'<script lang="ts" module>\n\tconst kept = new Map();\n</script>',
			'mutable state in <script module>'
		],
		[
			PAGE,
			'<script context="module">\n\tconst kept = new Set();\n</script>',
			'mutable state in <script module>'
		],
		[TS, 'client.setQueryData(key, value);', "a cache write without the sign-out's mark"],
		[
			OWN,
			'export const read = () => ({ queryKey: [], queryFn: get });',
			"a read without the sign-out's mark"
		]
	];

	it.each(BRANCHES)('(negative, NIT-3) %s · `%s` alone ⇒ %s', (path, text, reason) => {
		expect(findings([{ path, text: stripComments(text) }])).toEqual([`${path}: ${reason}`]);
	});

	it('🔴 D-W51-72 (round 2): only the cancel link’s slice reads without the mark — the same read anywhere else of the module is reported, and a storage or a log there still is', () => {
		const read = 'export const read = () => ({ queryKey: [], queryFn: get });';
		const link = 'src/modules/appointments/ui/cancel-link/hooks/use-cancel-link.svelte.ts';
		expect(findings([{ path: link, text: read }])).toEqual([]);
		expect(
			findings([{ path: 'src/modules/appointments/ui/cancel/hooks/x.svelte.ts', text: read }])
		).toEqual([
			"src/modules/appointments/ui/cancel/hooks/x.svelte.ts: a read without the sign-out's mark"
		]);
		expect(findings([{ path: link, text: 'console.log(token);' }])).toEqual([`${link}: a log`]);
		expect(
			findings([{ path: link, text: "sessionStorage.setItem('k', token);" }]).length
		).toBeGreaterThan(0);
	});

	it('🔴 D-W51-72 (round 2): the cancel link’s read wears NO sign-out mark and lives outside the person’s `appointments` root', () => {
		const files = readSourceFiles().filter((file) => SESSIONLESS_READS.test(file.path));
		expect(files.length).toBeGreaterThan(0);
		for (const file of files) {
			expect(stripComments(file.text), file.path).not.toMatch(
				/\bpersonalQueryMeta\b|\bsetQueryDefaults\b|\bappointmentsQueryKeys\b/u
			);
		}
		const keys = readFileSync(
			join(projectRoot, 'src/modules/appointments/api/keys/index.ts'),
			'utf8'
		);
		expect(keys).toMatch(
			/appointmentCancelLinkQueryKey = \(token: string\) =>\s*\['appointment-cancel-link', token\]/u
		);
	});
});
