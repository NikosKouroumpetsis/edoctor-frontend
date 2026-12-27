# Architecture Pattern

## Purpose

The frontend is organized by information hiding, volatility, and clear ownership.

SvelteKit owns routing. Screens own page-level orchestration. Modules own feature behavior and
feature-specific UI. Shared owns app-wide contracts and reusable design-system pieces.

Atomic Design is used as a UI composition vocabulary, not as the whole application architecture.
The application architecture is route -> screen -> module -> shared. Atomic Design helps decide how
UI components are shaped, named, split, and promoted.

## Non-Negotiable Direction

Runtime dependencies must flow in one direction:

```txt
src/routes
  -> src/screens
  -> src/modules
  -> src/shared
```

Generated code is a side input, not an ownership layer:

```txt
src/generated/paraglide
  -> imported through $paraglide only

src/generated/api
  -> imported through $generated/api only inside src/shared/lib/api-client,
     then re-exported to modules via $shared
```

Generated API types are an allowed side-input: modules must not import
`$generated/api` directly (their allowed-import list covers generated i18n only),
so the generated wire types are re-exported through the shared client layer
(`src/shared/lib/api-client`) and consumed via `$shared`.

Allowed dependency rules:

- `src/routes` may import mirrored screens and app-wide route shell/provider code. A route layout may compose a
  feature slice into the shell's snippets (`+layout.svelte`: `<SiteFrame {popularSearches}>`, MINOR-1 of U-29: a
  module never imports another, so the route meets them), and a route's load files may call a module's `api/` or
  `lib/` for their load contract (`api/results` `loadResultsFirstPage`, `shell/lib/legal` `isLegalSlug`; U-32.1: the
  facts of `api/`, the page's view by `lib/` — `section-link` `buildStreamedHomeRows`, `article-card`
  `buildStreamedHomeArticles`, `results-scope` `readResultsScope`; U-32.9: a streamed promise never rejects).
- `src/screens` may import modules, shared code, SvelteKit route state, and generated i18n.
- `src/modules` may import shared code and generated i18n.
- `src/shared` must not import routes, screens, or modules.
- `src/generated` must not contain hand-written app code.

Forbidden dependency rules:

- Do not import application code from `$lib`.
- Do not import private files from another module slice.
- Do not import route files from screens, modules, or shared.
- Do not make shared depend on domain modules.
- Do not keep mutable user/request state in module-level variables.

## Golden Runtime Flow

The normal page flow is:

```txt
src/routes/**/+page.svelte
  -> src/screens/<mirrored-route>/index.ts
  -> src/screens/<mirrored-route>/page/index.svelte
  -> src/modules/<feature>/ui/<slice>/index.ts
  -> src/modules/<feature>/ui/<slice>/page/index.svelte
  -> src/modules/<feature>/ui/<slice>/components/*.svelte
  -> src/shared/**
```

Root shell/provider flow is:

```txt
src/routes/+layout.svelte
  -> src/shared/providers/*
  -> src/shared/ui/organisms/app-shell
  -> route children
```

## Routes

`src/routes` is SvelteKit-owned routing glue. It is not the place for durable feature UI.

Route files may contain:

- SvelteKit file-route declarations.
- Route-specific `load` contracts.
- SvelteKit redirects and HTTP handlers.
- Minimal route adapters that pass route data/params into a mirrored screen.
- Route-group layouts and provider/shell composition for a subtree.
- Route metadata only when it truly belongs to the route boundary.

Route files must not contain:

- Feature business rules.
- Long-lived page markup.
- Domain components.
- Search/filter/form business state.
- API response copies in local rune state.
- App-wide mutable singletons.

### Page Routes

Every non-layout `+page.svelte` should render one mirrored screen.

Good:

```svelte
<script lang="ts">
	import DoctorsScreen from '$screens/doctors';
</script>

<DoctorsScreen />
```

Acceptable additions:

- Passing route `data` or route params to the screen.
- Very small route-only adapters.
- SvelteKit exports that cannot live elsewhere.

If a route page grows beyond a small adapter, move the work into the mirrored screen or module.

### Layout Routes

`+layout.svelte` composes shell and providers for a route subtree.

Good layout responsibilities:

- Root providers such as query, theme, auth boundary, or feature flag provider.
- App shell selection.
- Subtree-specific navigation shell.
- Rendering `children`.

Avoid putting feature page content in layouts. Layouts should compose the frame, not own feature
behavior.

### Load Files

Use SvelteKit load files for request-time data and route contracts:

- `+page.ts` and `+layout.ts`: universal load.
- `+page.server.ts` and `+layout.server.ts`: server-only load and private env access.
- `+server.ts`: HTTP handlers only.

Load functions should return data. They should not mutate shared stores as a side effect.

## Screens

Every non-layout page route mirrors into `src/screens`.

```txt
src/screens/<route>/
  index.ts
  page/index.svelte
  hooks/index.ts
  hooks/use-screen.svelte.ts
  types.ts
```

Screen responsibilities:

- Translate SvelteKit route data and params into page props.
- Compose one or more module UI slices.
- Own page-level lifecycle and page-specific orchestration.
- Own page metadata helpers when metadata is route/screen-specific.
- Coordinate URL state when it affects navigation, filters, or shareable views.
- Keep feature business rules inside modules.

Screen files should stay thin. A screen is allowed to orchestrate; it should not become the real
feature implementation.

### Screen Public API

`src/screens/<route>/index.ts` is the screen public API.

Good:

```ts
export { default } from './page/index.svelte';
```

Do not add broad parent barrels under `src/screens`.

### Screen Hooks

`hooks/use-screen.svelte.ts` is the default home for screen-local Svelte runes.

Use it for:

- Screen-local interaction state.
- URL-derived view state.
- Page-level derived values.
- Client-only lifecycle helpers that are not feature business logic.

If a helper does not need Svelte reactivity, use a plain `.ts` file in a local `lib/` folder.

Do not put remote API responses into screen rune state. Remote/server state belongs to SvelteKit
load functions or TanStack Svelte Query.

## Modules

Feature code lives under `src/modules/<feature>`.

Names follow the parent-context rule (a folder never repeats its parent) with ONE listed exception, the application's
parity (S-01.6, U-29.3): the slices `search-doctors/ui/search-*` (`search-criteria`, `search-results`,
`search-filters`, `search-doctor-card`) and the libs `search-doctors/lib/search-*` and `articles/lib/article-card`
keep the application's names, file for file. The units INSIDE a slice drop the slice's word, with the same names in
both repositories: the results' `list`, `map`, `pin-card`, `map-switch`, `header`, `map-pane`, hook `use-stage`; the
search's `option-list`, `panel`, `bar`, `typing-page`, hooks `use-state`, `use-lists`, `use-bar`, lib `fields`; the
filters' hook `use-state`, lib `options`.

A feature module is a product/domain capability, not a route. Examples:

- `marketing`
- `doctor-search`
- `clinic-directory`
- `booking`
- `auth`
- `patient-profile`

Prefer cohesive modules that can evolve independently. A module can have multiple UI slices if the
feature has multiple surfaces.

### Module Segments (U-29.1)

`src/modules/<feature>/`: feature logic and feature UI slices, in the fixed segments `api/ lib/ config/ ui/` plus a
type-only `types.ts` (the application's segments, owner decision U-29.1, 29/10):

- `api/`: backend facts only — endpoints, DTO→domain adapters, query keys and TanStack query options; no localized
  copy and no display formatting.
- `lib/`: pure feature logic and view-model/label builders; no Svelte runes, no transport; `api/` never imports
  `lib/`.
- `config/`: static feature data (option lists, static maps); nothing computed at runtime.
- `ui/<slice>/`: the feature's UI slices (below).

State that needs runes is a slice's `hooks/` (one slice) or `src/shared/state` (two or more, e.g.
`$shared/state/device-location`, the visit's position of «Κοντά μου»); never a `lib/`.
`tests/architecture/module-segments.test.ts` («U-29.1: …», «U-32.1: …») guards the segments, the rune-free `lib/`
and `config/`, the type-only `types.ts` and «`api/` never imports `lib/`», with no exception (U-32.1, the owner, 29/10):
the api answers FACTS, the application's model, and `lib/` writes them —

- the cards: `api/marketplace/card-adapter` `mapCardToFacts` (`SearchDoctorsCardFacts` in `api/marketplace/types`,
  with `readAt`, the server's «now» the card was read at: its day words are told against it, D-118; `badgeId`
  `patient-favorite` only for `items[].isPatientsChoice: true`, U-45.2);
  `lib/doctor-card` `buildDoctorCard` (the home's card, «Επιλογή ασθενών» by `formatBadgeLabel`) and
  `buildSearchResultCard` (the results card);
- a home row: `fetchHomeSection` / `loadHomeSections` answer its cards and `link` (`SearchDoctorsSection`,
  `SearchDoctorsSectionLink`); `lib/section-link` `buildSectionCriteria` (the «→» criteria), `buildHomeSection`,
  `buildStreamedHomeRows`;
- the results' address: `lib/results-scope` `readResultsScope` (the route's first page) and `readResultsPress` (a
  press's read ahead); `api/results` takes the scope;
- the home's articles: `articles/api` `loadHomeArticles` answers the feed's articles; `lib/article-card`
  `buildHomeArticlesResult` (`buildStreamedHomeArticles` for the route's stream, U-32.9: never rejecting).

Where the server streams a view (the «Όλοι» rows, the articles) the route's load builds it with the lib, as the
words were built on the server before; a read of the browser builds it in its query (`queryFn` of the home's rows) or
its observer (`select` of the results' read, whose cache holds facts: the press's prefetch and the server's page
share its key).

## Module UI Slices

UI slices use this contract:

```txt
src/modules/<feature>/ui/<slice>/
  index.ts
  page/index.svelte
  hooks/
  components/
  lib/
  types.ts
```

Slice responsibilities:

- `index.ts` exposes the slice public API.
- `page/index.svelte` is the slice composition root.
- `components/` contains private view components for the slice.
- `hooks/` contains slice-local runes and interaction state.
- `lib/` contains pure helpers and view-model builders for the slice.
- `types.ts` contains public prop types and slice-local view model types.

The current preferred import path for screens is the slice public API:

```ts
import HomeLanding from '$modules/marketing/ui/home-landing';
```

A slice may export a private component as part of its public API when another slice or a screen composes it
(`search-criteria`'s `CriteriaPanel` and `CriteriaSearchBar`, `search-doctor-card`'s `FeeSignIn`,
`site-frame`'s `LegalLine`, NIT-4 of U-29): once exported it is public, and its consumers import it from the slice's
`index.ts`. Such a component may read the page itself, as a slice page does (`LegalLine` reads `page.url`).

Do not import private slice components from outside the slice:

```ts
// Avoid
import HeroSearch from '$modules/marketing/ui/home-landing/components/hero-search.svelte';
```

### Slice Page Root

`page/index.svelte` should read like the feature surface skeleton.

Good:

```svelte
<script lang="ts">
	import HeroSection from '../components/hero-section.svelte';
	import StatsStrip from '../components/stats-strip.svelte';
	import CareModes from '../components/care-modes.svelte';
</script>

<main>
	<HeroSection />
	<StatsStrip />
	<CareModes />
</main>
```

The slice page may own:

- Page-local SvelteKit state such as `page.url`.
- Locale/message option resolution for the slice.
- Localized URL helpers.
- The order of sections.
- Data wiring from hooks/view models into private components.

The slice page should not contain:

- Every section's full markup.
- Repeated cards/items that can become private components.
- Large data transformation blocks.
- Remote cache logic that belongs in a query hook or load function.

### Private Components

Use `components/` for private UI pieces that belong only to this slice.

Good private component names:

- `hero-section.svelte`
- `hero-search.svelte`
- `trust-strip.svelte`
- `care-flow-panel.svelte`
- `stats-strip.svelte`
- `care-modes.svelte`
- `doctor-card.svelte`
- `availability-filter.svelte`

Split a private component when one of these is true:

- The parent page is no longer readable as composition.
- A visual block has a clear product meaning.
- A block has its own accessibility or interaction surface.
- Repeated markup appears more than once.
- The component needs focused props or a small view model.

Do not split only to satisfy folder ceremony. A clear 40-line component is better than five vague
10-line components.

### Module Hooks

Use `hooks/` for local interactive behavior that needs Svelte reactivity.

Good:

- Search form state before submission.
- Filter panel open/closed state.
- Optimistic UI state that is not server-owned.
- Wizard step state.
- Derived display state from query/load data.

Avoid:

- Copying API entities into rune state.
- Auth/session secrets.
- Request-specific module-level mutable variables.
- Cross-feature global state.

### Module Lib

Use `lib/` for pure functions and non-reactive helpers.

Good:

- View model builders.
- Sorting/grouping helpers.
- URL query serialization.
- Formatting that is feature-specific.

Keep helpers local until another real consumer needs them.

### Module Types

Use `types.ts` for the slice's public prop contracts and local view models.

Good:

```ts
export type LocalizedHref = (path: string) => string;

export interface HomeLandingMessageOptions {
	locale: SupportedLocale;
}
```

Avoid exporting broad domain models from UI slice `types.ts`. Domain-wide contracts should live in
the feature's domain/model area once that area exists.

## Atomic Design

Atomic Design is a way to reason about UI composition:

- Atoms: smallest reusable UI pieces.
- Molecules: small combinations of atoms with one focused job.
- Organisms: larger reusable sections.
- Templates: reusable layout structures.
- Pages: concrete route/screen instances with real content and data.

In this repo, Atomic Design is applied differently in shared UI and feature modules.

### Shared UI Atomic Hierarchy

Shared UI uses this hierarchy:

Current buckets in the tree:

```txt
src/shared/ui/
  primitives/
  molecules/
  organisms/
  templates/
  icons/
```

Definitions:

- `primitives/`: in-house shadcn-styled (`new-york`) controls built on the
  headless layer in `src/shared/lib/headless` (no external UI library).
  Domain-free, low-level, accessible controls. This is the atomic base of the system.
- `molecules/`: composed controls with a focused app-wide job, such as language switcher or theme
  toggle.
- `organisms/`: larger reusable app-wide sections, such as the app shell. The frame organisms
  (`app-shell`, `app-header`, `bottom-nav`, `site-footer`, `site-navbar`, `cookie-consent`) are
  generic: words, hrefs, tabs and columns come from the caller. The eDoctor frame that fills them
  (logo, tabs, footer columns, language and theme controls) is the `src/modules/shell` module
  (`ui/site-frame`, `ui/placeholder-page`, `ui/consent-prompt`; `api/consent`, `config/{social,consent-fallback-registry,legal}`,
  `lib/{consent,legal}`), rendered by `src/routes/+layout.svelte` (U-03.8).
- `templates/`: reusable layout structures. Keep them generic and prop-driven.
- `icons/` (since wave 0, U-03.3): the application's glyphs — `ionicon/` (Ionicons as local SVG
  paths, the application's names, MIT note in `LICENSE.md`) and the brand marks (`brand-apple`,
  `brand-google`, the laurel halves).

Optional, create-on-demand buckets (not currently present — add only when an existing bucket is
insufficient, do not pre-create empty layers):

- `atoms/`: project-specific domain-free pieces smaller than a molecule, when `primitives` are not
  enough.

`src/shared/ui/primitives` is where shadcn-svelte generated components belong.

### Module-Local Atomic Thinking

Do not force `atoms/molecules/organisms` folders inside every module slice by default.

For normal module slices, use a flat private `components/` folder and name components by product
meaning:

```txt
src/modules/marketing/ui/home-landing/components/
  hero-section.svelte
  hero-search.svelte
  trust-strip.svelte
  care-flow-panel.svelte
  stats-strip.svelte
  care-modes.svelte
```

Think atomically while naming and splitting:

- A form field row can be treated like a molecule.
- A search form can be treated like a molecule or organism depending on complexity.
- A hero section is usually an organism.
- A full landing page is the slice page/root, not an organism.

If a slice becomes large enough that a flat `components/` folder is hard to scan, it may introduce
subfolders:

```txt
components/
  atoms/
  molecules/
  organisms/
```

Only do this after the slice actually needs it. Do not add empty atomic folders as scaffolding.

### Promotion Rule

Start feature UI local.

Promote a component to `src/shared/ui` only when one of these is true:

- At least two real consumers need the same behavior.
- The component is domain-free and belongs to the design system.
- The component expresses an app-wide shell, provider, preference, or navigation contract.

Do not promote:

- Product copy blocks.
- Feature-specific forms.
- Temporary placeholders.
- Components that merely look similar but carry different behavior.

Promotion must preserve direction:

```txt
module-local component
  -> shared/ui only after it becomes domain-free or truly shared
```

Once promoted, the shared component must not import from the original module.

### Built pieces stay (U-30.2)

φτιαγμένα κομμάτια κρατιούνται ως βιβλιοθήκη (U-30.2): the one exception to the contract's «do not leave … unused
helpers» (`project-architecture.md` «Documentation And Cleanup»). A component that was built and has no consumer yet
(shared or module: e.g. `discovery-home`'s `skeletons.svelte`, `modules/doctors/ui/*`), what feeds it (builders,
hooks, types) and the i18n keys without a reader stay, as the kit is a library; a shared component keeps its story and
its test. Dead code INSIDE a file in use, a stale doc and a duplicated constant are still removed.

## Shared

`src/shared` owns reusable contracts that are stable enough to be reused across screens and modules.

```txt
src/shared/
  config/       app env, variants, public config parsing
  design/       design assets, tokens, design-system helpers
  lib/          pure framework-agnostic helpers, and the runes-based building blocks in `.svelte.ts`
                (`form`, `headless`, `debounce`)
  preferences/ theme, language, and preference resolution
  providers/   root and subtree providers
  query/        TanStack Svelte Query setup
  state/        app-wide local state: a tab's module state written only in the browser (`device-location`),
                or a context scoped to the page tree (`search-dock`), never a server singleton
  storage/      browser/server-safe storage adapters
  ui/           reusable UI hierarchy
```

Add a new top-level shared folder (for example `hooks/` for app-wide Svelte hooks/runes) only when a
real cross-cutting need exists; do not pre-create empty folders.

Shared code should be:

- Domain-free unless the domain is truly app-wide.
- Explicitly exported.
- Easy to test.
- SSR-safe.
- Difficult to misuse.

Shared code should not:

- Know about feature modules.
- Own request/user-specific mutable state.
- Import screens or routes.
- Become a dumping ground for speculative helpers.

## Public APIs and Barrels

Use explicit public APIs.

Good slice public API:

```ts
export { default } from './page/index.svelte';
```

Good shared primitive public API:

```ts
export {
	Root,
	Root as Button,
	buttonVariants,
	type ButtonProps,
	type ButtonSize,
	type ButtonVariant
};
```

Good shared runtime public API:

```ts
export { appEnv, appEnvs, appVariant, appVariants, preferencesStorageKey } from './env';
export type { AppEnv, AppVariant } from './env';
```

Avoid:

```ts
export * from './env';
```

Reasons to avoid wildcard exports:

- They hide the real public API.
- They make accidental exports easy.
- They make ownership harder to review.
- They weaken tree and dependency audits.

Allowed exception:

- Generated code may export however its generator requires.

## Imports

Use architecture aliases:

- `$screens/*`
- `$modules/*`
- `$shared/*`
- `$generated/*`
- `$paraglide/*`

Use `$paraglide` for generated Paraglide runtime/messages.

Use `$generated` only for generated code. Do not place hand-written app code there.

Do not import application code from `$lib`.

Prefer leaf imports:

```ts
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { Button } from '$shared/ui/primitives/button';
```

Avoid broad parent imports when a leaf exists:

```ts
// Avoid
import { getPageLocale } from '$shared/preferences';
```

Inside a slice, relative imports are preferred for private files:

```ts
import HeroSearch from '../components/hero-search.svelte';
import type { LocalizedHref } from '../types';
```

## State Management Boundary

State ownership:

- SvelteKit load functions own request-time data and route contracts.
- TanStack Svelte Query owns remote, async, and server cache state after hydration.
- Svelte 5 runes in `.svelte.ts` files own local UI/app state and preferences.
- URL state belongs in the URL when it affects navigation, filters, or shareable views.

Do not copy API responses into rune state.

Use runes for:

- Theme and language preferences.
- Dismissible UI state.
- Screen-local interaction state.
- Slice-local filter panel state.
- Wizard/onboarding state that is not server-owned.

Avoid runes for:

- API result lists.
- Server entities duplicated from Query.
- Auth/session secrets.
- Request-specific state in module-level variables.

SSR safety rule:

- If state can vary by user/request and code can run on the server, do not store it as a module-level
  singleton.
- If state must cross a tree during SSR, create it in a provider/context and scope it to that tree.

Browser-only state must guard browser APIs with `$app/env` `browser` or run inside
client-only lifecycle.

## i18n and URL Routing

Paraglide owns messages and localized routing.

Rules:

- Greek is canonical at `/`.
- English lives under `/en`.
- `/el` and `/el/**` redirect to the Greek canonical URL without the locale prefix, always on the site's own origin:
  `hooks.server.ts` builds the target with `$shared/preferences/i18n` `canonicalGreekPath` (one leading `/`, the
  search kept), so `/el//evil.example` is `/evil.example`, never `//evil.example` (D-W3-38, `src/hooks.server.test.ts`).
- Every request to the API says the page's language (D-W3-39, `shared.md` `requestLanguageHeaders`).
- Import generated messages from `$paraglide/messages.js`.
- Import generated runtime helpers from `$paraglide/runtime`.
- Do not hand-edit generated Paraglide output.

Recommended slice pattern:

```svelte
<script lang="ts">
	import type { Pathname } from '$app/types';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { getPageLocale } from '$shared/preferences/i18n/page-locale';
	import { localizeHref } from '$paraglide/runtime';

	const currentLocale = $derived(getPageLocale(page.url));
	const messageOptions = $derived({ locale: currentLocale });

	const localizedHref = (path: string) =>
		resolve(localizeHref(path, { locale: currentLocale }) as Pathname);
</script>
```

Private module components should receive `messageOptions` and `localizedHref` as props when they
need them. This keeps URL/locale orchestration near the slice root and makes private components
easier to test and reason about.

## Styling and Design-System Rules

Use Tailwind CSS v4 semantic tokens from `src/routes/layout.css`.

Prefer:

- `bg-background`
- `text-foreground`
- `bg-card`
- `border-border`
- `text-muted-foreground`
- `bg-primary`
- `text-primary-foreground`
- `ring-ring`

Avoid raw palette utilities in feature code unless the value is a deliberate one-off.

Use shadcn-svelte primitives from:

```txt
src/shared/ui/primitives
```

Use the application's glyphs from the icons bucket (U-03.3):

```svelte
<Ionicon name="search" class="icon-md" />
```

Older screens still use Icones virtual imports (`~icons/lucide/*`) until their units are rebuilt.
Do not add direct icon component packages such as `@lucide/svelte`.

Feature-specific composition belongs in modules. Shared UI belongs in shared only after the
promotion rule is satisfied.

## Testing and Verification

Current hard gates:

```txt
bun run check
bun run lint
```

Run `bun run build` when routing, SvelteKit config, env behavior, providers, or public UI flows
change.

Architecture tests (`tests/architecture`) enforce:

- Every non-layout page route has its mirrored screen folder with `index.ts`, `page/index.svelte`, `hooks/index.ts`,
  `hooks/use-screen.svelte.ts` and `types.ts`, and renders it through `$screens/<path>`
  (`route-mirror.test.ts`, «U-29.3: …»).
- The import boundaries (`import-boundaries.test.ts`, «U-29.3: …»): shared imports no module, screen or route; no
  module → module, no module → screen or route, no screen → screen or route; a slice's and a screen's private files
  only from inside them; a relative import never leaves its unit (the slice, the segment folder, the screen); no
  `$lib`, no `export *`, `$generated/api` only in `src/shared/lib/api-client`; the shared UI's atomic layers never
  import upward (primitives < molecules < organisms < templates, stories and harnesses aside).
- The modules' segments (`module-segments.test.ts`, «U-29.1: …» and «U-29.3: …»): a module root holds only
  `api/ lib/ config/ ui/` and `types.ts`; `lib/` and `config/` hold no runes and no Svelte file; `config/` computes
  nothing and imports only types; every `types.ts` of `src/` is type-only; `api/` never imports `lib/` (no exception
  since U-32.1, a type import included); no rune state is typed with an `api/` answer and a runes file calls the
  transport only inside a TanStack `queryFn` (BLOCKER-1 of the audit).
- The doctor card and its skeletons share ONE photo map (`card-media.test.ts`, D13, «U-29 (MINOR-5): …»);
  `maplibre-gl` reaches no first bundle (`map-bundle.test.ts`, «U-24.4: …»).
- shadcn-svelte primitives live under `src/shared/ui/primitives`.
- i18n keys have Greek and English parity.
- Icons of the kit are the application's Ionicons from `src/shared/ui/icons` (no icon package).
- The shared UI is generic (`tests/architecture/shared-ui-generic.test.ts`, «U-02.1: …»): no
  import from modules/screens/routes, no product word, no fixed text, keys only `common_*` or the
  component's own name, colours and shadows only from tokens, no route/locale reading.
- The web palette is the application's (`tests/architecture/color-parity.test.ts`, «U-03.4: …»).

## Change Checklist

Before adding or changing a page:

- Add or verify the SvelteKit route file.
- Add or verify the mirrored screen folder.
- Keep the route file thin.
- Put feature behavior in a module slice.
- Keep feature UI private until it has a real shared contract.
- Use semantic tokens and shared primitives.
- Use Paraglide messages for user-facing copy.
- Run the required Bun verification.

Before promoting code to shared:

- Confirm at least two real consumers or an app-wide contract.
- Remove feature-specific copy and behavior.
- Check SSR safety.
- Expose an explicit public API.
- Verify shared does not import modules/screens/routes.

Before adding a new module:

- Choose a feature name, not a route name.
- Define one or more UI slices.
- Keep slice public APIs explicit.
- Keep private components inside the slice.
- Use `hooks/` for reactive interaction state and `lib/` for pure helpers.

## Current Implementation Notes

The marketing home landing slice follows the preferred shape:

```txt
src/modules/marketing/ui/home-landing/
  index.ts
  page/index.svelte
  components/
    hero-section.svelte
    hero-search.svelte
    trust-strip.svelte
    care-flow-panel.svelte
    stats-strip.svelte
    care-modes.svelte
  hooks/
  lib/
  types.ts
```

This is the intended baseline for future feature slices: the public API stays small, the page root
stays readable, and private components remain local until proven shared.

Wave 1.0 (D1) adds, in the same shape:

- `src/modules/shell/ui/site-frame` — the frame (apple.com's bar from 744, the capsule below it, the ☰ menu, the
  «Ρυθμίσεις» dialog, the footer) and `ui/consent-prompt` (the consent card and its tools dialog; `api/consent`
  reads `GET /consent/registry`, `config/consent-fallback-registry.ts` when it cannot, `config/social.ts` the
  networks' ONE list, U-26.2).
- `src/modules/search-doctors/ui/popular-searches` — the footer's popular searches. A module never imports another:
  the route layout composes it into the frame as a snippet (`+layout.svelte`: `<SiteFrame {popularSearches}>`).
- `src/modules/articles` — the home's last row (`api/feed.ts`, `lib/article-card`, `ui/home-row`), composed with the
  doctors' rows by `src/screens/home`.
- The addresses of wave 1.5 (built since: screen 5 and screens 6–10, below): `/articles`, `/articles/[slug]`,
  `/help`, `/doctors/[slug]`, `/legal`, `/legal/[slug]` (only the application's three slugs; any other is a 404), each
  screen mirrored under its route as the application's (`src/screens/articles/[slug]`, `src/screens/doctors/[slug]`,
  `src/screens/legal`, `src/screens/legal/[slug]`).
- The guest's account menu is ONE list (`site-frame/lib/frame.ts` `buildAccountEntries`) drawn by the ☰ menu from
  744 and by the capsule's «Προφίλ» sheet below it (U-19.1).

Wave 1.0 (D2) adds the search «Τι / Πού / Πότε», the application's logic file for file (S-01.6):

- `src/modules/search-doctors/lib/*` — the pure rules: `search-criteria` (types, static options, the URL both ways
  with the application's names), `criteria-suggestions`, `criteria-locations`, `effective-criteria`,
  `search-query` (the scope a search sends; an empty «Πότε» asks `next3Days`), `availability-dates` (U-22's dates),
  `criteria-messages` (the catalog keys the libs carry); `config/criteria-icons.ts` the ONE glyph config of the rows
  (its static maps; the lookups `specialtyIcon`, `serviceIcon`, `whatIcon` are `lib/criteria-icons`, U-29.1; U-122:
  an English qualifier, `specialtyIconQualifiers`, is one word with the next, as Greek's «Παιδο…», so each id wears one
  glyph in both languages).
- `src/modules/search-doctors/api/marketplace/*` — the reads: `suggestions.ts` (TanStack query options of
  «Τι» / «Πού» / the popular specialties / the ready areas), the adapters, the application's query keys.
- `src/modules/search-doctors/ui/search-criteria` — the slice: `page/index.svelte` the phone's window of cards
  (default export), `CriteriaPanel` the bar's panel, the hooks `CriteriaState`, `CriteriaLists`, `useCriteriaBar`
  (public API in `index.ts`); `discovery-home` composes them (the pill opens the window, the big bar and its drop
  from the top bar's pill open the panel).
- Shared: `$shared/lib/debounce`, `$shared/lib/location` (the device's position, 10″), `$shared/lib/query-state`,
  `StepCard`, and the new props of `OptionRow`, `OptionRowSkeleton`, `SuggestionGroupHeader`, `HighlightText`,
  `ActionBar`, `SearchBar` (see `styling-guidelines.md`).

Wave 1.0 (D3) adds the results `/doctors` (screen 4: list, map, filters), the application's logic file for file:

- `src/routes/doctors/+page.server.ts` — the first page of five on the server (`api/results/load.ts`
  `loadResultsFirstPage`); a client navigation (`isDataRequest`) and «Κοντά μου» ask nothing there.
  `src/screens/doctors` composes `ui/search-results` with the frame's `LegalLine` (no footer on the results,
  `site-frame/lib/frame.ts` `showsSiteFooter`).
- `src/modules/search-doctors/lib/*` — `search-filters` (the application's names, `readSearchDoctorsFilters` the
  ONE reader of the address's filters), `results-count`, `results-empty`, `filters-label`; `search-query` carries the
  filters in the scope; `search-criteria` `searchResultsHref` writes them after the criteria.
- `src/modules/search-doctors/api/marketplace/*` — `build-search-query`, `search-source`, `facets-source`,
  `facets-adapter`, `search-results.ts` (the infinite read, the live count, the facets as query options),
  `card-adapter` (the card's facts, its map point among them; since U-32.1 the list card and its pin price are
  `lib/doctor-card` `buildSearchResultCard`'s, from the SAME facts).
- `src/modules/search-doctors/ui/search-results` (the page, `SearchResultsState`, the map and its pins),
  `ui/search-filters` (the window, `FiltersState`, `lib/options`), `ui/search-doctor-card` (the ONE card,
  `variant` `rail | list`, moved out of `discovery-home`), and `search-criteria` `CriteriaSearchBar` (the big bar,
  moved out of `discovery-home`; `inline={false}` on the results: it exists only while dropped from the top bar).
- 🔴 The results address is read ONLY through `readSearchDoctorsCriteria` and `readSearchDoctorsFilters`
  (`tests/architecture/results-url.test.ts`: nothing outside their libs calls `resolveSearchDoctorsCriteria` or
  `resolveSearchDoctorsFilters`, and no file of the search's module, the results' screen or route reads a query
  parameter itself — the old link's detector only asks `.has`).
- The capsule marks «Εξερευνήστε» on the search's pages, the home and the results (`site-frame/lib/frame.ts`
  `isExploreFlow`, U-25.2).
- Shared: `$shared/config/map` (the ONE map look), `MapView`, `MapSheet`, `MapPricePin`, `MapPinCard`,
  `FilterButton`, and the new props of `ActionBar`, `Chip`, `SelectableCard`, `FullscreenModalTemplate`
  (`styling-guidelines.md`).
- Round f1 (U-27): the `MapSheet` drag and `mapSheetRestFor`, `MapView` `zoomControls`, the `MapPinCard` link under
  its lines (`styling-guidelines.md`); `ui/search-doctor-card` exports `FeeSignIn` (U-27.4: the hidden
  fee's «🔒 Συνδεθείτε για κόστος», its own action beside the card's one link — f1b: INLINE in its line, a `span` with
  the button's role and keys, as a `<button>` is always an atomic box; no change of layout, its target grown 4 on
  every side by a pseudo-element, the line's `-m-1 p-1` giving it room, a listed exception of
  `tests/architecture/touch-targets.test.ts`), which the results' pin card uses through the slice's public API; the
  card and the pin card take `onSignIn` (the pages' `signIn`: the sign-in page, pushed, the page beneath it in the
  history).
- Round f2 (U-28, web only): the results' map on 1/3 from 1128 and its three states (`desktopMap` of the page,
  through `ResultsMap` `expandControl` / `hideControl` onto `MapView`), `SelectableCards size="sm"` in the filters,
  and the pressable rule and hovers of the kit (`styling-guidelines.md` «Pressable»).
- Round f3 (U-29 ⇒ U-31, the architecture audit closed): the modules' segments (U-29.1, above); the home's «Όλοι» rows
  are TanStack queries (`discovery-home/hooks/use-streamed-sections.svelte.ts`, U-29.3); the visit's position of
  «Κοντά μου» is `$shared/state/device-location` and `lib/device-location` the pure `criteriaWithDeviceLocation`; the
  legal slugs' ONE list is `shell/config/legal.ts` (`lib/legal.ts`: `isLegalSlug`, `legalPath`); the results' page
  is a skeleton of its units (`components/{header,list,map-pane,map,pin-card,map-switch,map-toggle,card-skeleton}`,
  `hooks/{use-state,use-stage}`, `types.ts`) and the home's (`components/rows`, `types.ts`); both wire the search
  with `search-criteria`'s `useCriteriaWiring` and sign in with `search-doctor-card`'s `useSignIn`, and draw their
  states' glyph with the shared `StateGlyph`; the card's and its skeletons' photo is `searchDoctorCardMedia` (D13);
  the row controls' zone classes are `$shared/design/scroll-controls` (Π2); `modules/doctors/ui/doctor-card` is
  `modules/doctors/ui/card` (Π6).
- Round f4 (U-32, the owner's «Ναι σε όλα», 29/10): the api answers facts and the libs write them (U-32.1, «Module
  Segments» above); the home's header is its own slice, `src/modules/search-doctors/ui/discovery-header` (U-32.6, the
  application's name and role: the phone's search pill and the categories' rail, `components/category-rail`), composed
  by `discovery-home`'s page as `search-criteria` is (its state — the chosen category, the search's window — is the
  home's; the big bar from 744 stays `search-criteria`'s `CriteriaSearchBar`); the old card's heart takes the
  palette's `bg-overlay` and `accent` (U-32.2, `modules/doctors/ui/card`); the 744 map switch stands
  `bottom-map-switch-bottom` (U-32.3, `design-tokens.md`). Round f4c (U-33.3): the card's «🔒 Συνδεθείτε για κόστος»
  is `search-doctor-card/components/fee-sign-in.svelte`, exported as `FeeSignIn` — the application's `fee-sign-in` /
  `FeeSignIn` (formerly `fee-action`, `SearchDoctorFeeAction`; its `data-slot` `doctor-card-fee-action` unchanged).

Wave 1.5 · screen 5 adds the doctor's profile `/doctors/[slug]` and its windows, the application's logic file for file
(S-01.6) in the module of its name, `src/modules/doctor` (the old `src/modules/doctors` stays as a library, U-30.2):

- `src/routes/doctors/[slug]/+page.server.ts` — the profile on the server (`api/profile/load.ts`
  `loadDoctorProfile`: ONE read through SvelteKit's `fetch`, never throws), so the page is whole without JavaScript
  and its `<head>` speaks for it (U-28.4). Its language is the address's PATH (`getPathnameLocale`,
  `shared/preferences/i18n/page-locale.ts`): the load depends on the path, so a change of language reads again, and
  never reads the query (a window's `?office=` asks nothing). An address the doctor left with a change of name (or the slug of
  the other language) goes on with a 308, `no-cache`, to the same page at the address of now — every page under `[slug]`,
  through `routes/doctors/[slug]/current-address.ts` (`doctorAddressOfNow`). A profile nobody may see is a 404, a failed read a 503:
  `routes/doctors/[slug]/+error.svelte` renders the screen's `page/error.svelte` (`DoctorProfileErrorScreen`, the
  slice's `DoctorDetailError`) — its own `<title>`, `robots=noindex`, no canonical; «Δοκιμάστε ξανά» is
  `invalidateAll`. `src/routes/doctors/[slug]/details/[section]/` is a window's own address (an unknown section is a
  404, the same error page); both screens (`src/screens/doctors/[slug]`, `…/details/[section]`) compose the SAME slice
  (a test holds the two hooks equal): the addresses on the site's public origin (`$shared/config/site`
  `siteUrl`, `PUBLIC_SITE_ORIGIN`: canonical, `og:url`, `hreflang`, the shared link — never the request's host, never
  a relative `resolve()`), «Δείτε παρόμοιους γιατρούς» as the search module's results (the application's names:
  `api/marketplace` `resolveSimilarDoctorsArea` — the active office's city through `resolveLocationSlug`, asked when
  cases 1 and 2 show — and `lib/similar-doctors` `buildSimilarDoctorsCriteria`: the specialty, and the area ONLY as a
  `location` by its slug; without one no «Πού» at all, U-37.2) and the cards' `useSignIn`.
- `src/modules/doctor/api/{profile,reviews,availability,office}` — the facts (the application's mappers; 🔴 D-W52-60,
  U-209.3: `doctor.specializations` ⇒ `DoctorSpecializationFacts[]` — the «Τομείς εξειδίκευσης» the doctor picked from
  the closed list of the specialty, three at most, read field by field — and no mark on a service any more: a service is
  never a field of expertise, its years and its visits stay with it; `doctor.responseMetrics` ⇒ `DoctorResponseMetricsFacts` by `buildResponseMetrics`,
  the wire's `WITHIN_HOUR`… as the design's `within-hour`…, each `null` left out, U-43; `doctor.isPatientsChoice` ⇒
  `isPatientsChoice`, only a `true`, U-45.2 — the laurels of the identity and of the reviews only then; every score
  — average, aspects' averages, a review's overall and aspects — on the 5 stars, U-49: `$shared/lib/rating-stars`
  `toStarScore` keeps 0…5 and drops anything else, a review off the scale included; the cards' average too) and the browser's reads as TanStack query options: every office's 28 days at
  once (U-37.1, D-103), a non-main office's facts once (U-39.1), the reviews while their window is open.
- `src/modules/doctor/lib/detail/*` — the view model, the application's units and names (S-01.6): `build-content`
  (`buildSpecializations`, …), `booking` (`buildDoctorBookingContent`, `buildDoctorSimilarSearch`; U-37 / U-38.1 /
  U-40.3), `availability` (`resolveDoctorAvailabilityServiceId`, the section
  and the window), `office` (`resolveDoctorActiveOfficeId`, `buildDoctorOfficeView`, `buildOfficeTabs`,
  `buildDoctorAvailabilityElsewhere`; U-39), `metrics` (`buildDoctorResponseRows`: `AUTO` «Άμεση επιβεβαίωση»,
  `MANUAL` the 6-month metrics, unknown none; `buildDoctorCompletedVisits`; U-36.1 / U-43), `share`
  (`buildDoctorShareContent`), `sections` the windows' addresses and hints (the application's `focus`: a review's id,
  in `photos` a photo's place from 0, `readDoctorPhotoFocus`), `seo` the title, description, canonical, `hreflang`,
  Open Graph and JSON-LD `Physician`; `detail.sample.ts` is the tests' doctor, never imported by production code.
- `src/modules/doctor/ui/detail` — the slice: `page/index.svelte` (the profile), `page/error.svelte` (the route's
  error page), `hooks/use-state.svelte.ts` `DoctorDetailState` (the reads, the ONE active office, the service, the
  confirmed time, the open window), `components/*` (one per section, the booking card from 744, the phone's bar, the
  section bar, the windows, the share window, the head).
- `src/modules/doctor/ui/availability-picker` (wave 3, moved with `mv` out of `ui/detail`, D-W3-30) — the days and
  hours of an office (`page/index.svelte`, `OfficeTabs`, `AvailabilityElsewhere`, `useDoctorOfficeSlots`), ONE slice
  for the profile's section and window and the booking's «Διαθεσιμότητα» (`screens/doctors/[slug]/booking`): the
  profile's slice and the booking's screen compose it, a module never imports another. Its hover stays the
  profile's (D-W3-30, `styling-guidelines.md` «Pressable»).
- 🔴 The windows are shallow routing (`pushState` / `replaceState`, `App.PageState.doctorDetails`): a link to
  `details/<section>` opens in place with its own history entry (`inPlace`), «×», Escape and «back» close it; the
  same address loaded directly draws the profile with the window open (canonical: the profile).
- The frame hides the phone's capsule on a profile and its windows (`site-frame/lib/frame.ts` `showsBottomNav`): the
  page's own booking bar takes the bottom, as in the application; there the footer keeps the bar's measured room
  (`SiteFooter` `reservePageBar`, `StickyActionBar` `room="page"`, `pb-page-bar`) instead of the capsule's.
- Shared: `$shared/lib/format-day-time` (the ONE day-and-time phrase, moved out of `search-doctors/lib/doctor-card`,
  which re-exports `formatInstantDayTime`; `msUntilNextPlatformDay` for the midnight redraw, S-34.1), the new
  `MediaGallery` and `RevealingPhoto` (the application's names and props), and the new props of `TwoColumnDetail`,
  `StickyActionBar` and `MapView` (`styling-guidelines.md`).
- Wave 2 · screens 14, 15, 16, 24 (U-70 … U-76): `details/services` and `details/specializations` are the two pages of
  one window component (`window-services.svelte`), each service row's glyph from the backend's `kind` (never `online`,
  U-89.1). 🔴 Wave 5.2 (D-W52-60, U-209.3; it replaces U-36.2 and U-72.3): «Τομείς εξειδίκευσης» — the profile's
  section (`specializations.svelte`, `lib/detail/build-content` `buildSpecializations`) and screen 15
  (`buildDoctorSpecializationsPage`) — are the doctor's `specializations` by name, never services: rows with nothing to
  press, the way to their page only when it has its card of figures. Screen 14 (`buildDoctorServicesPage`) is ONE list
  without groups, each service with its own years and visits in its open row and a note of what the visits count; it
  has no way to screen 15 (the stacked page, its «‹», `fromServices` and its motion are gone). The biography is a page of its own,
  `/doctors/[slug]/about` (`routes/…/about`, `screens/…/about`, the slice's `page/about.svelte`, `lib/detail/about`):
  `details/description` answers `308` to it. Below 744 it is one element shaped as a sheet by CSS (no second tree, no
  second read). The profile's last section is «Τι πρέπει να γνωρίζετε» (`know-section.svelte`, `lib/detail/know`), its
  three windows `details/know?focus=cancel|booking|before`, on the active office's `bookingPolicy`; the office pills
  only when the limits differ.

Wave 1.5 · screens 6–10 (U-57 … U-62, common v2) add the text pages and the site's status page; from 744 the approved
prototypes 06–10, below 744 the application's design (U-58.1) — but the articles' list itself (its featured and its
cards) the prototype 06 v3's at every width (U-63) — the zones by CSS only (U-03.1). One declared exception,
in a module and for behaviour only, never for drawing: the help centre's field reads `matchMedia(min-width: 744)` while
it is typed in, to filter as typed below 744 (the application's) and suggest from 744 — the server's page and every
look stay CSS (`help/ui/center/page/index.svelte`, NIT-r2-2):

- Articles (`src/modules/articles`): `api/list.ts` (the list as ONE infinite query of 12 a page, `?type ?q ?service`
  validated at the route, the envelope's `meta` through `httpGetWithMeta`, the suggestions' query asked after 250 ms
  of quiet), `api/article.ts` `loadArticle` (the article and «Περισσότερα άρθρα» at once, never throws), `lib/article-list`
  and `lib/article` (the views, the SEO and the JSON-LD `Article`), `ui/list` (the list page and its hook),
  `ui/detail` (the article on `DocumentPage`), `ui/article-card` (`rail` the home's, `grid` «Περισσότερα», `list` the
  list's — the prototype 06 v3's card at every width, U-63; `framed` the application's framed card below 744, kept
  unused, U-30.2). Routes `routes/articles/+page.server.ts` and
  `routes/articles/[slug]/+page.server.ts` (a 404 the site's 404, a failed read its 503).
- Legal texts (`src/modules/legal`): `api/page` `loadContentPage` (ONE CMS read, never throws; also the FAQ's),
  `lib/document` (the edition notice, the language note, the meta), `ui/document` (a text on `DocumentPage`, `phone="app"`),
  `ui/directory` (the «Νομικά» page at `/legal`, U-59.3 Ε2).
- Help centre (`src/modules/help`): `config/faq.ts`, `types.ts` (`HelpFaqSource`), `lib/faq` (`buildFaq`: an H2 a topic,
  an H3 a question, an H4 part of the answer — the application's levels; popular by `attrs.popularRank`; a page
  without that structure is `text`, drawn as a legal text, an empty one says so), `ui/center` (ONE page: search with
  suggestions from 744, filtering as typed below 744, topic chips, popular, accordions, anchors). Route
  `routes/help/+page.server.ts`.
- Account deletion (`src/modules/account/ui/deletion`, `lib/deletion`): the legal texts' template (U-62.1).
- Messages (`src/modules/messages`, wave 2, screens 18 + 21, U-84): `api/{conversations,preferences}`, `lib/{time,thread,
people,paths,refusals,client-id}` (the copy's hand-over is `$shared/lib/save-file` since wave 4, its name `lib/time`'s
  `conversationCopyName`), `config/limits.ts`; `ui/inbox` (ONE page for `/messages`, `/messages/<id>` and
  `/messages/archive`, the same for a patient and a doctor; a route's `load` refuses what is no id), `ui/contact` (the button
  and the #18, composed by the doctor's screens through a snippet of `DoctorDetail` and `DoctorAbout`), `ui/unread-host` (the
  badge's one read, in the root layout).
- Booking (`src/modules/appointments`, wave 3, screens 30 + 31, the application's module name): `api/{patient,readiness,
appointment,relatives,phone,keys}` (the generated contract's views and bodies, `ApiRequestBody<operationId>`, mapped to
  facts; every read `personalQueryMeta`), `lib/booking/*` (the application's rules unit for unit: `url` the closed hints,
  `summary`, `blockers`, `submission`, `failure`, `details`, `success` …; «Νέος συγγενής»'s form is `lib/relatives/form`
  since wave 4.0), `config/`, `ui/booking-draft` (the
  `BookingDraftHost` of the root layout), `ui/booking` (ONE slice for the whole flow: the 30, its seven «Αλλαγή» screens
  and the 31). ONE route `routes/doctors/[slug]/booking/[...step]` with a closed list of steps (D-W3-28: an unknown one is
  a 404, the site's own through `booking/+error.svelte`; `+layout.server.ts` reads the public profile once for every
  step, its failures the profile's error page; the 30 with no hour in its address goes to «Διαθεσιμότητα» first, the
  31 with no `?appointment=` is a 404) ⇒ `screens/doctors/[slug]/booking/[...step]`, which composes the doctor
  module's `ui/availability-picker` and profile reads (a module never imports another).
- Doctor's sign-up (`src/modules/doctor-onboarding`, wave 3, screens 33–42, the application's module name):
  `api/{progress,professions,terms,keys}` (the generated contract's views and bodies), `lib/{steps,validation,values,
payload,content,office,professions}`, `config/`, `types.ts` (the draft's fields; the enums are the contract's, named in
  `api/progress`), `ui/draft-host` (the `OnboardingDraftHost` of the root layout), `ui/steps` (ONE slice: a page per
  screen, the controller `hooks/use-step.svelte.ts`). 🔴 D-W53-03 (wave 5.3, card w53-w1): the address flow — the Places
  proxy's client and its hook (the token in its closure, D-W3-02), a town's centre, the fields' rules, the row, the
  joined fields, the search and the map with the pin — is the shared one (`$shared/lib/address-search`,
  `$shared/ui/{molecules/address-row,molecules/address-fields,organisms/address-search,organisms/pin-map}`): ONE code for
  the sign-up and a new office of the doctor's dashboard. ONE route `routes/doctor/onboarding/[...step]` with a closed list
  of 21 screens (D-W3-28) ⇒ `screens/doctor/onboarding/[...step]` (the language, the addresses, the help, the home, the
  sign-in's reading of a refused code).
- The patient's pages (wave 4.0, screens 50–55, D-W4-20 / D-W4-51): three routes, each a closed list read at the
  boundary (U-65.6) and nothing read on the server (U-80.1 Ε6) — `routes/appointments/[...path]` (`''` the list,
  `?tab=history` its «Ιστορικό», `<id>` an appointment, `<id>/{time,for-whom,relative,note,cancel}` what it opens;
  `modules/appointments/lib/paths` `readAppointmentsAddress`), `routes/ratings/[invitationId]` (the email's link,
  `readRatingInvitationId`) and `routes/profile/[...path]` in the place of `/profile` (`''` the «Προφίλ» tab,
  `relatives`, `relatives/new`, `relatives/<id>`; `modules/profile/lib/paths` `readProfileAddress`; the 4.5 comes under
  it too) ⇒ `screens/appointments/[...path]`, `screens/ratings/[invitationId]`, `screens/profile/[...path]`. The frame
  (`site-frame/lib/frame.ts`): the capsule's fifth tab «Ραντεβού», «Τα ραντεβού μου» and «Οι συγγενείς μου» in a
  member's menu, the capsule kept only on the two lists, no footer on any of them (D-W4-55) but on an error page.
  The «Προφίλ» page gives a member «Οι συγγενείς μου» first in «account» (D-W4-56, the application's place); «Ραντεβού
  γιατρού» and «Ταμείο» stay hidden (U-82.2).
- «Ρυθμίσεις λογαριασμού» (wave 4.5, screens 57 + 61, D-W45-01 … D-W45-09) under the same `routes/profile/[...path]`:
  `account-settings` the shell and `account-settings/language` «Γλώσσα και θέμα», read by `readProfileAddress` against
  the module's closed register `modules/profile/config/settings` (`settingsSections`: the five sections in their fixed
  order — personal, security, privacy, notifications, language — each with its glyph, its address of D-W45-01, whether
  only a member reads it, and whether its screen is BUILT). 🔴 D-W45-02: a section has an address and a row only once
  built (`built: true` + its page in the shell); until then it is a 404 and no row. `lib/settings`
  `buildSettingsSections(options, { member })` is what the shell shows (🔴 D-W45-05: a guest «Γλώσσα και θέμα» alone);
  `lib/paths` `accountSettingsPath`, `settingsSectionPath(section)`. `ui/settings` is the shell — the `SplitView` with
  `widths="menu"` and `centred` (🔴 U-167): from 950 the menu and the section in the middle of the right column, the
  shell's own address showing its first section in place; below 950 the list OR one section on its own page, the rows
  links to each section's address; it waits for the session with a skeleton (U-80.1 Ε6). `ui/language` is screen 61 —
  two shared `EditableRow`s whose choices hold at their press; the theme is `theme.set('system' | 'light' | 'dark')`;
  the language goes to the same page in the other language and, for a signed-in person, first writes the account's
  `locale` (`api/user`: `accountLocaleQuery` keeps of `GET /user/me` the `locale` ALONE, `updateAccountLocale` is
  `PUT /user/me` `{ locale }`; 🔴 D-W45-06: only when it differs, a failure never stops the change). The frame
  (`SETTINGS_PAGES`, D-W45-07): no footer and no capsule on the shell or under it, the «Προφίλ» tab current. On the
  «Προφίλ» page a member's «Ρυθμίσεις λογαριασμού» is a link to the shell; a guest's still opens the frame's small
  window (D-W45-05).
- «Ειδοποιήσεις», the settings (wave 4.5, screen 60, card w45-w3; D-W45-22 … D-W45-24) at
  `account-settings/notifications`, a section only a member reads. It is the `notifications` module's
  (`api/preferences`, `config/groups`, `lib/preferences`, `ui/settings`), and a module never imports another: the
  shell (`profile/ui/settings`) takes the page of a section it does not own from the SCREEN, as a snippet
  (`sectionContent: { notifications }`, composed in `screens/profile/[...path]`), and gives it the section's place, its
  title and its «←»; «Γλώσσα και θέμα» stays the profile module's own page. A section that becomes `built` in the
  register has its page handed in the same change (the screen's spec guards it: no built section draws empty).
  🔴 A guest whose address names a member's section is asked to sign in over the shell, once and only when the page
  arrived as a guest's (`session.requireSignIn()`, the rating page's way): under the sign-in the guest's own shell,
  signed in the section the address names. `config/groups`: the page's three groups and the kinds each lists, a fixed
  table (🔴 D-W45-22: the PATIENT's side alone, also on a doctor's account; the doctor's own side is screen 93's, the same
  slice with `side="doctor"`, D-W53-104.2); `lib/preferences`
  `buildNotificationGroups(facts, options)`: the rows — title, what is on («Ενεργό: …», «Πάντα: …» when every channel
  of the kind is the server's to keep on, «Ανενεργό»; `SET_BY_DOCTOR` is never counted as on), the window's line and
  cells — a kind the server does not send has no row, one outside the table joins the last group, one the page cannot
  name is left out. `ui/settings`: «Αλλαγή» (only where the kind has a switch) opens the shared `ActionDialog` at every
  width, one row a channel — a `Switch`, or «Πάντα» / «Ορίζει ο γιατρός». 🔴 D-W45-24: every press is ONE write of ONE
  cell (`state-management.md`). The card «Ενεργοποίηση ειδοποιήσεων» is the application's alone (D-W45-25).
  The centre (`GET` / `PUT /notification/preferences/me`) is read by two modules — this page and the inbox's
  «Ρυθμίσεις μηνυμάτων» — through ONE reader and writer, `$shared/lib/notification-preferences` (`shared.md`).
- «Προφίλ», the page (wave 4.5, screen 56, cards w45-w2; U-164, D-W45-17 … D-W45-21) at `/profile`, the
  `profile/ui/tab` slice: below 744 the application's tab, from 744 the same one column in the middle for a direct
  link. A MEMBER reads the title, the name card (`components/name-card`, a plain box — 🔴 U-164 Ε2 Β: never pressed),
  «Είστε γιατρός;» as a card (`components/doctor-card`, a link to the doctor's sign-up the screen resolves, D-W45-20)
  and the rows of `lib/menu` `buildProfileMenu(options, { member })` — Ρυθμίσεις λογαριασμού · Οι συγγενείς μου ·
  Βρείτε βοήθεια · Απόρρητο · — · Νομικά · Αποσύνδεση, the last a button with no «›» that the page itself carries out
  (`session.signOut`, one press). A GUEST reads the title, the words, «Συνδεθείτε ή εγγραφείτε», the same card and
  the rows without the two a session brings. Until the session is known the page waits (`lib/viewer`
  `profileViewerOf`: `waiting | guest | member`, the one reading every page of the «Προφίλ» shares). The name card's
  words come from `lib/identity` `buildProfileIdentity(session.member)` (D-W45-18): the initial and «Όνομα Επώνυμο»
  over the sign-in address — else the mobile — 🔴 U-168 as the SERVER hides it (`GET /patient/me`
  `loginEmailMasked` / `loginPhoneMasked`; the `auth` module's read keeps a value only when it is a mask, and nothing
  on the web hides an address itself). The title row takes a `headerAction` snippet (the bell of screen 63,
  D-W45-17). 🔴 U-164.1: no row of a doctor's — «Λειτουργία γιατρού» is the application's alone. The menu at the top
  right from 744 (`shell/ui/site-frame/lib/frame` `buildAccountEntries`, D-W45-21): a member's «Ρυθμίσεις» is
  «Ρυθμίσεις λογαριασμού», a link to the shell; a guest's stays the small window.
- «Απόρρητο» (wave 4.5, screen 62, card w45-w4; D-W45-26 … D-W45-31) at the application's addresses, all under
  `routes/profile/[...path]`: `privacy` is a section of the shell (built, a member's row); the pages it opens are the
  register's closed list `settingsPages` (`profile/config/settings`) — `third-party-tools`,
  `account-settings/deletion`, `account-settings/deletion/code` — read by `readProfileAddress` as
  `{ view: 'settings', section: 'privacy', page }`. The shell draws a page in the section's place with its own title
  and a «←» at every width (`pageContent`, handed in by the screen as `sectionContent` is). 🔴 D-W45-29: a GUEST reads
  «Απόρρητο» and the tools' page too — the register's `guestPage` — as ONE column of its own (`SplitView` `solo`,
  «←» to the «Προφίλ»), never a row of the guest's shell and never a sign-in. Three modules, composed by the screen:
  `profile/ui/privacy` (the group «Απόρρητο δεδομένων», the card-rows, the box; «Διαγραφή λογαριασμού» only for a
  member; the Privacy policy at its start, D-W45-27: the legal pages anchor only headings of the CMS text, and the
  rights' section is a plain line), `shell/ui/consent-prompt` (`ConsentTools`: the window «Διαχείριση προτιμήσεων»
  as a page, on the SAME body `components/tool-sections`, catalogue and decision — `hooks/use-consent-tools`;
  `useConsentSummary` is the row's line, 🔴 D-W45-28 `lib/consent` `consentSummaryLine`) and
  `account/ui/deletion-flow` (🔴 D-W45-30, U-173 Ε1 Α: the application's two steps on the server's existing
  `auth/account-deletion/me`, `/start`, `/confirm` — `api/deletion`, `lib/deletion-flow`, `useAccountDeletion`; the
  public page `account/ui/deletion` does not change). The screen keeps the flow's one state, sends a deletion address
  without a session to the «Προφίλ» and the code step with no code out back to step 1 (both `replace`), and
  draws the end (`DeletionDone`) in the shell's place once the browser's session has closed
  (`session.accountDeleted()`). 🔴 U-65.6: the code is digits only, lives in the page's memory alone and travels only
  in the body of the confirm — never an address, a storage or a log. The frame (`SETTINGS_PAGES`) covers
  `/profile/privacy` and `/profile/third-party-tools` too.
- «Προσωπικά στοιχεία» (wave 4.5, screen 58, card w45-w5; U-168, D-W45-10, D-W45-14 … D-W45-16) at
  `/profile/account-settings/personal`: the register's FIRST section (`built`, a member's alone). The slice
  `profile/ui/personal` — the page that composes, one form per row under `components/` (`name-form`,
  `birth-date-form`, `gender-form`, `email-form`, `phone-form`, `identifier-form` for the ΑΜΚΑ and the ΑΦΜ,
  `code-step`), `hooks/use-personal` (who is read, which ONE row is open, each row's write) and
  `hooks/use-code-challenge` (the two steps of the email's and the mobile's challenge) — draws seven `EditableRow`s;
  a row's form is mounted while it is open and goes with it, so «Ακύρωση» drops what was typed. The view models are
  `profile/lib/personal` (`buildPersonalRows`, the words of each refusal), the constants `profile/config/personal`.
  🔴 Each call lives in the module that OWNS it and the screen composes them (a module imports no other):
  `profile/api/user` (`accountPersonQuery`: the gender and the day of birth of `GET /user/me`; `updateAccountGender`;
  `updateAccountBirthDate` for an account with no patient profile), `appointments/api/patient`
  (`updateBookingPatientProfile`, `updatePatientIdentifiers` = `PUT /patient/me`), `appointments/api/phone` (the
  booking's three calls, with `readPhoneChangeFailure`) and `auth/api/login-email` (`start`, `resend`, `verify`,
  `readLoginEmailChangeFailure`, `keepLoginEmailMask`). They reach the page as its PORTS
  (`profile/ui/personal` `PersonalPorts`), built by `screens/profile/[...path]/hooks/use-personal` and handed to
  the shell as `sectionContent.personal`. On the web the mobile is edited IN its row at every width (no sheet, no
  window). An account the server names no patient for reads the four rows that have a source (the date of birth,
  the gender, the email, the mobile). 🔴 A refused code is a `401` too: only `EC401` is a session that ended.
- «Σύνδεση και ασφάλεια» (wave 4.5, screen 59, card w45-w6; U-168, D-W45-35 … D-W45-40) at
  `/profile/account-settings/security`: the register's SECOND section (`built`, a member's alone — with it all five
  are built). Every call of it is the `auth` module's own, so the whole screen lives there and needs no ports: the
  screen only hands the page to the shell as `sectionContent.security`. `auth/api/password-credential`
  (`changePassword`, beside the sign-in flow's own `initSetPassword` / `setPassword`, which the page calls AS THEY
  ARE — no second copy), `auth/api/sign-in-methods` (`signInMethodsQuery`, `unlinkSignInProvider`,
  `readProviderUnlinkFailure`) and `auth/api/sessions` (`accountSessionsQuery`, `endAccountSession`,
  `readSessionEndFailure`); the refusals of the password's writes are read by the flow's own map
  (`auth/lib/failures` `readAccountPasswordFailure`). The view models are `auth/lib/security` (the password's row
  from the server's two booleans — 🔴 D-W45-39 no «Ορισμός» without a sign-in email — the providers' rows, 🔴
  D-W45-35 a device's words composed HERE from the three closed vocabularies, the refusals' words), the names no
  language changes `auth/config/security`. The slice `auth/ui/security`: the page that composes, one component per
  part (`password-part`, `providers-part`, `devices-part`), the two forms of the password's row (`change-form`,
  `code-form`), `unlink-dialog` (the one window, the shared `ActionDialog`), `hooks/use-security` (the two reads,
  each with its own wait and failure; whether the password's row is open) and `hooks/use-password-code` (the code's
  sends and their 60″). The password is changed or set IN its row at every width (`EditableRow`); the other rows
  fade meanwhile. 🔴 Only `401 EC401` is a session that ended: a wrong current password (`EC412`) and a wrong code
  (`EC011`) are said under their field. 🔴 D-W45-38: «Αποσύνδεση» of a provider that may not go opens no window and
  sends no request. 🔴 D-W45-40: this device has no «Αποσύνδεση». A session's id is in the page's memory and in the
  request's path alone — in no attribute and no address. The web sends no `x-device` (the server reads the
  User-Agent).
- «Ειδοποιήσεις», the list (wave 4.5, screen 63, card w45-w7; U-174, D-W45-45, D-W45-49, D-W45-59) at
  `/notifications` — a route of its own (`routes/notifications`, `screens/notifications`), not under `/profile`. The
  word «center» is the preferences' table (screen 60): the list is `inbox` everywhere. `notifications/api/inbox`
  (`listNotifications` with `filter`, `lang` = the PAGE's language, `limit`, `cursor`; `countUnreadNotifications`;
  `markNotificationRead`, `markAllNotificationsRead`; `map` — the answer as facts; `cache` — the keys, the count's one
  place, what a press shows before the answer and its way back; `readNotificationInboxFailure`), `config/inbox` (the
  three choices in order, the glyph of each kind, the most characters of a line), `lib/paths`
  (`readNotificationsAddress`: `?filter=` against the closed list of three) and `lib/inbox` (the view models: which
  choice opens, «Νέες (n)», what the page shows, when a line came by the Greek clock, its row, and
  `notificationTargetOf`). The slice `ui/inbox`: the page that composes, `components/` (`menu` from 950, `row`,
  `round-link` for the gear and the bell, `skeleton`, `bell`), `hooks/use-inbox`. From 950 it is the settings'
  template (`SplitView` `menu` `centred`, U-167): the three choices the left menu, the list in the middle of the
  right column under its choice's title; 744–949 one column with the pills under the title; below 744 the pushed
  page with «←» to the «Προφίλ». A guest's words, the wait, a failure and an account with no notification draw no
  choices and are one column (`solo`). The frame (`shell/ui/site-frame/lib/frame` `NOTIFICATIONS_PAGES`): no footer
  at any width, no capsule. 🔴 D-W45-45: the module says WHAT a line opens (`appointment` | `rating` | nothing) and
  the SCREEN says where — `/appointments/<id>`, `/ratings/<id>` — since a module never imports another; 🔴 D-W45-59:
  a line about a question (no such page on the site) or of an unknown kind opens nothing — new, it is a button that
  only reads it; read, plain text. A line's words are the server's, drawn as text whatever their shape. The second
  slice `ui/unread-host` is in the root layout beside the messages': the one read of «how many are new». 🔴 D-W45-17:
  a member's menu has «Ειδοποιήσεις» (the first row under the rule; `buildAccountEntries`' fifth argument lights its
  dot, the row then named «Ειδοποιήσεις, νέες»), the pill's dot lights for it too, and the «Προφίλ» page has the
  module's `NotificationBell` at the end of a member's title, below 744 only — the screen hands it to the tab
  (`headerAction`). The deletion's preview names the new kind `notificationInboxItems` («Ειδοποιήσεις»).
- The page of the cancel link (wave 5.1, card w51-w8; U-198.1, D-W51-72) at `/a/<token>`, no session: ONE route
  `routes/a/[token]` whose `+page.server.ts` reads the token at the boundary (`modules/appointments/lib/cancel-link`
  `readAppointmentCancelToken`, 16 characters of base64url, else `null` and no call) and sets `Cache-Control:
no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow` (guarded by its `page.server.test.ts`)
  ⇒ `screens/a/[token]` ⇒ the module's slice `ui/cancel-link` (its own read and write without cookies, `api/cancel-link`;
  the 53's reasons, terms and `ChangeContext`). The frame (`site-frame/lib/frame` `CANCEL_LINK_PAGES`): the header
  `logo` (the brand alone), no footer, no capsule.
- The doctor's «Οι ασθενείς μου» (wave 5.1, screen 73, card w51-w9; D-W51-73): ONE route
  `routes/doctor/(dashboard)/patients/[...path]` (its `+page.ts` reads the rest against the closed list of
  `lib/paths` `readDoctorPatientsAddress`, else 404) ⇒ `screens/doctor/patients/[...path]` (the addresses, the
  `DoctorPatientMemory` of the page tree) ⇒ the `doctor-dashboard` slices `ui/patients` (the list, `SplitView` from
  1128 with the card as its pane), `ui/patient` (the card), `ui/record` («Στοιχεία ασθενή») and `ui/merge` (the join),
  each a screen of its own in the card's place (U-102); the facts in `api/patients`, the words in `lib/patients`.
- The doctor's messages (wave 5.1, screen 74, card w51-w10; D-W51-85 … 87): ONE route
  `routes/doctor/(dashboard)/messages/[...path]` (its `+page.ts` reads the rest against the closed list of
  `messages/lib/paths` `readDoctorMessagesAddress`: the list, `/<id>`, `/archive`, `/new?kind=account|relative&id=`,
  else 404) ⇒ `screens/doctor/messages/[...path]` (the doctor's addresses, the card of 73 for a conversation the doctor
  starts — `page/new.svelte` with `hooks/use-new` reading `doctor-dashboard`'s `useDoctorPatientCard` and
  `lib/patients` `doctorPatientConversationFacts`) ⇒ the messages module's ONE slice `ui/inbox`, with `side="doctor"`
  (the patient's three screens pass `side="patient"`). The frame (`site-frame/lib/frame` `DOCTOR_DASHBOARD_PAGES`) draws
  none of its own there; the doctor's frame (`lib/paths` `isDoctorMessagesTab` / `isDoctorMessagesPushedPage`) makes
  «Μηνύματα» the current tab and pushes a conversation, `/new` and the archive over the tabs below 744.
- The doctor's notifications (wave 5.1, screen 75, card w51-w11; D-W51-89 … 91): `routes/doctor/(dashboard)/notifications`
  (its `+page.ts` reads `?filter=` with screen 63's `readNotificationsAddress`) ⇒ `screens/doctor/notifications` (the
  doctor's addresses: «←» `/doctor/menu`, the gear his «Ειδοποιήσεις και SMS» `/doctor/practice-settings/notifications`
  (D-W53-104.1; none in 5.1), a line's 68 `/doctor/appointments/<id>` opened one step on through
  `useHistorySteps('doctorNotification')`) ⇒ the notifications module's ONE slice `ui/inbox` with `side="doctor"` (the
  patient's `/notifications` passes `side="patient"`). `DOCTOR_DASHBOARD_PAGES` holds `/doctor/notifications` (no bar of
  the patient's); `lib/paths` `isDoctorMenuTab` keeps «Μενού» current and the capsule there; the ☰ row and the bell of
  «Μενού» lead there (`doctorFramePaths.notifications`, the end of D-W51-18).
- The doctor's «Το προφίλ μου» (wave 5.2, screen 77, card w52-w1; D-W52-22 … 27): two routes of the group, each with its
  mirrored screen — `routes/doctor/(dashboard)/profile/[...path]` ⇒ `screens/doctor/profile/[...path]` ⇒ the
  `doctor-dashboard` slice
  `ui/profile` (the status, «Δείτε πώς σας βλέπουν», the six sections), and `…/profile/preview` ⇒
  `screens/doctor/profile/preview`, the ONE screen that composes two modules: the dashboard's slice `ui/preview` (the
  band and the two reads) over the public profile's own page (`doctor/ui/detail`, told it is a `preview`: no head, no bar
  of its own on top, its windows on the page's own address). The dashboard reads the server's answer
  (`api/profile` `getMyProfilePreview`) and the SCREEN hands in the reader of it — the `doctor` module's
  `mapDoctorProfile` — because a module never imports another (`doctorMyProfilePreviewQuery(locale, read)`, the way
  `similarAreaQuery` reaches the doctor's page). The row «Το προφίλ μου» is the first of the first group of «Μενού»
  (`lib/menu`, id `profile`; the ☰ and the page alike) and never a tab (U-186.2); `DOCTOR_DASHBOARD_PAGES` holds the two
  addresses, `lib/paths` `isDoctorMenuTab` keeps «Μενού» current on both and `isDoctorProfilePreviewPage` pushes the
  preview over the tabs below 744. The sections are a closed register (`lib/profile` `doctorProfileSections`): a
  section's row becomes a link the day its screen (78–83) writes its `path` there — until then it is words alone.
- The doctor's «Φωτογραφίες» (wave 5.2, screen 78, card w52-w2; D-W52-37 … 42) and the sections' address: since the
  first section has a page, «Το προφίλ μου» is ONE catch-all route — `routes/doctor/(dashboard)/profile/[...path]` ⇒
  `screens/doctor/profile/[...path]` ⇒ `ui/profile` with the address `lib/paths` `readDoctorProfileAddress` read (a
  closed list: `''` the list, `photos`, `photos/<id>/crop`; anything else a 404) — so the list, its fold and its scroll
  stay while a section opens beside it; `profile/preview` keeps its own route. `ui/profile` composes the sections of
  the SAME module: `ui/photos` (the grid, the queue of uploads, the order, the deletion) and `ui/crop` («Προσαρμογή», a
  `StepScreen` in the `menu` placement). The facts are `api/images` (the list read field by field, the five writes, the
  server's refusals as reasons), the rules `lib/photos` (the limits, the page's words for each reason, the arrow's and
  the drag's targets). What is generic is shared: `shared/lib/image` (a picked file's checks, the cut's geometry, the
  canvas), `shared/ui/molecules/image-cropper`, `shared/lib/http` `httpSessionUpload` (the write that tells how much of
  it has left). `DOCTOR_DASHBOARD_PAGES` and `isDoctorMenuTab` hold the photos' two addresses; only «Προσαρμογή» is
  pushed over the tabs below 744 (`isDoctorPhotoCropPage`). Each next section (79–83) adds its word to
  `readDoctorProfileAddress`, its `path` to the register, its address to `DOCTOR_DASHBOARD_PAGES`, and its slice.
  Below 744 «⋯» of a photo opens ONE sheet of the page (`ui/photos/components/menu-sheet`, the shared `BottomSheet`)
  with the menu's own three; from 744 the small `DropdownMenu` on the photo (D-W52-37α, U-81.2): two triggers, each
  drawn only at its widths (`tablet:hidden` / `hidden tablet:inline-flex`), the way of `ReviewToolbar`.
- The doctor's «Ειδικότητα και εξειδικεύσεις» (wave 5.2, screen 80, card w52-w4; D-W52-59): `/doctor/profile/specialty`
  (`lib/paths` `doctorProfileSpecialtyPath`) and the choice of the specializations, a page of its own under it
  (`doctorProfileSpecializationsPath`, `…/specialty/specializations`; U-102: never a window) — both words of
  `readDoctorProfileAddress` (`{ section: 'specialty', pick }`), both in `DOCTOR_DASHBOARD_PAGES`; only the choice is
  pushed over the tabs below 744 (`isDoctorSpecializationsPickPage`). Two slices: `ui/specialty` (READ ONLY: the
  specialty, the practice licence, the lock's words, and ONE row that opens the choice — absent for a specialty without
  a list) and `ui/specializations` (the shared `StepScreen` and `CheckRows`: the list of the specialty as rows with
  ticks, three at most, «Άκυρο · Αποθήκευση»). Their facts: `api/specializations` (the list, the picks, `PUT { codes }`,
  the refusals) and `api/profile` (`sections.specialty.{ specializationsCount, hasCatalogue }`, `ADD_SPECIALIZATIONS`,
  `doctorMyPracticeLicenceQuery`); their rules: `lib/specializations` (pure) and `config`
  `DOCTOR_SPECIALIZATION_LIMIT`, the server's own (`tests/architecture/specialization-rules.test.ts`).
- The doctor's «Βιογραφικό» (wave 5.2, screen 81, card w52-w5; U-210, D-W52-63): `/doctor/profile/cv`
  (`lib/paths` `doctorProfileCvPath`) and the page of ONE row under it (`doctorProfileCvItemPath(kind, id)`:
  `…/cv/<studies|experience|conferences>/<id>`, or `…/new` for «Προσθήκη»; U-102: never a window) — words of
  `readDoctorProfileAddress` (`{ section: 'cv', item }`), in `DOCTOR_DASHBOARD_PAGES`; only the page of a row is pushed
  over the tabs below 744 (`isDoctorCredentialPage`). Two slices: `ui/cv` (READS: the three groups «Σπουδές · Εμπειρία ·
  Συνέδρια», always all three, the rows in the SERVER's order as the shared `ListRow`, «Προσθήκη» under each — «Έως 20.»
  in its place at twenty) and `ui/credential` (the shared `StepScreen`, `TextField` and `CheckRows`: the title, the
  organization, the years, the tick «Σε εξέλιξη» / «Εργάζομαι εδώ σήμερα», «Διαγραφή» behind the shared `ActionDialog`,
  «Άκυρο · Αποθήκευση»); the host keys the row's page by its address, so each row gets a page of its own. Their facts:
  `api/credentials` (`GET` / `PUT /doctor/profile/credentials`: the biography in Greek alone, the ONE save that reads
  the biography again and sends the whole group, the refusals); their rules: `lib/cv` (pure) and `config`
  `DOCTOR_CREDENTIAL_*`, the server's own (`tests/architecture/credential-rules.test.ts`). No choice of a language on
  either page (U-207.3).
- The doctor's «Κριτικές» (wave 5.2, screen 84, card w52-w8; U-218, U-219, U-220, D-W52-91 / 92): a row of «Μενού»
  after «Οι ασθενείς μου» (`lib/menu` `reviews`), ONE route `/doctor/reviews/[...path]` under the doctor's frame
  («Μενού» the current tab, `isDoctorMenuTab`), a closed list read by `lib/paths` `readDoctorReviewsAddress` — the list
  `/doctor/reviews` (`?filter=unanswered`, `?review=<id>`: the review a notification or the row of 68 names) and two
  pages of one review (U-102: never a window) `/<id>/reply` and `/<id>/report` (`doctorReviewStepPath`), pushed over
  the tabs below 744 (`isDoctorReviewStepPage`), in `DOCTOR_DASHBOARD_PAGES`. Three slices: `ui/reviews` (ONE column of
  720 in the middle, U-215: the summary for the doctor alone, «N νέες κριτικές ελέγχονται …», «Όλες · Χωρίς απάντηση
  (N)», the cards with the reply in its four states, «Αναφορά», «Το ραντεβού · …» ⇒ 68; «Διαγραφή» of a reply in an
  `ActionDialog`), `ui/reply` and `ui/report` (the shared `StepScreen` `solo`, `NoteField`, `RadioRows`). Their facts:
  `api/reviews` (list, summary, one review, the review of one appointment, the reply `POST` / `PATCH` / `DELETE`, the
  report, the refusals, the cache writes); their rules: `lib/reviews` (pure) and `config` `DOCTOR_REVIEW*`, the
  server's own (`tests/architecture/review-rules.test.ts`). Screen 68 draws «Η κριτική του ασθενή ★ N · ημερομηνία ›»
  over «Χρονολόγιο» (U-220.1, the shared `LinkCard`) and its «‹» goes back to the review it was opened from
  (`doctorReview`). The notifications map the target `RATING` to `{ kind: 'review' }`: the doctor's screen 75 opens
  «Κριτικές» at that review, the patient's screen 63 nothing.
- The doctor's «Τα άρθρα μου» (wave 5.2, screen 85, card w52-w9; U-221, U-222, D-W52-102 / 103 / 104): a row of
  «Μενού» after «Κριτικές» (`lib/menu` `articles`, the pen), ONE route `/doctor/articles/[...path]` under the doctor's
  frame («Μενού» the current tab), a closed list read by `lib/paths` `readDoctorArticlesAddress` — the list
  `/doctor/articles`, «Νέο άρθρο» `/new` and one article `/<id>` (`doctorArticlePath`), the two pages pushed over the
  tabs below 744 (`isDoctorArticlePage`), in `DOCTOR_DASHBOARD_PAGES`; the screen draws one article's page in a `{#key}`
  of its address. Slice `ui/articles` (ONE column of 720 in the middle, U-215: «+ Νέο άρθρο», the rows
  with their state's `StatusPill` — `refused` for «Δεν δημοσιεύτηκε» — and «Εμφάνιση παλαιότερων»); facts `api/articles`
  (list, one article, the four writes, the deletion, the upload of an image of the text, the refusals); rules
  `lib/articles` (pure: the rows, the note over an article, the three messages, «Αποθήκευση πρόχειρου» only before the
  first publication) and `config` `DOCTOR_ARTICLE*`, the server's own (`tests/architecture/article-rules.test.ts`).
  Slice `ui/article` (D-W52-103), one article's page: a PAGE of 720 (U-102), the note over it, «Είδος» in rows (U-112),
  title, short description, the cover (`components/cover`, 800 × 600 checked first), «Κείμενο» and the editor, the
  preview in place (`components/preview`, the public renderer, `inert`), the deletion asked in the shared `ActionDialog`,
  «Άκυρο · Αποστολή για έλεγχο» pinned below 744. 🔴 U-222.2: the editor (`components/editor`) is OUR component on Tiptap
  and lives in this slice alone (it writes the server's schema and eDoctor's words, so it is no kit piece), loaded by
  the page with `import()` so the list and every other page never carry Tiptap (`map-view`'s precedent): ONE sticky
  toolbar under the top bar with «Στυλ κειμένου» and the 16 tools (B / I / U / S as letters, the others the prototype's
  line art, `components/tool-glyph`; state = `aria-pressed`, no colour of the pointer), the
  link / video / image words in a band under it (never a window), a table's own actions; `lib/extensions` is the
  schema — StarterKit without code, our link (`href` alone, `https:`), quote, «Σημαντικό», list item, image (`imageId`,
  `alt`, `caption`; never from a paste), video (`provider`, `id`; a place, never a frame), a table without merging (an image drawn by a node view: its
  upload, or the picture's place when it is not known or does not load), and
  a plugin that keeps the server's limits, attributes and paste (no file, no `<img>`).
  The notifications map the target `ARTICLE` to `{ kind: 'article' }`: the doctor's screen 75 opens the article, the
  patient's screen 63 nothing. 🔴 D-W52-104: the public article draws its body through `lib/article` `buildArticleBody`
  — an editor's text (`content` of the closed schema, `$shared/lib/article-text` `readArticleText`) through
  `buildArticleRichText` (every node its own block, a node outside the list not drawn, an image only by its upload's
  address from `contentImages`), an older article as before — and `RichText` `userContent` (`nofollow ugc` links in a
  new tab, a video only on a press); «ενημερώθηκε» after an approved change (`revisedAt`, D-W52-94α).
- The doctor's «Ρυθμίσεις ιατρείου» and «Ιατρεία» (wave 5.3, screen 86, card w53-w1; U-231, D-W53-02, D-W53-21 /
  22): a row of «Μενού» and of the ☰, the FIRST of the settings' group (`lib/menu` `practice-settings`, the house with a
  cross), and the link of the footnotes of 77 / 78 (`lib/profile` `splitDoctorOfficeSettings`, the shared
  `InlineLinkText`). ONE route `/doctor/practice-settings/[...path]` under the doctor's frame («Μενού» the current tab),
  a closed list read by `lib/paths` `readDoctorPracticeSettingsAddress` — the list `/doctor/practice-settings`, «Ιατρεία»
  `/offices` and the three steps of «Νέο ιατρείο» `/offices/new`, `/offices/new/confirm`, `/offices/new/pin`
  (`doctorNewOfficeStepPath`), the steps pushed over the tabs below 744 (`isDoctorNewOfficePage`), in
  `DOCTOR_DASHBOARD_PAGES`. Slice `ui/practice-settings` (the `SplitView` `menu` `centred` WITHOUT a fold, U-215.3; its
  sections the register `lib/practice-settings`, «Ιατρεία» alone since 86; from 950 the first section beside the list
  on the list's own address), `ui/offices` (the list: «+ Νέο ιατρείο», out at ten with its sentence, the cards — a
  photo or the house, «Κύριο», `lib/offices` `buildDoctorOfficeCard` and the week's line `buildDoctorOfficeHoursLine`,
  `sw.js` `hrSummary` —, the one just added marked; since screen 87 each card a link to its office) and `ui/new-office` (ONE
  flow for the three steps, its address in its memory alone: the shared `AddressSearch`, `AddressFields` and `PinMap`
  in the shared `StepScreen` `menu`; the same address refused from the list by the server's rule,
  `isDoctorOfficeAddressTaken`; «Προσθήκη ιατρείου» ONE `POST /doctor/profile/offices`, then the two reads of the
  offices and the readiness again, the toast, the list — since screen 87 the new office itself). Facts `api/offices`: the cards' own mapper `mapDoctorOfficeCards`
  (`officeCards()` key) beside screen 67's `mapDoctorOffices`, `createDoctorOffice` and `readDoctorNewOfficeFailure`
  (the limit, the same address, 422, 403, 429, 401); `config` `DOCTOR_OFFICE_LIMIT` (10, the server's own).
- The doctor's «Το ιατρείο» (wave 5.3, screen 87, card w53-w2; U-232, U-233, D-W53-39 / 40): the card of «Ιατρεία» is a
  link (with «›») to `/doctor/practice-settings/offices/<id>` (`lib/paths` `doctorOfficePath`, a server id), and under it
  each page of its own (U-102; `doctorOfficePagePath`): `…/photos` (and `…/photos/<imageId>/crop`), the three steps of
  `…/address` (`…/address/search`, `…/address/pin`), `…/reach`, `…/amenities`, `…/payments` — words of
  `readDoctorPracticeSettingsAddress` (`{ section: 'offices', step: null, officeId, page }`), in
  `DOCTOR_DASHBOARD_PAGES`; the office and its photos keep the capsule, the rest are pushed over the tabs below 744
  (`isDoctorOfficeEditPage`). After «Προσθήκη ιατρείου» the new office opens. Slices: `ui/office` (the office: the
  title, the town with «Κύριο ιατρείο», the status box of 77 from `bookable` and the hours, six rows from `lib/offices`
  `buildDoctorOfficeRows` — «Ώρες» a link to screen 89 since it (D-W53-69) — and the deletion: the only office says why, appointments
  not over «Δεν διαγράφεται ακόμη» with «Τα ραντεβού του ιατρείου» (67 narrowed to it), else «Διαγραφή ιατρείου;»;
  a 403 of the read leaves for the list), `ui/office-edit` («Πώς θα σας βρουν», «Παροχές», «Πληρωμές» with the shared
  `PlaceDetails`, `AmenityPicker`, `PaymentPicker` in the `StepScreen` `menu`, «Άκυρο · Αποθήκευση», ONE `PATCH` of
  the page's group), `ui/new-office` with `edit` (the SAME three steps change an office's address, from its
  confirmation; «Αλλαγή διεύθυνσης;» first when appointments are booked there, U-232.3) and screen 78's `ui/photos` /
  `ui/crop` with a `source` (`api/offices` `doctorOfficePhotoSource`: the office's images, up to 12; the doctor's own
  photos are `api/images` `doctorProfilePhotoSource`, the default) and `kind="office"` (its words). Facts `api/offices`:
  `doctorOfficeQuery` / `mapDoctorOfficeDetail` (`office(id)` key, the images under it), `changeDoctorOffice` /
  `readDoctorOfficeChangeFailure`, `deleteDoctorOffice` / `readDoctorOfficeDeleteFailure`. Every write reads again the
  office, both lists, the readiness and the profile's preview; the screen (`screens/doctor/practice-settings`) composes
  what no module may — the sign-in's rule for a phone (`auth/lib/identifier` `phoneNumberOf` / `phoneNumberShown`, the
  sign-up's own) and the public page's reads (`doctor` `doctorQueryKeys.all`) made old in the same tab.
- The doctor's «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» (wave 5.3, screen 88, card w53-w3; U-234, D-W53-57 … 59): the SECOND
  section of «Ρυθμίσεις ιατρείου» (`lib/practice-settings`, the shield with its tick), `/doctor/practice-settings/insurers`
  (`lib/paths` `doctorInsurersPath`; `{ section: 'insurers' }` of `readDoctorPracticeSettingsAddress`, nothing under it
  — a 404), in `DOCTOR_DASHBOARD_PAGES`, pushed over the tabs below 744 (`isDoctorInsurersPage`). Slice `ui/insurers`
  (82's way: the shared `StepScreen` `menu`, `SearchField` and `CheckRows` — «Οι φορείς σας» as the page opened over
  «ΕΟΠΥΥ και ταμεία» and «Ιδιωτικές ασφαλιστικές», with words ONE list; with two offices or more each chosen insurer
  `followed` by «Σε όλα τα ιατρεία» / «Μόνο: …» with «Αλλαγή», a button in `CheckRows` `after`; the count; «Γράψτε μας»
  to the Help Centre with `InlineLinkText`; «Άκυρο · Αποθήκευση»: below 950 back to the settings, from 950 the page stays
  and goes to its top). 🔴 D-W53-59: «Σε ποια ιατρεία;» is the prototype's `foSheet` — `components/where-dialog.svelte`,
  the shared `ActionDialog` (from below under 744, in the middle from it, the 87's deletion way): the offices as rows, at
  least one, ONE wide dark «Εντάξει»; no address. Facts `api/insurers` (the catalogue in the page's language, the
  choice as ids and offices, ONE `PUT { insurers: [{ id, officeIds? }] }` — every office without `officeIds` —, the
  refusals, under the `insurers()` key); rules `lib/insurers` (pure: the lists, the search over the name and the long
  name, the choice, D-W53-55 mirrored before a save) and `config` `DOCTOR_INSURER_*`, the server's own
  (`tests/architecture/insurer-rules.test.ts`). The offices come from `api/offices` (`doctorOfficeCardsQuery`).
- The doctor's «Ώρες διαθεσιμότητας» (wave 5.3, screen 89, card w53-w4; U-235, D-W53-67 … 70): the FIRST section of
  «Ρυθμίσεις ιατρείου» (`lib/practice-settings`, the clock; from 950 the one beside the list on its own address),
  `/doctor/practice-settings/hours` (the main office's) and `…/hours/<officeId>`, and under an office each page of its own
  (U-102; `lib/paths` `doctorHoursPagePath`): `…/day/<monday…sunday>`, «Μία ημέρα» `…/date` and `…/date/<YYYY-MM-DD>`,
  «Διακοπές» `…/vacation` and `…/vacation/<id>`, `…/step`, `…/period` — words of `readDoctorPracticeSettingsAddress`
  (`{ section: 'hours', officeId, page }`), in `DOCTOR_DASHBOARD_PAGES`; the hours keep the capsule, their pages are
  pushed over the tabs below 744 (`isDoctorHoursEditPage`). Slice `ui/hours` (ONE hook `use-hours.svelte.ts`: the offices,
  the schedules, the vacations, the open office's phone; the hub — the box «Ιατρείο» with its window, the switch, the
  week, «Αλλαγές σε ημερομηνίες» as the server resolved them (D-W53-70.6), the step and the period —, and five pages in
  the shared `StepScreen` `menu` with «Άκυρο · Αποθήκευση»; the hours from the kit's `Select` every 5 minutes, the hour
  in the middle with no chevron (D-W53-73); «Ίδιες ώρες σε άλλες ημέρες» opens `CheckRows` in the page, beside
  «Προσθήκη διαστήματος» from 744; the step's pills the `Chip` `ring`). 🔴 U-235.2 · D-W53-62: before a week, a day or a vacation
  is saved, «τι μένει απέξω» is read with the same body and its appointments open `components/outside-dialog.svelte`
  (the shared `ActionDialog`; each row a link to 68, «Αποθήκευση» / «Πίσω»). An office without a schedule gets one on its
  first write (empty, off, from today, no end: D-W53-70.2; its first hours turn it on, D-W53-64) — 🔴 D-W53-87: only with
  the last «Αποθήκευση», never before «τι μένει απέξω» (it has no schedule to compare: its week and days show no window,
  a vacation reads it at the offices with one). Facts
  `api/availability` (the schedules with `openEnded`, never the far date; the vacations; the three reads; the writes and
  `readDoctorAvailabilityFailure`), under the `availability()` key; rules `lib/hours` (pure: the hours' list, the ranges'
  errors, the rows, the words) and `config` `DOCTOR_HOURS_*`, `DOCTOR_VACATION_MAX_DAYS`, `DOCTOR_SLOT_STEPS`, the
  server's own. Every write reads again the hours, the offices (86, 87), the readiness, the free hours of 70 / 72 and the
  public page (the screen's `onOfficeWrite`). Entries: the row «Ώρες» of 87 (`links.hours`) and «Ορίστε τις ώρες σας» of
  66 (`hoursHref`).
- The doctor's «Ρυθμίσεις κρατήσεων» (wave 5.3, screen 91, card w53-w6; U-237, D-W53-90 … 92): the THIRD section of
  «Ρυθμίσεις ιατρείου» (`lib/practice-settings`, the sliders), `/doctor/practice-settings/booking` and the page of each
  rule `…/booking/mode|cancellation|notice|horizon` (U-102; `lib/paths` `doctorBookingRulePath`, `DOCTOR_BOOKING_RULES`) —
  words of `readDoctorPracticeSettingsAddress` (`{ section: 'booking', rule }`), in `DOCTOR_DASHBOARD_PAGES`; the hub
  keeps the capsule, a rule's page is pushed over the tabs below 744 (`isDoctorBookingRulePage`). Slice `ui/booking` (ONE
  hook `use-booking.svelte.ts`; the hub — `SwitchCard` «Δέχεστε ραντεβού online», on only when the doctor turned it on
  and nothing is missing, «Για να δέχεστε ραντεβού λείπει:» with a way on for the mobile and the hours, the four rules as
  rows with the offices that differ, «Κινητό» as the session's server mask (U-169) — and a rule's page in the shared
  `StepScreen` `menu`: `RadioRows` `strong` in words, a value outside the list its own row (D-W53-88.2), «Σε κάποιο
  ιατρείο διαφορετικά» a `Select` `label` per office with a schedule — 2+, or one that keeps a value of its own; never the
  horizon —, the note of the mode and of the cancellation (D-W53-88.4)). Facts `api/booking` (the doctor's rules of
  `GET /doctor/profile/base` under `profileBooking()`, the rules of each schedule of `GET /availability/availabilities`
  under `officeBookingRules()` (the hours' root), the readiness's mobile — `facts.loginPhone.verified`, never the blocker
  alone — and `NO_ENABLED_AVAILABILITY` under `bookingReadiness()` (the readiness's root); the writes: `PATCH` of the base
  with ONLY the field that changed, `PATCH` of a schedule with only its changed rule, `null` «Όπως παραπάνω»;
  `readDoctorBookingFailure`); rules `lib/booking` (pure: the words, the choices, the offices' line, what is missing, the
  save's writes) and `config` `DOCTOR_*_RANGE` / `DOCTOR_CANCELLATION_HOURS` / `DOCTOR_NOTICE_HOURS` /
  `DOCTOR_HORIZON_DAYS`. Nothing is written before «Αποθήκευση» (D-W53-87); then the hub with «Αποθηκεύτηκε.», and the
  rules, the hours, the readiness, the free hours of 70 / 72 and the public page are read again. Ways on: «Ώρες
  διαθεσιμότητας» opens 89 with `?from=booking` (`readDoctorBookingReturn`: the hours' «‹» below 950 and every page of
  their hub keep it), and «Κινητό» / «Επαλήθευση κινητού» the account's ONE mobile flow — «Προσωπικά στοιχεία» of 57 with
  `?back=doctor-booking` (`profile/lib/paths` `readProfileReturn`): its «Κινητό» opens open, its «‹» and the verified
  mobile lead back to 91 — composed by the screen (`accountPhone`, a module never imports another).
- The doctor's «Σύνδεση ημερολογίου» (wave 5.3, screen 92, card w53-w7; U-238, U-241, D-W53-100): the FOURTH section of
  «Ρυθμίσεις ιατρείου» (`lib/practice-settings`, the chain `link`, Lucide's — the Ionicons kit has none),
  `/doctor/practice-settings/calendar-sync` and the two pages of each connection `…/calendar-sync/google|microsoft/read|write`
  (U-102; `lib/paths` `doctorCalendarSyncChoicePath`, `DOCTOR_CALENDAR_SYNC_PROVIDERS` / `_PAGES`) — words of
  `readDoctorPracticeSettingsAddress` (`{ section: 'calendar-sync', choice }`, a provider alone a 404), in
  `DOCTOR_DASHBOARD_PAGES`; the hub keeps the capsule, a page of the choice is pushed over the tabs below 744
  (`isDoctorCalendarSyncChoicePage`). Slice `ui/calendar-sync` (two hooks, one per view: `use-calendar-sync.svelte.ts` the
  hub — a card per provider, «Σύνδεση» or the connected card with the account as the server masks it (U-169), the
  `contrast` `Switch` (`enable` / `disable`), the state's line, ONE note by the server's codes (D-W53-100.5),
  «Ποια ημερολόγια ελέγχουμε» / «Πού γράφουμε τα ραντεβού» rows, «Συγχρονισμός τώρα» (queued: the state read again a few
  seconds later) and «Αποσύνδεση» (`ActionDialog`), «Τι ακριβώς» (`ActionDialog`, D-33) —, `use-calendar-choice.svelte.ts`
  a page in the shared `StepScreen` `menu`: `CheckRows` with the calendar written to ticked and locked, `RadioRows`
  `strong` with only those we may write to). Facts `api/calendar-sync` (`GET /calendar-sync/connection` under
  `calendarSyncState()`, the calendars of a provider under `calendarSyncCalendars(provider)` — both under
  `calendarSync()`; the module answers its own refusals with `200` and the code in `message`, read through the shared
  `httpSessionEnvelope` against closed lists; the selection's `PATCH` with ONLY refs of 32 hex), rules `lib/calendar-sync`
  (pure: the card's state and line, the names, the note, the message of a return, the saves of the two pages) and
  `config` `DOCTOR_CALENDAR_*`. «Σύνδεση» (D-W53-100.3): the server's `init` with `redirectUrl` = the hub's absolute
  address on the web's origin, then the WHOLE page leaves (`window.location.assign`, only an `https` address of the
  provider's own consent host — `DOCTOR_CALENDAR_CONSENT_HOSTS`); the provider's `302` comes back to the hub with
  `?code=&provider=`, which the route reads against closed lists (`readDoctorCalendarSyncReturn`, the hub alone) and the
  page keeps as its message while it takes the words out of the address (`goto` with `replace: true`); nothing is
  turned on by the page (the server does it after the consent, D-W53-98.2 / 98.2α). Every write reads again the state,
  the calendars, 90's busy times (`calendarBusyAll()`), the readiness and the free hours of 70 / 72. The doctor's
  notification «Ο συγχρονισμός σταμάτησε» (`CALENDAR_CONNECTION`) opens the hub (`notifications` `NotificationTarget`
  `calendar-sync`, without the connection's id, D-W53-100.8).
- The doctor's «Ειδοποιήσεις και SMS» (wave 5.3, screen 93, card w53-w8; U-239, D-W53-104): the SIXTH section of
  «Ρυθμίσεις ιατρείου» (`lib/practice-settings`, the phone `phone-portrait-outline`), `/doctor/practice-settings/notifications`
  and «Ιστορικό SMS» `…/notifications/history` (U-102; `lib/paths` `doctorNotificationSettingsPath`, `doctorSmsHistoryPath`)
  — words of `readDoctorPracticeSettingsAddress` (`{ section: 'notifications', page }`), in `DOCTOR_DASHBOARD_PAGES`; the
  page keeps the capsule, the history is pushed over the tabs below 744 (`isDoctorSmsHistoryPage`). Two parts:
  «Οι ειδοποιήσεις σας» are the doctor's OWN side of the account's centre as screen 59's rows and window — the
  `notifications` module's settings with `side="doctor"` (`buildDoctorNotificationRows`: the `DOCTOR` section alone, its
  six kinds in `config/groups` `doctorNotificationCategories`, «SMS σε εσάς» and its notes, «Εντάξει», «Αποθηκεύτηκε.» at
  each kept press; the same read, the same one-cell writes and the same cache key as 59), handed in by the SCREEN as a
  snippet (`notifications` of the practice settings' page: a module never imports another, the bell of 76's way); «SMS
  προς τους ασθενείς σας» is the slice `ui/notifications` (`use-sms.svelte.ts`: the four switches as `SwitchCard`
  `look="row"`, the reminder as `CheckRows` of ONLY the server's `reminderOffsetOptionsHours`, each press ONE field of
  `PUT /notification/settings/me` at once, held in place while out — the 59's D-W45-24 — then the answer, a refusal back
  with the page's words; `use-sms-history.svelte.ts`: the ledger page after page and the packages). Facts `api/sms`
  (72's two reads kept as they were; `smsSwitches()`, `smsAccount()`, `smsLedger()` beside them; field by field against
  closed lists: the kinds of a line, its status, a mask of `***` and digits, never a reason, U-169), rules `lib/sms`
  (pure: the balance «R από T μονάδες, έως Δ», the reminder's rows, the history's months of Athens with a package only
  inside what was read) and `config` `DOCTOR_SMS_LEDGER_LIMIT`. «γράψτε μας» leads to the Help Centre's contact
  (`doctorHelpContactHash`). The gear of the doctor's notifications (screen 75) opens this page (D-W53-104.1).
- The doctor's «Λογαριασμός γιατρού» (wave 5.3, screen 94, card w53-w9; U-240, D-W53-108): the SEVENTH and last section
  of «Ρυθμίσεις ιατρείου» (`lib/practice-settings`, the case `medkit-outline`), `/doctor/practice-settings/account` and its
  three pages `…/account/licences|email|insurance` (U-102; `lib/paths` `doctorAccountPath`, `doctorAccountPagePath`) — words
  of `readDoctorPracticeSettingsAddress` (`{ section: 'account', page }`), in `DOCTOR_DASHBOARD_PAGES`; the hub keeps the
  capsule, the pages are pushed over the tabs below 744 (`isDoctorAccountPage`). Slice `ui/account`: the hub (the licence's
  box from `/me/dashboard` and `/me/licences`, «Οι άδειές σας», «Υπηρεσίες eDoctor» with «Θέλω να ενεργοποιηθεί» ⇒
  `POST onboarding/activation-intent` with `wantsPayments: true` (the other two as read; D-W53-108.11 — the team's line
  then comes from the server's `activationIntent.wantsPayments`, never `payments-interest`), «Στοιχεία»), «Οι άδειές σας», «Email επικοινωνίας» (`use-contact-email.svelte.ts`:
  the address's step and the code's — the code's at once while `contactEmail.pending`; `{ notificationEmail }`, `{}` again,
  the code ALONE `{ code }` (D-W53-107.12), «Άκυρο» `DELETE …/pending`; only the server's masks, U-169) and «Ασφάλιση αστικής
  ευθύνης» (`use-insurance.svelte.ts`: the registration's cards; an end not before today nor past ten years; the contract
  only a PDF of at most 10 MB whose bytes begin `%PDF-`, read with `readAsDataUri`; «Αποθήκευση» first
  `POST onboarding/liability` when the insurance changed, then `PUT` / `DELETE` of the contract). Facts `api/account`
  (`account()` root of the cache: `accountView()`, `accountLicences()`; field by field against closed lists — the four
  states of a licence, `REJECTED` no row, `DOCTOR | TEAM`, an address only as a mask), rules `lib/account` (pure) and
  `config` (`DOCTOR_LIABILITY_*`, `DOCTOR_CONTACT_EMAIL_*`). «Όροι για γιατρούς» opens the legal page of the doctors' terms
  (the announced edition with `?edition=upcoming`); the slice `ui/terms-accept` — composed at the END of that legal page by
  its SCREEN (`LegalDocument` `after`) — shows «Αποδέχομαι» only to a doctor of the dashboard whose version in force is not
  accepted, on its own text (Ε-Β19-4), ⇒ `POST /doctor/profile/terms/accept` and back to the hub. The licence's notice of
  «Σήμερα» has the button «Λογαριασμός γιατρού», and the doctor's notifications (screen 75) open the hub for a licence
  (`NotificationTarget` `doctor-account`) and the insurance for its two reminders (`doctor-insurance`, the inbox facts'
  `topic`), never with an id (D-W53-108.8). The registration (41) takes the same bounds of the end (`min` today, the two
  422s in the field's words, D-W53-108.9). 🔴 Wave 6.1 · screen 95 (D-W61-1A / 1B): the till's licence alone reaches the
  same address from his «Μενού» (`lib/menu` row `account`, the first of his own three groups) and reads the section ALONE —
  no list of the practice's sections, no `SplitView` (`ui/practice-settings` `accountAlone`): below 950 its own page with
  «‹» to `/doctor/menu`, from 950 in the middle of the page's frame at the right column's width; «Αποδοχή όρων» reads for
  him too (`standing.canEnterDoctorMode`). The frame's gate (`lib/till-only` `DOCTOR_TILL_ONLY_PAGES`) sends him from every
  other page of the doctor to `/doctor/menu`.
- The till (`src/modules/till`, wave 6.1, D-W61-03 / 2G; screens 98 «Ρυθμίσεις ταμείου» + 99 «Στοιχεία επιχείρησης», card
  w61-w2): every `erp-*` read and write of the web — `api/{keys,issuer,services-vat,readiness,failure}` (ONE root `['till']`,
  every read `personalQueryMeta`; the issuer's `GET` answers `data: null` while there is none, the first time), `lib/{settings,
business,licence}` (the register IN GROUPS and the dot of a section whose step the readiness lacks; the form's rules and
  its save plan; the note of an ended licence), `config` (the server's bounds), `ui/{settings,business,licence-note}`. It
  imports no other module and none imports it: the paths (`/doctor/till-settings[/business]`, `readDoctorTillSettingsAddress`),
  the gate (a page of the till without its licence ⇒ the doctor's home), the row of «Μενού» / ☰ (`lib/menu` `till-settings`,
  with `standing.hasTill`) and `DOCTOR_TILL_ONLY_PAGES` stay in `doctor-dashboard`; the screen `screens/doctor/till-settings/
[...path]` composes the two (the addresses, the profile's values of the first time — the card's name and specialty, the
  main office's phone — and the doctor's readiness made old by a write). The pattern of «Ρυθμίσεις ιατρείου» (`SplitView
widths="menu" centred`, the first section beside the list from 950); an ended licence (`standing.tillReadOnly`) shows
  everything, changes nothing (no bar, fields `readonly`, `RadioRows` `disabled`), the note on top. In the
  `drafts-privacy` scope, module, screen and route. 🔴 Screen 100 «Έδρα και ιατρεία» (card w61-w3, D-W61-38 … 3F): `api/branches`
  (the tills of the offices and the seat that waits, `GET /erp-issuer/branches|headquarters`; «Προσθήκη ταμείου» `POST`
  with its series, a change `PATCH`, «Ορισμός ως έδρα» `PATCH { isHq: true }`, «Αφαίρεση ταμείου» `DELETE`, «Ορισμός έδρας»
  `relocate`), `api/failure` `readTillBranchFailure` (the 409's codes read as the PREFIX of the server's words:
  `ISSUER_BRANCH_CODE_TAKEN` under the number, `ISSUER_BRANCH_IS_HQ`, `ISSUER_BRANCH_CHECKOUT_IN_PROGRESS`; «already
  exists», «no issuer», 404, then the till's own), `lib/offices` (the ONE join of the doctor's offices with their tills,
  the card's third line, the next number, the form's rules and save plan) and `ui/offices` (the list or — one office — its
  form at once, its section's address replaced by the office's own so the frame pushes the form; the two windows of U-255
  in `ActionDialog`; the waiting seat's note). The offices are the doctor's: the screen reads them (`DD/api/offices`
  cards, the open office's phone while it has no till) and hands them in, and draws screen 86's OWN card
  (`DD/ui/offices` `DoctorOfficeCardView`, with `badge` «Έδρα» and `detail` the till's line) through a snippet; for the
  till's licence alone it composes `DD/ui/new-office` under `/doctor/till-settings/offices/new[…]` and
  `…/offices/<id>/address[…]`, back to screen 100 at its end (anyone else on such an address goes to the section).
  🔴 Screen 101 «Σύνδεση με τον πάροχο» (card w61-w4, D-W61-40 … 4M): `api/provider` (`…/esp-settings`: the account,
  `POST` / `PATCH` proved live by the server, `verify` and `DELETE` with the body `{}`) and `api/registry`
  (`…/gsis-settings`, the same four), each answering MASKED names and `has…` only; `api/issuer` the lookup of the doctor's
  own tax number (`…/issuer/actions/registry-lookup`, a closed outcome) and `registryTaxOffice`; `api/failure`
  `readTillLiveFailure` (`ESP_` / `GSIS_CREDENTIALS_INVALID` 422, `PROVIDER_` / `REGISTRY_UNAVAILABLE` 502 as the prefix of
  the words, half an API user). `lib/provider` holds the page's rules (three states, {πότε} on the platform's clock, when
  the button lights, what each write sends — only what was typed, never the mask); `ui/provider` the page of the state
  and its two forms on addresses of their own (`/doctor/till-settings/provider[/connection|/registry]`, the forms pushed
  over the tabs below 744). 🔴 U-168: the secrets live in the forms' runes alone and are written by a plain call — never
  a TanStack mutation, whose cache keeps its variables. Screen 99 gains «Συμπλήρωση από το μητρώο» (the registry's
  read, the lookup), screen 100 the first till's tax office from the registry (D-W61-4L).
  🔴 Screen 102 «Σειρές παραστατικών» (card w61-w5, D-W61-59 … 5F): `api/series` (the series of ONE office,
  `GET /erp-document-series/document-series?financialBranchId[&archived=true]`, with `nextNumber`, `busy`, the flags AS
  THEY HOLD and the last document; `start` and `restore` with the body `{}`, `bootstrap-defaults` with the office; which
  offices of a till have none — 98's dot), `api/failure` `readTillSeriesFailure` (`SERIES_START_CREDIT`,
  `SERIES_ARCHIVED`, `SERIES_START_TAKEN`, `SERIES_NAME_TAKEN` as the prefix of the words, 404, then the till's own),
  `lib/series` (the three groups from the server's `isRetail` / `isInvoice` / `isCredit`, the tags — «Προεπιλογή» only with
  two of a type —, the lines, the whole date on Greece's calendar, the office shown) and `ui/series` (each row the link of
  its page, «+ Νέα σειρά» since screen 103; the start series' window, «Αρχειοθετημένες (ν)» with «Επαναφορά»,
  «Δημιουργία βασικών σειρών», an office without a till). The offices are the doctor's: the screen hands them in (the
  same read as screen 100's) with the office its search names (`?office=<id>`, `DD/lib/paths`
  `doctorTillSeriesOfficeSearch` / `readDoctorTillSeriesOffice`); the box «Ιατρείο» is the shared `ChoicePicker`, the
  one screen 89 draws (D-W61-5A).
  🔴 Screen 103 «Η σειρά» (card w61-w6, D-W61-69 … 6H): `api/series` grows ONE series (`GET …/{id}` with `issuedCount`,
  `isOnlyOfKind` and `afterRemoval`, the server's rule of what follows a removal — never ours), the next free names
  (`new-names`), `POST` / `PATCH` (ONE «Όνομα σειράς» sent as `series` and `abbreviation`, only what changed), `DELETE`
  and `archive` with `{}`, the tax rules (`GET …/taxes`, `PUT …/taxes/{category}` whole) and the server's catalogue of
  the two taxes (its words, its order, none chosen for the doctor); keys `seriesOne` / `seriesTaxes` / `seriesNames` under
  `series()` (a write makes them old with the lists) and `taxCatalogue` apart. `api/failure` `readTillSeriesFailure` reads
  the page's codes too (`SERIES_LOCKED`, `SERIES_BUSY`, `SERIES_HAS_DOCUMENTS`, `SERIES_DEFAULT_TAKEN`, the kind's and
  the office's locks, a tax's code and threshold). `lib/series-form` holds the page's rules (the six kinds and their one
  name each, what a field keeps, a taken name, ONLY what changed, the window's words from the server's facts, a tax's line
  and plan); `ui/series` dispatches by the page under the section — `components/hub` (102), `create`, `detail` (+ `confirm`,
  U-255) and `tax`, each its hook. The addresses are the doctor's paths (`DD/lib/paths` `doctorTillNewSeriesPath`,
  `doctorTillSeriesPagePath`, `doctorTillSeriesTaxPath`; the route's closed list reads `series/new`, `series/<id>`,
  `series/<id>/taxes/withholding|fee`, anything else a 404), handed in resolved by the screen.
  🔴 Screen 104 «Είδη και τιμές» (card w61-w7, D-W61-77 … 7E): the fifth section of the register, under «Σειρές
  παραστατικών» in the second group (the price tag, no dot). `api/items` reads EVERY page of the doctor's items
  (`GET /erp-item/items`, 100 a page, at most 20 pages — the page searches them in the browser, §20.3), his archived ones
  (`archived=true`), the services of his profile without an item (`…/services-without-item`, never for the till's
  licence alone, D-W61-7E), and writes `restore` and `seed-defaults` with `{}`; keys under `items()` (one write makes
  them all old, with the till's readiness). `api/failure` `readTillItemsFailure` (404 `gone`, then the till's own).
  `lib/items` holds the page's rules — the filter (the server's «προϊόν» with the goods), the search (`foldSearchText`,
  cut at the server's 200), the two groups, the VAT («Χωρίς ΦΠΑ (άρθρο 22)» only for the rate 0 with the exemption 7),
  what the profile says (U-260.4: the same name folded — «υπηρεσία του προφίλ» —, or «στο προφίλ «…»»), the final price
  with two decimals (`tillAmountText`, D-W61-0A) or «Τιμή στην απόδειξη». `ui/items` is the section (`page`) with its
  list, rows and «Αρχειοθετημένα» (`components`). The items are the doctor's, not an office's: the screen hands in
  nothing but the addresses. Address `…/till-settings/items` (`DD/lib/paths`, the route's closed list).
  🔴 Screen 105 «Το είδος» (card w61-w8, D-W61-87 … 8E): «Νέο είδος» (`…/items/new`) and one item (`…/items/<id>`) under
  the section (`DD/lib/paths` `doctorTillNewItemPath`, `doctorTillItemPagePath`; the closed list reads `items/new` and a
  server id, anything else a 404), handed in resolved by the screen; the rows of 104 are their links with «›» and
  «+ Νέο είδος» stands over the search and in the empty list (D-W61-88; «Από τις υπηρεσίες μου» comes with 106).
  `api/items` reads one item (`GET …/{id}`), the services of the profile with their active items (`…/profile-services`,
  never for the till's licence alone, D-W61-8C), the VAT a new item is born with and the issuer's scheme (`…/defaults`
  with `issuerVatCategory`, a key of its own under `items()`, so «ΦΠΑ στις υπηρεσίες σας»'s facts stay as they were) and
  the server's catalogues (`…/reference-data`: the 31 reasons, the reduced rates; read once), and writes `POST`, `PATCH`
  (only what changed, `doctorServiceId` to tie, move or untie) and `DELETE {}` (always an archive); `api/failure`
  `readTillItemFormFailure` (`ITEM_SERVICE_NOT_FOUND`, `ITEM_LINK_REQUIRES_SERVICE`, `ITEM_VAT_IN_EXEMPT_REGIME` by their
  prefix). `lib/item-form` holds the form's rules (born VAT, the schemes, the problems, the plan of a save, the words);
  `ui/items` dispatches the section (`components/hub`) or the form (`components/form`, its rows `pick-row`, its archive
  `confirm`, its hook `use-item`). 🔴 D-W61-8E: with no item, under «Απαλλαγή από ΦΠΑ σε όλα» and services with VAT, no
  «Έτοιμα είδη» and the empty list's words cut.
- The doctor's «Ημερολόγιο» (wave 5.3, screen 90, card w53-w5; U-236, D-W53-81 … 85): the doctor's SECOND tab (U-186.2:
  Σήμερα · Ημερολόγιο · Μηνύματα [· Μενού]; `DoctorFrameLink` `calendar`, `isDoctorCalendarTab`), ONE route
  `routes/doctor/(dashboard)/calendar/[...path]` mirrored by `screens/doctor/calendar/[...path]` — a closed list
  (`lib/paths` `readDoctorCalendarAddress`, in `DOCTOR_DASHBOARD_PAGES`): `/doctor/calendar` with its state in the search
  (`?view=week|day`, `?date=YYYY-MM-DD`, `?office=<id>`: `readDoctorCalendarState`, written in place by the screen,
  `goto` with `replace`), and INSIDE the tab what it opens — 68 at `/<id>` (`DoctorAppointment` `solo`: «‹» at every
  width), its steps 69 / 70 / 71 at `/<id>/<step>` and 72 at `/new` (`DoctorNew` `from="calendar"` with the day:
  `date`), each alone in the middle; the steps and 72 are pushed over the tabs below 744 (`isDoctorCalendarPushedPage`).
  The external link `/doctor/appointments/<id>` still opens 68 inside «Σήμερα» (D-W51-35). Slice `ui/calendar` (ONE hook
  `use-calendar.svelte.ts`: the server's clock, the range of the view, its reads; the page with the month — cells with
  hours and surnames and the day beside it from 950, dots and the day under it below —, the week — seven columns from
  950 (`components/time-grid.svelte`, columns `h-calendar-week` / `h-calendar-day` of the grid's `--calendar-hours`, an
  appointment as high as its length, 24 at least — D-W53-85.1 / 85.2), a list below —, the day — one column —, and
  «Ιατρεία» in the shared `ActionDialog`, only with two offices with hours or more (D-W53-85.5); the width from 950 read
  with `MediaQuery`, the practice settings' way). A day names the office chosen, else each with hours or with an
  appointment the view reads (`lib/calendar` `pickDoctorCalendarOffices`, the application's rule, D-W53-85.6: the facts of
  an appointment carry its `officeId`), «Χωρίς ώρες» for one without hours; its «Αλλαγή» opens that office's hours, not
  one day (D-W53-85.7); the week's grid leaves `pt-2` under the days' heads for its first hour (D-W53-85.8). Facts `api/calendar` (the days
  of a range in ONE read `GET /availability/calendar-days`, the busy times `GET /calendar-sync/busy-windows`, field by
  field) and `api/appointments` `doctorCalendarAppointmentsQuery` (the window drawn whole, `as=doctor`), all under the
  `calendar()` key — itself under `appointments()`, so every write of an appointment reads it again, and the hours'
  writes (89) invalidate it; rules `lib/calendar` (pure: the grid, the instants on Athens' clock, the titles — the week
  as `Intl`'s range —, the cells, the lines, the rows, the columns' shares). «Ώρες» and «Αλλαγή» open 89 with
  `?from=calendar` and the calendar's state (`readDoctorCalendarReturn`): the hours' «‹» below 950, and a day's «Μία
  ημέρα» opened by «Αλλαγή» after «Αποθήκευση» / «Άκυρο», go back to the calendar on that day. Every page the hub opens
  then (a weekday, «Μία ημέρα», «Διακοπές», the step, the period) keeps it with `&back=hours` (`hub`, D-W53-85.9): its
  «Αποθήκευση» / «Άκυρο» / «‹» lead to the hub, the calendar kept, so the hub's «‹» still leads to the calendar.
- The doctor's «Υπηρεσίες και τιμές» (wave 5.2, screen 83, card w52-w7; U-212, U-214, U-217.3, D-W52-81 … 83):
  `/doctor/profile/services` (`lib/paths` `doctorProfileServicesPath`) and three pages of their own under it (U-102:
  never a window) — ONE service `…/services/<id>` (`doctorProfileServicePath`), «Νέα υπηρεσία» `…/services/new`
  (`doctorProfileNewServicePath`, the catalogue of the specialty) and a new one `…/services/new/<serviceId>`
  (`doctorProfileNewServiceItemPath`) — words of `readDoctorProfileAddress` (`{ section: 'services', page }`), in
  `DOCTOR_DASHBOARD_PAGES`; only the three pages are pushed over the tabs below 744 (`isDoctorServicePage`). Since this
  card every row of 77 is a link and the rail holds all six glyphs. Three slices: `ui/services` (the list in the
  doctor's order, each row a link that is also the handle of the order — dragged with the pointer, a finger holding
  first, or moved with ↑ / ↓ — ONE `PUT …/order` when let go, optimistic, put back on a refusal), `ui/catalogue` (READS:
  the catalogue without what the doctor offers) and `ui/service` (the shared `StepScreen`, `TextField`, `RadioRows`,
  `NoteField`: price, length, the doctor's own texts with the button of U-214, years; «Διαγραφή υπηρεσίας» in an
  `ActionDialog`, never on the last one). Their facts: `api/services` (list, catalogue with `owned`, create, change,
  delete, order, the refusals); their rules: `lib/services` (pure) and `config` `DOCTOR_SERVICE_*`, the server's own;
  the lengths are `$shared/lib/visit-length` (`tests/architecture/service-rules.test.ts`).
- 🔴 D-W52-75α (screen 52 «Αλλαγή ώρας» of the patient): the hours of a move are the APPOINTMENT's own — the
  appointments module's `api/reschedule` (`GET /appointment/appointments/<id>/reschedule-slots`, four weeks of seven
  days), composed in `screens/appointments/[...path]/hooks/use-time.svelte.ts` into the profile's picker — never the
  public hours of one service (`resolveRescheduleServiceId` stays as the module's rule, U-30.2).
- The doctor's «Γλώσσες και κοινωνικά δίκτυα» (wave 5.2, screen 82, card w52-w6; U-211, D-W52-69 / 70):
  `/doctor/profile/languages` (`lib/paths` `doctorProfileLanguagesPath`) and two pages of their own under it (U-102:
  never a window) — the choice of the languages `…/languages/spoken` (`doctorProfileSpokenLanguagesPath`) and the four
  links `…/languages/networks` (`doctorProfileNetworksPath`) — words of `readDoctorProfileAddress`
  (`{ section: 'languages', page }`), in `DOCTOR_DASHBOARD_PAGES`; only the two pages are pushed over the tabs below 744
  (`isDoctorLanguagesStepPage`). Three slices: `ui/languages` (READS: two rows, «Γλώσσες που μιλάτε» and «Κοινωνικά
  δίκτυα», each a link to its page; a kept link is WRITTEN short, never an address), `ui/spoken-languages` (the shared
  `StepScreen`, `SearchField` and `CheckRows`: the search, «Οι γλώσσες σας» over «Όλες οι γλώσσες» — with words ONE
  list of what they find (D-W52-69α) — ten at most, the
  limit's sentence in `barNote`) and `ui/networks` (the shared `StepScreen` and `TextField` on `createForm`: the four
  fields, the rule said under each). Their facts: `api/languages` (the catalogue, the doctor's languages, ONE
  `PUT { codes }`, the refusals) and `api/links` (the four links of `GET` / `PATCH /doctor/profile/base`, nothing else
  of it, and the per-field codes `DOCTOR_<FIELD>_LINK_<REASON>`); their rules: `lib/languages` and `lib/links` (pure;
  the check of a link is the server's `DoctorSocialLinkPolicy`, applied before the save) and `config`
  `DOCTOR_SPEAK_LANGUAGE_*` / `DOCTOR_LINK_*`, the server's own (`tests/architecture/language-rules.test.ts`).
- The doctor's «Όνομα και περιγραφή» (wave 5.2, screen 79, card w52-w3; D-W52-47 … 50): `/doctor/profile/about`
  (`lib/paths` `doctorProfileAboutPath`; `about` in `readDoctorProfileAddress`, nothing under it), the slice
  `ui/about` — READ ONLY, placed as the photos' page (beside the list from 950, a page of its own below it, the capsule
  kept). Its facts are `api/profile` `doctorMyProfileTextQuery` (`GET /doctor/profile/translations/el`: the name and the
  description) and `sections.about.nameLocked` of «Το προφίλ μου». 🔴 The description is drawn by the PUBLIC page's own
  reader — `doctor/api/profile` `extractParagraphs`, what `mapDoctorProfile` draws the patients' page with — handed in
  by the screen as `readDescription` (`screens/doctor/profile/[...path]/hooks/use-screen`): a module never imports
  another. Its paragraphs are text nodes, never HTML. The lock of the name reaches «Προσωπικά στοιχεία» (58) through the
  shared `DoctorStanding.nameLocked` (the `profile` module knows no doctor module): `profile/lib/personal`
  `buildPersonalRows(…, { nameLocked })` gives «Ονοματεπώνυμο» its `lockedNote`, the shared `EditableRow` draws it
  without a link; the server's own refusal (`409 DOCTOR_NAME_LOCKED`) is read where the call is owned
  (`appointments/api/patient` `readBookingProfileFailure` ⇒ `name-locked`) and says the same words.
- The patient's facts and rules (wave 4.0, P-W4 §4.7, card W4-3) in the same module: `api/appointment` (+ the list's
  infinite read `appointmentListQuery`, the ONE scan of the upcoming `upcomingScanQuery` (D-W4-21), the change
  `changeAppointment` and `cancelAppointment` with `readAppointmentChangeFailure`, `storeAppointmentDetail`; the facts
  carry the office's snapshot with its languages, the relative's relationship and gender, the lines, how it ended and
  the trail — 🔴 never `canceledLate` (U-137.5); P-B4 §13.1's new fields are read since W4-9, see screen 54's
  paragraph below),
  `api/rating` (the invitation, the submit, the person's own review), `api/relatives` (+ list, change, delete); `lib/`
  `when` (the hours on the office's clock), `status` (the patient's pill, `canAmendAppointment`), `list`, `detail`,
  `change`, `cancel`, `rating` (the server's grade), `relatives/{words,form,upcoming}` (🔴 U-139.5's ONE helper,
  D-W4-22); `config/` the limits, the patient's cancel reasons and the rating's aspects and weights, read against the
  backend by `tests/architecture/appointment-rules.test.ts`. The doctor of an appointment is the doctor module's
  `doctorPublicProfileQuery(doctorId, lang)` (D-W4-29: personal, a key of its own), composed by the screen; «Πώς
  λειτουργούν οι κριτικές» is `doctor/lib/detail` `buildDoctorReviewHowBlocks` (D-W4-24).
- 🔴 The rules of the patient's pages live in the module, not in a screen's page (contract «Screens compose»; review
  w4-arch-frontend L-1, card w4-w9): `ui/list/hooks/use-pages` `useAppointmentsPages({ page: 'appointments', address })`
  for screens 50–53 and `({ page: 'rating', invitationId })` for screen 54 — who reads, the read of the appointment on
  the right (and of the invitation), the list's tab, when the list is read, 🔴 U-139.1 `paneEmpty`, `paneKey`, the
  doctors to read (`doctorIds`), the page's memory (`doneOf`, `justCanceled`; let go when another appointment opens or
  the pages are left), `signIn` / `retry`. A screen's page calls it once and joins the OTHER modules to it (doctor,
  messages), nothing else; what is the screen's own stays in its `hooks/` (`use-screen`: the addresses; `use-time`: the
  picker of «Αλλαγή ώρας», started again by `paneKey`). The forms of screens 52 (note), 53 and 54 are the shared
  `createForm` with `form.field(name)` (L-2, `state-management.md`).
- A module's link is an address the SCREEN already resolved (`links.*`, `href`): a module knows no route, so its
  `<a href>` and its `goto` carry `eslint-disable … svelte/no-navigation-without-resolve` with that one reason (the
  booking's, the messages' and the appointments' way) — never a path built inside a module.
- `createQueries` is read through `combine` as ONE object with a constant key, never as the library's array (🔴 Σ1,
  live check of wave 4.0: `@tanstack/svelte-query` 6.1.27 throws «'deleteProperty' on proxy» when the array shrinks by
  two or more at once): `doctor/ui/public-profiles` `{ byId }`, `doctor/ui/availability-picker` `use-office-slots`
  `{ reads }` — the only two readers.
- Screens 50 + 51 (wave 4.0, card W4-4): ONE page for `/appointments` and `/appointments/<id>` — `ui/list` (its page is
  the `SplitView`: the column with the title, the tabs as links that keep the tab in the address, the groups and the
  cards, the states; from 950 the first appointment opens beside it with `replace`; 🔴 U-139.1: ONE column in the
  middle while nothing stands on the right; `useAppointmentsList` the infinite read), `ui/detail` (the 51: head,
  notices, «Πώς ήταν η επίσκεψη;», the card with its «Αλλαγή» links, the doctor's terms, the rows of actions, the cancel
  link, its own states; `useAppointmentDetail`, a `404` and a `403` alike; the place of «Η κριτική σας» is a snippet
  the screen fills), `ui/status-pill` (the one pill of 31, 50, 51), `ui/change-screen` (the «Αλλαγή» link of the
  booking's card and of the 51), `ui/memory` (D-W4-33: what was just saved, in the page's memory and never in the
  address, provided by the module's root host `BookingDraftHost`), `lib/calendar` (🔴 D-W4-31: the `.ics` the browser
  writes, byte for byte the email's — `tests/architecture/calendar-golden.test.ts` runs it on the backend's golden
  vectors — `PUBLISH`, `SEQUENCE:0`, `DTSTAMP` the appointment's `updatedAt`, never a note or a relative's name). The
  screen `screens/appointments/[...path]` composes what a module may not import: the doctors (the doctor module's
  `ui/public-profiles` `useDoctorPublicProfiles`, one public profile per different doctor, shared with screen 54),
  «Μήνυμα στον γιατρό» (the messages' `useContactDoctor` + `ContactDialog`), «Η κριτική σας» (below), the addresses
  (`lib/paths` `buildAppointmentsLinks`, ONE set for screens 50–54, through the screen's `href`); the list is read where it shows (on its own address, and from 950 beside an appointment once that one has
  told its tab; until then its wait, never «no appointments»; an appointment's address from 950 is two columns from the
  first paint — the list's wait and the 51's, the shot `w-loading-1440` — one column only once the right has nothing).
  From 950, once shown, the list stays — its cards, scroll and focus, on the tab it last showed — while the next
  appointment is read (P-W4 §3.6), its cards open in place
  (`data-sveltekit-noscroll` / `-keepfocus`), and the first opens in the same paint as the cards (the 51's wait on the
  right, `pane({ opening })`). An appointment's tab is its own (`appointmentTabOf`), never the address's.
- Screens 52 + 53 (wave 4.0, card W4-5 / W4-6; 🔴 U-102 / U-136 / U-137: screens, never windows): the steps of
  `/appointments/<id>/{time,for-whom,relative,note,cancel}` stand in the 51's place — a page of their own below 950,
  the right column beside the list from 950 (U-136.2) — once a member's appointment is read (its states stay the
  51's). `ui/change` (52: its entry `page/index.svelte` picks the screen the address names — `time`, `for-whom`,
  `relative`, `note`, also exported one by one; `useAppointmentChange` the ONE `PATCH` and what follows it) and
  `ui/cancel` (53) stand on
  `ui/change-screen` — the booking's «Αλλαγή» pieces moved there with `mv` (P-W4 Σ-27: `ChangeFrame` with its
  `placement` `page` (the booking, unchanged) / `pane` (a `<section>` in the appointments' `<main>`), `RoundLink`,
  `ChoiceList`, `FirstVisit`, `NoteField` with its `maxLength` and `height` (`note` 104, `short` 96 for the 53), `RadioRows`, `ChangeLink`, the box «Το ραντεβού σας»
  `ChangeContext`, and `useAppointmentSteps`: open one step on, leave the steps that were opened, once) — and on
  `ui/relative-form` (the booking's «Νέος συγγενής» moved with `mv`, ONE form for the booking and the 52; each caller
  says where it goes back and what follows a save; 🔴 D-W45-14, wave 4.5: a relative's ΑΜΚΑ / ΑΦΜ are known only by
  the server's masks — `RelativeFacts.amkaMasked` / `afmMasked` — so on a relative on file the two fields open EMPTY
  with the mask as their hint («Έχει δοθεί: …»), an empty field is left untouched, a number typed travels, and
  «Αφαίρεση» marks it to go as `null` with the form's one save: `lib/relatives/form` `toRelativeUpdate(…, removed)`). The screen composes the doctor module's picker on the
  appointment's ONE office (`hooks/use-time`: the profile's slot reads, its own hour and the taken ones left out) and
  the auth module's rule for a mobile. Each screen gives way to the appointment when it may not open (the hour without
  `canReschedule`, the person and the note outside pending / booked, the cancel of a closed visit; the deadline that
  passed is screen 53's own view).
- Screen 54 and «Η κριτική σας» (wave 4.0, cards W4-7 / W4-9 = w4-w6; 🔴 U-102 / U-138: a screen, never a window):
  `/ratings/<invitationId>` IS the form (U-138.3, the email's link) — `screens/ratings/[invitationId]` composes the
  same `ui/list` page as the appointments (`open`: its right column is the form's whatever the address says;
  `autoOpen={false}`: the list never opens another appointment there), so below 950 the form is its own page and from
  950 the right column beside the visit's «Ιστορικό», the visit selected; two columns from the first paint, one only
  for a guest or with nothing on the right (a refusal, a failure) beside a list with nothing either (U-139.1). The list
  is read from 950 once the visit has told its tab (D-103). `ui/rating` (its page: the states — the wait, a guest's
  «Σύνδεση» with the sign-in over the form once, «Η πρόσκληση δεν είναι διαθέσιμη», a failure, a blocker with one way
  back — and the form on `ChangeFrame` (`bar={false}` for the states with nothing to save): «Η επίσκεψή σας»
  (`buildAppointmentContext`), the five aspects on the shared `StarInput`, «Βαθμός κριτικής» (`lib/rating` `gradeOf`, the
  server's formula), the words (`clampRatingComment`, 2000 UTF-16 units, no `<` `>`), the preview, the four lines
  (`ratingThenLines`), «Πώς λειτουργούν οι κριτικές» (D-W4-24: the profile's `InfoDialog`, information — the one window
  the slice imports) and «Πολιτική κριτικών»; ONE submit; D-W4-23: an invitation already answered puts its visit in the
  address's place; `useRatingInvitation` the read (`403` / `404` alike); `OwnReview` + `useOwnReview` the 51's card).
  The screen composes what is the doctor's: the name the review carries — the server's `patientName` / `patientInitial`
  (D-W4-26) written by the profile's `reviewAuthorName` — and the preview, the profile's own list card
  (`buildDoctorReviewListCard`, D-W4-25: «Σήμερα»); the appointments' screen composes «Η κριτική σας» on the 51 by the
  `ratingId` the appointment names (P-B4 §13.3.5), never a list of reviews per appointment, with the doctor's reviews at
  this one (`doctorDetailsPath(…, 'reviews', { focus })`) and the review policy. The facts (W4-9): `ratingInvitation`
  and `ratingId` on every appointment, the three of `actions` (`cancellationDeadline`, `rescheduleDenial`,
  `reschedulesLeft`) on one, each read only as what the contract names (D-118: anything else is `null`).
- Wire ⇒ facts (W-4, the one statement of this rule; `shared.md` «Shared API Client» points here): only `api/` of
  these two modules imports `$shared/lib/api-client` (or any path under it, as
  `…/wire-types`: the guard `tests/architecture/import-boundaries.test.ts` reads both); their `lib/`, `ui/`, screens and
  routes meet facts and the bodies `api/` names (`AppointmentCreateRequest`, `DoctorOnboardingOfficeInput` …), each a
  narrowing of the generated body, so a body the contract does not take does not compile. A read's endpoint answers
  its view only to the `queryFn` of its `queries.ts`, which maps it (`getBookingPatient`, `getAppointment`). A write answers facts too,
  its mapper inside the endpoint (`createAppointment`, `createBookingRelative` — an id and both names, never the
  relative's ΑΜΚΑ or ΑΦΜ — `saveDoctorOnboardingStep` and `pickDoctorOnboardingAddress`), `null` for an answer that is
  none, or nothing at all when no page reads it (`updateBookingPatientProfile`: the whole patient with their and the
  relatives' ΑΜΚΑ / ΑΦΜ stays in `api/`; the page reads the person again). The address search's mappers and the
  relative's `201` type no longer leave their barrels (review w3-w6 R1 MINOR-1, R2 MINOR-1 / NIT-2).
- Status page: the root `routes/+error.svelte` ⇒ `src/screens/home` `SiteErrorScreen` ⇒ `modules/shell/ui/status-page`
  (`lib/status.ts`: the words and the ways on of a 404 and of a failure; `noindex`, inside the frame, the capsule shown,
  `frame.ts` `showsBottomNav(path, status)`). A doctor nobody may see draws the same `StatusPage`.
- Shared (`shared.md`): `DocumentPage`, `PageBar`, `ListHeader`, `StatusPage`/`StatusArt`, `SearchPill`, `RichText`,
  `LinkRows`, `StatePanel`, the `Chip`'s `phoneVariant`, the `AccordionDetails` and `$shared/lib/rich-text`, `seo`, `text`.
  🔴 Screen 106 «Από τις υπηρεσίες μου» (card w61-w9, D-W61-93 … 95): `…/items/from-services` under the section (`DD/lib/paths`
  `doctorTillFromServicesPath`, the closed list's word), handed in resolved by the screen with «Υπηρεσίες και τιμές» of the
  profile (`doctorProfileServicesPath`, screen 83); 104's three ways to it — beside «+ Νέο είδος», «Δημιουργία ειδών» in the
  note of the services without an item, first in the empty list — never for the till's licence alone or an ended licence
  (the screen sends its address back to the section; it is not in `DOCTOR_TILL_ONLY_PAGES`). `api/items`
  `createTillItemsFromServices` writes `POST …/actions/from-services` (the chosen services with their text and final price,
  the reason only under «Απαλλαγή από ΦΠΑ σε όλα» with VAT); `api/failure` `readTillFromServicesFailure` (`changed`:
  `ITEM_SERVICE_TAKEN` / `ITEM_SERVICE_NOT_FOUND` / `ITEM_EXEMPTION_NOT_ALLOWED`; `vat-regime`: `ITEM_EXEMPTION_REQUIRED` /
  `ITEM_VAT_IN_EXEMPT_REGIME`). `lib/from-services` holds the page's rules (the rows from `profile-services`, their line
  and price, the duplicate warning, the one VAT line, the reason, the body); `ui/items` `components/from-services` draws
  it with `CheckRows` (`hooks/use-from-services`).
  🔴 Screen 97 «Οδηγός πρώτης ρύθμισης» (card w61-w10, D-W61-A3, D-W61-A6 … AG): ONE address `/doctor/till-setup`
  (`DD/lib/paths` `doctorTillSetupPath`, `isDoctorTillSetupPage`; in `DOCTOR_TILL_ONLY_PAGES`; `SF` `DOCTOR_DASHBOARD_PAGES`:
  no header, no footer, no capsule), under `(dashboard)` so the doctor's gate holds (no licence of the till ⇒ his home);
  the doctor's frame draws it bare (`DoctorFrame` `bare`: no bar, no capsule) and the sign-up's `WizardScreen` is its only
  frame. The steps live in the page's memory alone (never the address). `screens/doctor/till-setup` composes the mark
  (`DoctorBrandLink`), the offices (`DD/lib/offices` `doctorOfficePlace`, shared with the till's settings screen), the
  profile's first values (none for the till's licence alone), the way out (back inside the site, else `/doctor/till`) and
  an ended licence ⇒ «Ρυθμίσεις ταμείου». `ui/setup` holds the wizard: `hooks/use-setup` (the reads that give the first
  step missing, `lib/setup` `tillSetupFirstMissing`; «Πίσω» / «Επόμενο» / «Αποθήκευση και έξοδος») and one hook and one
  component per step, each over the form or the rules of its screen — `ui/business` `TillBusinessFields` +
  `useTillBusiness` (99), `lib/offices` (100), `ui/provider` `TillConnectionFields` + `useTillConnection` (101),
  `lib/series-form` (102 / 103), `ui/items` `TillItemPickRow` and `lib/from-services` (104 / 106). New reads and writes:
  `api/series` `getTillSeriesOfOffices` and `bootstrapTillSeries(officeId, startNumbers)` (11.2 / 2.1 only, 1 … 9 999 999),
  `api/items` `getTillItemCatalogue` and `seedTillItems(choice)` (codes, prices in cents; `{}` as 104 sends), the new
  `api/payment-methods` (an office's menu and what the profile declares; `PUT` of 1 … 18 rows; 19 since screen 120), `api/failure`
  `readTillSeedFailure`, `readTillPaymentMethodsFailure`. `tests/architecture/till-rules.test.ts` reads the three bodies'
  bounds from the contract.
  🔴 Screen 96 «Ταμείο», the tab's home (card w61-w11, D-W61-B5 … B9): ONE address `/doctor/till` (`DD/lib/paths`
  `doctorTillPath`, `isDoctorTillTab`; first in `DOCTOR_TILL_ONLY_PAGES` and the till's licence alone's home; `SF`
  `DOCTOR_DASHBOARD_PAGES`), a tab of the doctor's frame for a licence of the till only (`DoctorFrame`: the bar «Σήμερα ·
  Ημερολόγιο · Ταμείο · Μηνύματα», the capsule with «Μενού»; the till's alone «Ταμείο» / «Ταμείο · Μενού»; no licence of the
  till ⇒ the gate's home). `screens/doctor/till` composes the doctor's offices (`DD/api/offices` + `doctorOfficePlace`), the
  office of this device (`$shared/storage/till-office-storage`), `online` and the addresses (the sections of «Ρυθμίσεις
  ταμείου», «Σειρές παραστατικών» with `?office=`, the first set-up, «Λογαριασμός γιατρού»). `ui/home` holds the page:
  `hooks/use-home` (every read, which page: `loading` / `failed` / `setup` / `day` / `expired`),
  `components/{summary,section,card,receipts,setup,office}`; `lib/home` its rules (the offices with a till, the office of
  the device, the six rows of the first set-up and when it shows — never for `ESP_UNVERIFIED` or a blocked account:
  state 5 —, what a done row says, D-W61-BA: «Συμπληρωμένα», «{ν} ιατρεία», «Συνδέθηκε», «Έτοιμες: φτιάχτηκαν αυτόματα»,
  «{ν} είδη έτοιμα», the menu's ways, from the reads it has —, the open receipt's «{ν} είδη» (D-W61-BB), the words and
  the amounts with two decimals). New reads: `api/documents` (the daily report, the pending list, the latest documents,
  the completed appointments of the day and their documents by `appointmentIds`, 50 a read), `api/cart` (the office's
  ACTIVE cart), `api/readiness` `tillReadinessOfficesQuery` (`facts.payments.offices`), `api/items` `getTillItemsCount`,
  `api/provider` `getTillAccountBlocked` (the bundle's `account.blocked` alone). 🔴 D-W61-B9: on the web nothing of 6.4 —
  no «Παραστατικά», «Διόρθωση» or pressed receipts; they come with their screens. 🔴 D-W62-ED (card w62-w14b, round B of
  115): 6.2's ways in — «Νέα απόδειξη» (`components/new`: beside the pill from 744, floating above the tab bar below it;
  off while the till cannot sell, its reason read with it), «Συνέχεια» of the open receipt (107 by `api/cart`'s open
  cart `id`), «Δείτε την πληρωμή» of a card payment not closed (`use-home` `openPayment`: `api/attempts`
  `tillSaleRunOfQuery`, the document's newest payment, then its page for the receipt ⇒ 113 / 114, read on the press
  alone). «Νέα απόδειξη» is the slice `ui/new-receipt` (`useTillNewReceipt` + its page, the question «Υπάρχει ανοιχτή
  απόδειξη»): the office's open receipt read fresh — begun ⇒ the question («Συνέχεια αυτής» / «Ακύρωση και νέα απόδειξη»,
  `createTillSaleCart(officeId, true)` = `?replace=true`), none ⇒ ONE new receipt ⇒ its 107; 115's «Νέα απόδειξη» is the
  same action. Its Storybook: `ui/home/page/entries.stories.svelte`, `Till/96 New Receipt`.
  `tests/architecture/till-rules.test.ts` reads `appointmentIds`' 50 from the contract and the list's 200 from the backend.
  🔴 Wave 6.2 · screen 120 «Τρόποι πληρωμής» (card w62-w1, U-290, U-289; D-W62-13 … 19): the sixth section of the
  register, alone in a THIRD group (the wallet; «Τερματικά καρτών» joined it with 121), at `…/till-settings/pay` (`DD/lib/paths`
  `doctorTillPayPath`, `isDoctorTillPayPage` — pushed over the capsule below 744 with an active licence, 99's way; the
  route's closed list reads `pay` and nothing under it; `SF` `DOCTOR_DASHBOARD_PAGES`; `DOCTOR_TILL_ONLY_PAGES` by the
  sections), its office in 102's search (`?office=<id>`). `api/payment-methods` reads ONE office's menu as the checkout
  computes it from the office's bundle (`getTillOfficeMenu`, `bundle.office.paymentMethods` with `configured`, and the
  WebECR terminals that work by the doctor's name and the bank's TID — 🔴 D-W62-3C: `lib/pay-methods`
  `tillPayMethodWebEcrNames` writes «Τερματικό {TID}» without a name, the bank's name never; no key's mask;
  `tillOfficeMenuQuery` under `paymentMethods()`), knows
  `iris-remote` (U-289) and sends 1 … 19 rows (`TILL_PAYMENT_METHODS_MAX_ROWS`, one per pair of the server). `lib/pay-methods`
  holds the ONE rule of the row «Κάρτα» / «IRIS» both ways (D-W62-17: `tillPayMethodLines` from the server's rows, one
  «Κάρτα» for every `pos:*` at its first working pair's place; `tillPayMethodsBody` back to the `PUT` — EVERY pair of a way
  on at consecutive places, the set-up ones first, so a terminal added later comes in by itself; a way off hidden; `free`
  as it was; places 1 … ν), «δουλεύει»
  (`priority > 0 && enabled && configured`, D-W62-10), the page's presses (on ⇒ last, the last never off, ↑ ↓) and the
  words of each way.
  `ui/pay-methods` is the page (99's `StepScreen` with «Άκυρο · Αποθήκευση», `ChoicePicker` with its `note`, the note
  of nothing that works, «Στην πληρωμή» / «Δεν φαίνονται» with `components/row`). 🔴 D-W62-1G: its office is 102's
  choice (`lib/series` `tillSeriesOfficeOf` / `tillSeriesOfficeChoices` over every office, «χωρίς ταμείο»); an office
  without a till shows 102's note (its title alone) with «Έδρα και ιατρεία» (`links.offices`), no lists, no bar, no menu
  read. The dot of the row is each office's
  `workingPaymentMethodExists` of the readiness (D-W62-18, `tillPayAttention`; the 98 reads `tillReadinessOfficesQuery`).
  96's row «Τρόποι πληρωμής» opens 120 (D-W62-15); 🔴 D-W62-1E its ✓ is the server's readiness — ONE office with a till
  whose menu works (`lib/pay-methods` `isTillPayOfficeWorking`: `branchExists` and `workingPaymentMethodExists`), found
  by `lib/home` `tillHomePayOffice` (this device's office first); its line is that office's menu (the same read, only
  then) and its link that office; none ⇒ «Λείπει», no line. Its «Εισπράξεις σήμερα» names `iris-remote` and `web-banking`
  (D-W62-19). `api/failure` `readTillPaymentMethodsFailure` reads 404 as `gone`. `tests/architecture/till-rules.test.ts`
  reads the contract's ways (`ErpPaymentMethodKind`, `ErpFinancialDocumentPaymentMethod`) against the page's eight and
  `free`. 🔴 D-W62-1E: 97 judges its step 6 by the same readiness (`TillSetupReads.offices`, `tillReadinessOfficesQuery`)
  in `lib/setup` `tillSetupFirstMissing`. It also reads each till's menu as the checkout computes it
  (`TillSetupReads.menus`, `api/payment-methods` `getTillOfficeMenusOfOffices` / `tillOfficeMenusQuery` under
  `paymentMethods()`): «Ολοκλήρωση» writes an office that nobody stored a menu for or whose menu does not work (D-W62-1A;
  `isTillSetupMenuOffered` stays only for where the step starts and the body it never sends empty). D-W62-1D: D-W61-AG's «without a terminal» is `configured` of that
  same menu (`tillSetupWaysUnstored`, `tillSetupMenuPlan` take it), never a stored row's provider. D-W62-1B: «Κατάθεση σε
  λογαριασμό» in 96 / 97 too.
  🔴 Wave 6.2 · screen 121 «Τερματικά καρτών» (card w62-w2, U-291; D-W62-28, 2C, 2D, 2E): the seventh section of the
  register, under «Τρόποι πληρωμής» in the third group (Ionicons' `calculator-outline`, no dot of its own), at
  `…/till-settings/terminals` (`DD/lib/paths` `doctorTillTerminalsPath`; the route's closed list reads `terminals`, and
  since 122 its WebECR pages; `SF` `DOCTOR_DASHBOARD_PAGES`; `DOCTOR_TILL_ONLY_PAGES` by the sections), its office in
  102's search; NOT pushed over the capsule (no bar: every window saves by itself). `api/terminals` reads ONE office's
  devices with their cards, its IRIS and the doctor's Worldline account (`getTillCardTerminals`, the read
  `…/office/card-terminals`, the server's order of registration, D-W62-2H; the Worldline name only as the server masked
  it, U-169) and its WebECR terminals (`getTillWebEcrTerminals`, the existing list; name, bank, TID and a state — no key's
  mask), both under `tillQueryKeys.terminals()`; it writes a card OFF a device (`removeTillStationCard`, the `DELETE` of
  `…/stations/<id>/card` with the office — the web never writes a card: the device does, screen 123 of the application,
  D-W62-2E), the IRIS (`setTillOfficeIris`: `PATCH`, and on its 404 «nothing stored yet» the same body as a `POST`;
  «Κανένας» is `null`) and the account (`saveTillWorldline`: `POST` the first time, then `PATCH` with the switch and a
  name only when one was typed). `api/failure` `readTillTerminalsFailure` (`gone` 404, `changed` 409 /
  `IRIS_PROVIDER_NOT_IN_OFFICE`, the till's own). `lib/terminals` holds the page's words and rules (each device's line,
  «… · λείπει ο λογαριασμός Worldline» while the account is missing, the WebECR line and the banks' names, the IRIS's
  row, choices and toast, the question before a card goes with «σταματά κι αυτό» from the server's `stopsIris`, when
  «Λογαριασμός Worldline» shows, the account's plan, and the devices for 120's line). `ui/terminals` is the page (120's
  frame without a bar, 102's box and note for an office without a till, «Το ιατρείο δεν δέχεται ακόμη κάρτα», «Συσκευές
  {ν}», «Τερματικά WebECR {ν}» (🔴 D-W62-38: every time, each row the link of its page, «Νέο τερματικό WebECR» under them
  — never with an ended licence), «IRIS», «Λογαριασμός Worldline», the link of «Τρόποι
  πληρωμής») with its windows (`components/device`, `remove` — U-255 —, `worldline`, and the IRIS's `ChoiceDialog`);
  a write reads 121, every menu (120's line and `configured`) and the readiness again. 🔴 D-W62-2D: 120 reads the same
  devices for its line of «Κάρτα» (`lib/pay-methods` `tillPayMethodLineText`: «Viva «Sunmi V3H» · WebECR «Ρεσεψιόν»»; not
  read ⇒ the providers alone) and links «Τερματικά καρτών» under a card / IRIS without a terminal and in its note «κανένας
  τρόπος» (never read-only). `tests/architecture/till-rules.test.ts` reads the contract's providers of a card and of the
  IRIS, its banks and the Worldline name's bound and characters against the page's.
  🔴 Wave 6.2 · screen 122 «Τερματικό WebECR» (card w62-w3, U-292; D-W62-30 … 3A): pages UNDER «Τερματικά καρτών», a closed
  list of `DD/lib/paths` — `…/terminals/webecr/new` (Step 1, `doctorTillNewWebEcrPath`), `…/webecr/<id>` (the terminal's
  page, `doctorTillWebEcrPath`) and `…/webecr/<id>/activate|correct` (Step 2 «Ενεργοποίηση», «Διόρθωση στοιχείων»,
  `doctorTillWebEcrStepPath`); the address `{ section: 'terminals', page }`; each with 121's office in its search
  (`doctorTillSeriesOfficeSearch`); `isDoctorTillWebEcrPage` passes the till's licence alone, `isDoctorTillWebEcrStepPage`
  pushes Step 1 and the two steps over the capsule below 744 (the terminal's page keeps it, as 121); from 950 every one
  stands in 121's place beside the list with NO «‹» (U-243.1). An ended licence sees no step that writes: the screen sends
  Step 1 to 121 and a step to its terminal (`lib/webecr` `tillWebEcrShownPage` draws them meanwhile). `api/webecr` reads
  the banks the environment routes (`getTillWebEcrRoutes`, a bank twice is the first network's; the network is sent with
  the bank, never shown), ONE terminal (`getTillWebEcrTerminal`: its name — 🔴 D-W62-3C: the doctor's `label` ONLY, else «Τερματικό {TID}»; the bank's
  `friendlyName` never, here, in 121 or in 120's «Κάρτα» —,
  bank, TID, state, the day it was activated, the merchant, its offices, `hasUndecidedPayment`, `stopsIrisOfficeIds`;
  nothing of the key) and the doctor's every terminal (`getTillWebEcrDoctorTerminals`, for «υπάρχει ήδη: «…»»), under
  `terminals()` (the banks a key of their own); it writes the registration (`POST`), a change (`PATCH`, only what
  changed), the activation (`activateTillWebEcrTerminal`, D-W62-39), an office in / out (`…/links`) and the removal
  (`DELETE`). `api/failure` `readTillWebEcrFailure` (the TID's four codes, the same terminal, activated meanwhile, its last
  office, a payment that waits, gone) and `readTillWebEcrActivationFailure` (a code that is not valid, no such terminal at
  the bank, closed by the bank, no answer, activated, gone). `lib/webecr` holds the words and rules (the TID's order of
  problems, the fields' bounds, the duplicate, the correction's plan, the bank's names, the eyebrows, the open line, the
  rows of «Ιατρεία», the removal's words). `ui/webecr` is the slice (`page` routes the four pages, keyed; `details` is Step
  1 and the correction with the bank's box, `activate`, `terminal` with its `name` and `remove` windows); 121's row is the
  link of its page (`components/row` `href`). `tests/architecture/till-rules.test.ts` reads the backend's TID bounds and
  the contract's name / code bounds and networks against the page's.
  🔴 Wave 6.3 · screen 124 «Συσκευές και εκτυπωτές» (card w63-w1, U-300 / U-301.1; D-W63-10 … 15): the eighth section of
  the register, alone in a FOURTH group (Ionicons' `print-outline`; «Εμφάνιση απόδειξης» and «Αποστολή με email και SMS»
  join it with 127 / 128, D-W63-0P), at `…/till-settings/devices` (`DD/lib/paths` `doctorTillDevicesPath`; the route's
  closed list reads `devices`, nothing under it before 125; `SF` `DOCTOR_DASHBOARD_PAGES`; `DOCTOR_TILL_ONLY_PAGES` by the
  sections), its office in 102's search; NOT pushed over the capsule (no bar: the page changes nothing). Its dot is the
  readiness' `printerAttention` of each office (`api/readiness` keeps it only as the server's own `true`;
  `lib/settings` `tillDevicesAttention`; never a blocker, D-W63-04). `api/devices` reads ONE office's devices
  (`getTillDevices`, the existing `GET …/erp-print-station/office/stations`, the server's order — the most recent use
  first — under `tillQueryKeys.devices()`): name, whether it is a browser's station, the main printer's name and paper
  (`58` ⇒ 57 mm), the printers' count, the last use, the main printer's last print and `printerAttention` — never a MAC,
  an IP or the push id (D-W63-08, U-65.6). `lib/devices` holds the words and rules: `tillDeviceWhen` («σήμερα 11:20»,
  «χθες 18:40», «12 Σεπτεμβρίου», the till's one way for 124 / 125 / 129), the printer line, the line of the last use (30
  days ⇒ «Δεν έχει χρησιμοποιηθεί από …», `TILL_DEVICE_IDLE_DAYS`), the red line of a printer that needs a look, the
  office shown (the address's, else the office of 96 this browser's till works in, else 102's first) and `tillDevicesModel`
  — «Αυτός ο υπολογιστής» is this browser's station in the office (its memory, `readTillBrowserStation`, READ only), else
  «Κόβει αποδείξεις στο ιατρείο {ιατρείο}» when the 96's office is another one, else the browser itself (D-W63-10: nothing
  is written on opening). The browser's name («Chrome σε Mac») and «Αυτός ο browser» on a phone or a tablet come from
  `SH/lib/user-agent` (in the browser alone, never sent). `ui/devices` is the page (121's frame and language: 102's box and
  note for an office without a till, «Αυτός ο υπολογιστής» alone, «Άλλες συσκευές {ν}», the note); no row opens anything
  until 125 (D-W63-14), no «Σύνδεση εκτυπωτή» on the web (126 is the application's). Story «Till/124 Devices» (D-W62-CA):
  the states a browser on the test server does not show by itself.
  🔴 Wave 6.3 · screen 125 «Η συσκευή» (card w63-w2, U-301; D-W63-0A, 20 … 27): ONE device under 124 at
  `…/till-settings/devices/<stationId>` (`DD/lib/paths` `doctorTillDevicePath`, the address `{ section: 'devices',
  stationId }`, `isDoctorTillDevicePage` for `lib/till-only`; `SF` `DOCTOR_DASHBOARD_PAGES`), 124's office in its search;
  124's registered rows are its links («›», D-W63-25; this browser before it joins opens nothing; this browser issuing
  receipts in another office opens its station there). `ui/device` is the page (122's frame: «‹» below 950, beside the
  list without one from 950, U-243.1): «Αυτός ο υπολογιστής» / «Αυτός ο browser» / «Συσκευή», «Ο εκτυπωτής δεν απάντησε»
  (122's warm note, never «Δοκιμαστική» on the web), «Όνομα» (window, 1–60, the server's `PRINT_STATION_NAME_TAKEN`),
  «Ιατρείο» (two tills or more; `ChoiceDialog`, never an office where the same device has a station already — the other
  tills' lists by the device's key, this browser's memory; `POST …/move`; its 409 `PRINT_STATION_AWAITS_PAYMENT` closes
  that window and opens «Δεν αλλάζει ιατρείο ακόμη» in the removal's shape, `components/moveblock.svelte`, card w63-w2b —
  the other refusals stay under its rows), «Εκτύπωση» (a computer «Από τον browser»,
  another device's printers read only from `GET …/{id}/printers`, MAC / IP dropped by `api/devices`
  `mapTillDevicePrinters`) with «Τυπώνει αποδείξεις» (the station's ONE switch of its kind), another device's card read
  only (121's read), «Τερματικά WebECR» a box each (`api/webecr` `setTillWebEcrShownOnDevice`, `PUT` / `DELETE …/hidden`,
  the list's `hiddenStationIds` ⇒ `TillWebEcrTerminal.hiddenStations`), «Αφαίρεση συσκευής» (U-255, another device only;
  409 `PRINT_STATION_AWAITS_PAYMENT` ⇒ «Δεν αφαιρείται ακόμη» with «Η πληρωμή που περιμένει», 114's address from its
  `details`). Refusals by `api/failure` `readTillDeviceFailure` / `readTillDeviceHeld` (the server's codes, never its
  words); the words and rules in `lib/device`. 112 (`ui/sale/hooks/use-pay`, `lib/sale-pay`) reads the office's list only
  when this browser may have a station there: a WebECR terminal its station hides is not offered, «Εκτύπωση» only while
  the browser prints or the card is paid on a device that prints (D-W63-27), and a remembered station the fresh list no
  longer has is forgotten before the press makes one again (D-W62-BI).
  🔴 Wave 6.3 · screen 127 «Εμφάνιση απόδειξης» (card w63-w4, U-303; D-W63-40 … 46): the second row of the fourth group
  (`receipt-outline`) at `…/till-settings/look` (`DD/lib/paths` `doctorTillLookPath`, `{ section: 'look' }`, nothing under
  it; 102's `?office=`; `SF` `DOCTOR_DASHBOARD_PAGES`; `DOCTOR_TILL_ONLY_PAGES` by the section). `ui/look` is the page
  (124's frame and office box; an office without a till ⇒ 102's note): «Λογότυπο» (the A4 rendition's `data:` image in a
  white tile; none ⇒ the shared `FileDrop`; the device checks type / 2 MB / 200 pixels across with `SH/lib/image`
  `measureImageFile` + `checkImageFile` before ONE `PUT …/print-settings/logo` through `httpSessionUpload('PUT')` with its
  progress; «Αλλαγή» the same chooser; «Αφαίρεση λογοτύπου» with `ActionDialog`, U-255), «Μήνυμα στο τέλος» (its window,
  `TextareaField` 255, the three suggestions of U-214 only while it is empty, ONE `PATCH`; empty is none), «Ίδιο … και στο
  ιατρείο …» (one link for each other till that differs, `POST …/copy`), «A4 και PDF» (`RadioRows` «Κλασική» /
  «Μοντέρνα»: the colour templates by their `layout`, `PATCH …/delivery-preferences { defaultColorPrintTemplateId }`, then
  the A4 preview) and «Προεπισκόπηση» (`PillTabs` 57 mm / 80 mm / A4; beside the settings from `laptop`, held under the
  bar): the roll is the server's PNG (`GET …/receipt-preview?paper=58|80&format=png`, `SH/lib/http` `httpSessionFile` with
  `params`) as a `blob:` address of the page, given back at each change and on leaving; the A4 is the web's own paper
  (`format=json`, the print model with its `branding`, beside the doctor's layout) drawn by `ui/receipt` at A4 width and
  zoomed to the miniature (`receipt-a4` ⇒ `receipt-a4-preview`). Reads in `api/look` (`getTillLookOffices` the tills'
  settings side by side, `getTillLookDesign`, `getTillLookRoll` / `getTillLookA4` with `gcTime: 0`), everything under
  `tillQueryKeys.look()`; refusals by `api/failure` `readTillLookFailure` (`IMAGE_TOO_SMALL` with its width, too heavy, no
  picture); the rules and words in `lib/look`. An ended licence: everything reads, nothing changes, the preview works.
  🔴 D-W63-40 · D-W63-41: the A4 receipt is its own slice, `ui/receipt` (115's print and 127's preview, 129's next): the
  print model's `branding` (`api/receipt-print` `tillReceiptBrandingOf`: the message, and the logo only as a `data:` image
  of PNG / JPEG / WebP in base64, 600 × 600 at most) puts the logo at the top on the right in «Κλασική», under the band on
  the left in «Μοντέρνα» (D-W63-4B, the server's own; ONE snippet, the paper's ONE `<img>`,
  `TA/till-rules` `PRINT_LOGO`) and the message at the end; 🔴 D-W63-4D: «Μοντέρνα»'s title is a band in the template's
  colour across the paper at its top, its words white, printed in its colour (`print-color-adjust: exact`) — on the screen
  the paper keeps its own edge (`receipt-a4-edge`) so the band and the soft page reach the miniature's edges, on the
  printer the sheet's 48 stays (its page without a margin, D-W63-6A) and the band spans the width inside it; 115's print waits for it to be drawn (`picturesDrawn`) before
  `window.print()`. 🔴 D-W63-4A: a tax office stored with its own «ΔΟΥ» / «Δ.Ο.Υ.» is printed once (`lib/sale-print`
  `tillReceiptTaxOfficeName`, the server's `taxOfficeNameOf`).
  🔴 Wave 6.3 · screen 128 «Αποστολή με email και SMS» (card w63-w5, U-304; D-W63-50 … 58): the third row of the fourth
  group (`send-outline`) at `…/till-settings/delivery` (`DD/lib/paths` `doctorTillDeliveryPath`, `{ section: 'delivery' }`,
  nothing in its search or under it; `SF` `DOCTOR_DASHBOARD_PAGES`; `DOCTOR_TILL_ONLY_PAGES` by the section). `ui/delivery`
  is the page (127's frame, no bar): «Τρόποι» (two `SwitchCard look="row"`, Email / SMS for every office, ONE `PATCH
  …/delivery-preferences { enabledDeliveryMethods }` of the open ones — never PRINT, the server keeps it — ⇒ «Αποθηκεύτηκε.»;
  both off ⇒ «Μόνο τυπωμένη»), «SMS» as the page's ONE read says who sends it (`receiptSms.sender`: eDoctor ⇒ «Ειδοποιήσεις
  και SMS» with `unitsLeft`, a link to 93 only when the screen gives one — never for the till's licence alone, D-W63-57 —
  and «Τελείωσαν τα SMS» at 0; the provider ⇒ «Από τον πάροχο»), «Email» (its sender from the preview, «Δοκιμή στο email
  σας»: ONE `POST …/test-email { officeId }`, the address only masked, `ACCOUNT_EMAIL_MISSING` ⇒ a note with «Email
  επικοινωνίας» of 94) and «Τι παίρνει ο ασθενής» (`PillTabs` of the open ways; beside the settings from `laptop`): the
  email drawn by the page from `GET …/receipt-message-preview` DATA (never HTML or a frame; its colours the server's email
  ones, `TILL_RECEIPT_MESSAGE_PALETTE`, white in both themes; drawn at `receipt-mail` and zoomed to
  `receipt-mail-preview`; its ONE `<img>` the logo's `data:` image, `TA/till-rules` `DELIVERY_LOGO`), the SMS in a bubble
  with «Περίπου {ν} μονάδες…», the provider's SMS told, never drawn. The office of the preview and the test: this browser's
  till office, else 102's first with a till (no picker; none ⇒ no preview, no test). Reads in `api/delivery-settings`
  (under `tillQueryKeys.delivery()`; the preview with `gcTime: 0`); refusals by `api/failure` `readTillDeliveryFailure`;
  the words in `lib/delivery`. An ended licence: everything reads, the switches unavailable, no test. 🔴 D-W63-52: 112
  reads the cart's `readiness.receiptDelivery.enabledMethods` (`api/cart` `payment.enabled`; none sent ⇒ both open) — a way
  that is off is not shown and the default picks among the open ones; nothing prints and both are off ⇒ «Εκτύπωση»
  unavailable, the note «Αυτή η συσκευή δεν τυπώνει…» with 128's address (`TillSaleLinks.delivery`), «Πληρωμή» locked.
  🔴 Wave 6.2 · screen 118 «Πελατολόγιο» (card w62-w4, U-286 / U-287; D-W62-44 … 49): OUTSIDE the till's settings, in the
  place of screen 73. `lib/paths` `doctorPatientsBusinessesPath` (`/doctor/patients/businesses`) joins the closed list of
  `readDoctorPatientsAddress` (`{ view: 'businesses' }`, nothing under it before 119); `isDoctorPatientsBusinessesPage`
  sends a doctor without a licence of the till to his home (the frame's gate, D-W61-01's way) and
  `DOCTOR_TILL_ONLY_PAGES` holds it (the till's licence alone has no patients' page). The screen
  `screens/doctor/patients/[...path]` composes TWO modules: the `doctor-dashboard` slice `ui/patients` keeps the page (the
  title «Πελατολόγιο» — `doctor_patients_title`, also the menu's row and a card's way back, D-W62-44 —, the «‹», and for
  marketplace AND till the solid pills «Ασθενείς · Επιχειρήσεις», each an address written in place, the calendar's way)
  and draws, at `businesses`, the snippet the screen hands it (no patient read: `useDoctorPatients` `read`; one column,
  U-139.1) — the till's slice `ui/customers` (`useTillCustomers`: the active businesses for the words searched ON THE
  SERVER, page after page, the archived ones only while open, «Επαναφορά» ⇒ «Επανήλθε: …»; no «Νέος πελάτης», no «›» before
  119). `api/traders` reads `GET /erp-trader/traders?type=customer` (D-W62-49) and keeps of a tax number only the four last
  characters of the server's `taxNumberMasked` (U-169), writes `POST …/{id}/restore`; `api/failure`
  `readTillCustomersFailure` (`taken` 409, `gone` 404, the till's own); `lib/customers` holds the words (the mask «ΑΦΜ» /
  «ΑΦΜ ΕΕ», the city and the country's name, the invoices, the tag, the archived line, the cleaned search). The menu:
  «Πελατολόγιο» where «Οι ασθενείς μου» was; the till's licence alone gets the row `businesses` after «Ρυθμίσεις
  ταμείου». The door of 98 (D-W62-46): `lib/settings` knows a row that LEADS OUT (`TillSettingsLink`, `isTillSettingsLink`,
  «Πελατολόγιο» after «Είδη και τιμές»), never a section, never selected, never a dot; `TillSettingsLinks.customers`.
  `tests/architecture/till-rules.test.ts` reads the contract's `search` bound and characters, `limit`, `type` and
  `archived`; `drafts-privacy` holds the patients' screen and route.
  🔴 Wave 6.2 · screen 119 «Ο πελάτης» (card w62-w5, U-288; D-W62-55 … 5F): `lib/paths` adds under `businesses` a business's
  card `doctorPatientsBusinessPath(<traderId>)`, its two pages of change `doctorPatientsBusinessStepPath(<id>,
'contact' | 'edit')` and `doctorPatientsNewBusinessPath` (`…/businesses/new`) — the closed list of
  `readDoctorPatientsAddress` (`{ view: 'business', traderId, step }`, `{ view: 'new-business' }`; every look-alike a 404);
  `isDoctorPatientsBusinessesPage` covers them all (the frame's gate, `isDoctorTillOnlyPage`), `isDoctorBusinessStepPage`
  pushes the two pages and «Νέος πελάτης» over the tabs below 744 (a record's «Στοιχεία ασθενή» way). The screen composes:
  the `doctor-dashboard` page puts the list on the left and the till's slice `ui/customer` on the right from 1128 (the
  card, a page of change, «Νέος πελάτης», or «Διαλέξτε μια επιχείρηση από τη λίστα.» beside a list WITH businesses —
  `businessesListed`, from the list's `onView`; U-139.1 one column otherwise); below 1128 one column. `ui/customers`
  rows are links with «›» (the open one filled), «+ Νέος πελάτης» and «Νέος πελάτης με ΑΦΜ {ΑΦΜ}» (the number handed to
  the screen's memory, never the address). `ui/customer` (`page` routes the five, keyed by the screen): `card` (one read,
  `GET …/traders/{id}` with its invoices; «Κλήση» only; the registry's check and its windows `same` / `changed` / `found`;
  «Σύνδεση με ασθενή» `link`, «Αποσύνδεση», «Αρχειοθέτηση» — the shared `ActionDialog`), `step` (`contact` / `edit`, the
  shared `StepScreen`, only what changed), `new` (111's flow of the tax number: the doctor's own businesses of the number
  first — D-W62-5K (α), one of his ⇒ ONLY its note —, then the ΑΑΔΕ for Greece, VIES for the EU, the 409's holder, by hand),
  `choose`, and `TillPatientBusiness` (D-W62-5F, the row «Επιχείρηση · {επωνυμία}» the screen hands
  73's card through its `business` snippet: the doctor's module never reads the till). The doctor's patients for «Σύνδεση
  με ασθενή» and the linked patient's words come from the screen (`doctorPatientsQuery`, `doctorPatientCardQuery` ⇒
  `TillCustomerPatients` / `TillCustomerLinkedPatient`; accounts only — D-W62-53 — and never for the till's licence
  alone). `api/traders` adds the card, `PATCH`, `DELETE`, `registry-check` / `registry-apply`, `patient-links`, `lookup`
  and `POST`, field by field (an email only as its mask, masked again if it is not); `api/failure`
  `readTillCustomerFailure` / `readTillCustomerHolder`; `lib/customer` the words. `till-rules` reads the contract's bounds
  of a business's body (D-W62-57).
  🔴 Wave 6.2 · screen 107 «Νέα απόδειξη» (card w62-w6, U-269 / U-270; D-W62-66 … 6B): the first page of the sale, a
  route of its own beside «Ρυθμίσεις ταμείου» — `R/till-sale/[...path]` with the closed list of `DD/lib/paths`
  `readDoctorTillSaleAddress` (`<cartId>`, since 108 `<cartId>/add`, since 109 `<cartId>/line/<n>`; 110 has none, a window
  over 107; since 111 `<cartId>/customer` and `<cartId>/customer/new`; 112 … 115 join with their screens; anything else a 404),
  `doctorTillSaleCartPath`, `isDoctorTillSalePage` (the frame's gate, «Ταμείο» the current tab from 744, pushed over the
  capsule below 744, `DOCTOR_TILL_ONLY_PAGES`' closed list; `SF` `DOCTOR_DASHBOARD_PAGES`). 🔴 D-W62-09: nothing of 96
  leads there until 115. `screens/doctor/till-sale/[...path]` composes the addresses («Ταμείο», «Σύνδεση παρόχου»), the
  doctor's offices and `online`, keyed by the receipt's id. `api/cart` reads ONE receipt (`getTillSaleCart`, `GET
  /erp-cart/carts/{cartId}`, under `tillQueryKeys.saleCart()`) through `mapTillSaleCart` (D-W62-6B: field by field, the
  customer's tax number only as the four last characters of the server's `taxNumberMasked`, nothing of the delivery's
  email / mobile; a receipt that is not ACTIVE is `null`) and writes with the version last read: a line's quantity
  (`PATCH …/lines/{n}`), a line out (`DELETE …/lines/{n}`), the note (`PATCH`, `notes`), the receipt abandoned
  (`DELETE`); `api/failure` `readTillSaleFailure` (`changed` 409, `gone` 404, the till's own). `ui/sale` is the slice:
  `hooks/use-sale` (reads only on opening; ONE writer — each write after the one before, on the receipt the last answer
  left, its answer `setQueryData` with the sign-out's mark; a 409 reads again with no word and drops what waited; not
  open any more / 404 / an ended licence ⇒ «Ταμείο» in its place), `components/{head,lines,quantity,note,total,bar,cancel}`
  (screen 30's checkout: one column below 950, from 950 `grid-checkout` with «Σύνολο» sticky on the right; below 744 the
  bar «{ποσό} · {ν} είδη»; «Ακύρωση απόδειξης» underlined with the shared `ActionDialog`, U-255). `lib/sale` the words and
  rules (the day and the office, 104's one VAT tag, «−» / «+», the bar's count, the customer's row, the VAT rows of the
  server's table, the note's bound and cleaning). `till-rules` reads the contract's note bound and the server's quantity
  decimals (D-W62-61); `drafts-privacy` holds the screen and the route.
  🔴 Wave 6.2 · screen 108 «Προσθήκη στην απόδειξη» (card w62-w7, U-271 … U-273; D-W62-75 … 7A): the closed list takes
  `<cartId>/add` too (`doctorTillSaleAddPath`; «Ποσό» is `?tab=amount`, read by the screen), the same frame as 107. The
  screen composes 107's, 108's and 102's addresses. `ui/sale` takes the page (`page: 'cart' | 'add'`) so ONE hook — ONE
  writer — serves both: `addItem` («+»: a new line, or one more of the item's first line when the receipt the last answer
  left holds it) and `addLine` (always a new line: the price of an item without one, «Ποσό», and with the goods' series
  in the same write, D-W62-72). `hooks/use-add` holds 108's own (104's items and `api/items` `tillAmountItemQuery` — `GET
  …/amount-item`, under `items()` — read on opening only; the words searched, the sheets, the amount typed, the item for
  this time; `PUT …/amount-item` with «Να ανοίγει πάντα με αυτό το είδος»); `components/{add,catalogue,amount,receipt,
  add-bar,sheets}`. The catalogue's row is 104's (`TillItemRow`, its `lead`: the price first); «Νέο είδος» is 105's form
  (`TillItemForm` with `embed`: its «‹» / «Άκυρο» close it, the new item is handed back — no address, no write by one).
  `api/cart` maps the series' `serviceOnly` / `goodsSeries` and the line's item and `ownPrice` (107 writes « · τιμή αυτής
  της απόδειξης»); `lib/sale` the words and the amount's rules.
  🔴 Wave 6.2 · screen 109 «Η γραμμή» (card w62-w8, U-274; D-W62-84 … 8D): the closed list takes `<cartId>/line/<n>` (a
  whole number from 1, `doctorTillSaleLinePath`; `0`, a decimal, a word, a slash more are a 404), the same frame as 107;
  107's line words are its link (`components/lines`: the whole left part, «−» / «+» apart; the server's `warnings` add
  the red «Πάνω από το όριο του είδους…», D-W62-8C). `ui/sale` takes the page (`page: 'line'`, its `lineNumber`) and the
  SAME writer serves it: `changeLine` (ONE `PATCH …/lines/{n}` with quantity and price, `api/cart` `changeTillSaleLine`),
  `removeLine`, `reread`. `hooks/use-line` keeps the form (the quantity and the price typed, never cents) and
  `components/line` draws 105's frame (`StepScreen` `page`, «‹» below 744 only, «Άκυρο · Αποθήκευση»), 107's − / +
  one size up (`components/quantity` `size="lg"`, `floor`), the price field of 108's price window, the help, the item's
  limits with «Αλλαγή ορίων» — 105's form over the page (`TillItemForm` `embed`, no address; back, the receipt read
  again). `api/cart` maps the line's item price (`itemUnitInCents`) and its limits as they are now (`maxLineInCents` =
  the item's maximum LINE amount, `maxQuantity`); `lib/sale-line` the page's rules and words (the application's
  `payments/lib/sale-line`). `till-rules` reads the contract's line maxima (D-W62-81).
  🔴 Wave 6.2 · screen 110 «Παραστατικό για αυτή την απόδειξη» and «Φόροι του τιμολογίου» (card w62-w9, U-275, U-251.3;
  D-W62-94 … 99): NO address — 107's «Αλλαγή» (`components/change`, the grey pill «Σημείωση» uses too) opens
  `components/series-sheet` (`ActionDialog`), its state and reads in `hooks/use-series` (102's series of the receipt's
  office while it is open, 103's catalogue for a tax that asks); the SAME writer of 107 sends `chooseSeries` (`PUT
  …/series`) and `answerTax` (`PUT …/taxes/answers`, the tax's id of the last answer). `components/taxes` is the card
  under the items (before «Σημείωση»), `components/total` the tax's row before «Πληρωτέο». `lib/sale-series` and
  `lib/sale-taxes` are the pure rules (the application's `payments/lib/sale-series` / `sale-taxes`); `api/cart` maps each
  tax's state, rule, code, threshold and `amountIfGrantedInCents`, `api/series` the row's `serviceOnly`. The series' code
  chip is the shared `CodeChip` (`shared/ui/primitives/code-chip`, 102 too); the answers are the shared `RadioRows`
  (`frame="none"`). `till-rules` checks that «μόνο υπηρεσίες» is the server's flag, never a table of ours.
  🔴 Wave 6.2 · screen 111 «Πελάτης» (card w62-w10, U-277; D-W62-A7 … AC): `…/<cartId>/customer` (`?tab=business`) and
  `…/customer/new` in the same closed list (`doctorTillSaleCustomerPath`; the tax number never in an address). The screen
  composes the doctor's patients — screen 73's read (`DD/api/patients` `doctorPatientsQuery`, from three characters, a
  moment after the last key; never for the till's licence alone, D-W62-45) — as the till's FACTS (`TillSalePatients`);
  `ui/sale/components/customer` + `hooks/use-customer` draw «Ιδιώτης» / «Επιχείρηση» (118's businesses,
  `tillCustomersQuery`) with `components/choice-rows` (the arrows only move, D-W62-9D). «Νέος πελάτης» is 119's
  `TillNewCustomer` (`ui/customer`) with another end (`TillNewCustomerEnd`: «Χρήση στην απόδειξη», «Να μείνει…»), composed
  by `components/customer-new`. Every choice is 107's ONE writer (`choosePatient` ⇒ `PATCH`, `chooseBusiness` ⇒ `PUT
  …/counterpart`), the series beside it from the server's `businessSeries` / `privateSeries`; `lib/sale-customer` the pure
  rules, `lib/sale` 107's row and its «Προσθήκη» / «Αλλαγή» (`components/change` as a link).
  🔴 Wave 6.2 · screen 112 «Πληρωμή» (card w62-w11, U-278, U-246, U-289; D-W62-B7 … BD): `…/<cartId>/pay` in the same
  closed list (`doctorTillSalePayPath`; 113 `payments/<id>` joined with card w62-w12, 115 joins with its screen). 107's «Πληρωμή» lives
  in «Σύνολο» (from 744) and in the bar (below 744) with ONE reason under it (`lib/sale-pay` `tillSalePayEntry`: long in
  the card, D-W62-BG short in the bar). 🔴 D-W62-EC (card w62-w14b): the gate of D-W62-BD is gone as a notion — 107's
  «Πληρωμή» is 112's link when nothing locks it, and 112's press leads to 113 (card / IRIS) or 115 (🔴 D-W64-2J: «Δόθηκαν»
  sent with the cash checkout, read back from the payment) through the screen's `links.run` / `links.done`. The SMS
  left come with the receipt (D-W62-BJ, card w62-w11b: `readiness.receiptSms.unitsLeft`, `null` when the receipt provider
  sends the SMS; the screen reads no SMS packages, and «μένουν {ν} SMS» shows only a number). `ui/sale/hooks/use-pay`
  reads the office's devices (121's `tillCardTerminalsQuery`, with `prints`) and WebECR terminals on opening, keeps the
  choices in runes and sends ONE checkout (`api/cart` `checkoutTillSale`, the shared `Idempotency-Key` option of
  `SH/lib/http`) after this browser's station (🔴 D-W62-EI: the till's ONE place of it, `api/stations/browser`
  `ensureTillBrowserStation` / `readTillBrowserStation` — `BROWSER_CLIENT` with its first payment, its id in
  `SH/storage/till-station-storage` by office; 112, 114 and 115 hold no copy). `lib/sale-pay` the pure rules (the ways that
  work in their order, «Πού» — WebECR terminals and the office's devices by name, D-W62-BA —, the receipt's way and its
  default, the fields' errors, the body of each way); `components/{pay,pay-bar}` the page (`choice-rows` with a row off).
  🔴 Wave 6.2 · screen 113 «Κάρτα σε εξέλιξη» (card w62-w12, U-279; D-W62-C5 … CC): `…/<cartId>/payments/<attemptId>` in
  the same closed list (`doctorTillSaleRunPath`, the address `{ page: 'run', cartId, attemptId }`; 114 will live at the
  same address, 115 joins with its screen). The screen renders the slice `ui/run` for it — never `ui/sale`, whose read of
  the receipt leaves a receipt no longer open. `api/attempts` reads ONE payment (`GET …/payment-attempts/{id}`,
  `mapTillSaleRun`: the closed fields of D-W62-C0 alone, `leftMs` = `expiresAt − serverNow` stamped with
  `performance.now()`) and cancels it (`POST …/cancel`, `user_cancelled_before_launch`); `lib/sale-run` the page in words
  (`tillSaleRunPage`: the state of `q13` from `phase` + `place`, the steps, «έως {λ:δδ}», where «Άκυρο» is, the receipt's
  line, the buttons); `ui/run/hooks/use-run` the read, the page's clock and the one cancel; `ui/run/components/view` the
  page itself, also drawn by the page's Storybook (`ui/run/page/run.stories.svelte`, `Till/113 Card In Progress`, the
  samples of `lib/sale-run/run.sample.ts`, D-W62-CA). The line of the wait is the kit's `RunningLine` (`SH/ui/primitives`),
  which screen 64's `ModeTransition` draws too.
  🔴 Wave 6.2 · screen 114 «Η πληρωμή δεν ολοκληρώθηκε» (card w62-w13, U-280, U-282; D-W62-D4 … DD): the SAME address
  and slice as 113 — `ui/run/page` draws `components/fail` when the payment's `outcome` says so (`tillSaleRunRoute`, ONE
  rule: outcome ⇒ 114, else the issued receipt ⇒ 115, else 113). `api/attempts` adds the statement and the question
  (`decideTillSaleRun` with its key, `verifyTillSaleRun`), their answers mapped as the read; `api/failure`
  `readTillSaleHeld` reads the checkout's refusal by an earlier payment; `lib/sale-fail` the page in words
  (`tillSaleFailPage`, the cases of `q14`), «Δοκιμάστε ξανά»'s plan through 112's (`tillSaleFailAgainPlan`) and the till's
  one writer of an address's search (`tillSaleHeldAddress`, `?from=<uuid>`); `ui/run/hooks/use-fail` the pick, the
  statement, the question and the checkout of «Δοκιμάστε ξανά» (🔴 D-W62-EC · DE: the payment's place by its `place.id`,
  `w62-b14b`; ⇒ 113 / 115; «Δήλωση: πληρώθηκε» ⇒ 115; 113's issued receipt ⇒ 115 too, `use-run`). 112 shows the same
  view for a charge whose answer never came (`ui/run`
  exports `TillSaleFailView`). The page's Storybook: `ui/run/page/fail.stories.svelte`, `Till/114 Payment Not Completed`
  (the samples of `lib/sale-fail/fail.sample.ts`, D-W62-DC).
  🔴 Wave 6.2 · screen 115 «Εκδόθηκε» (card w62-w14, U-283, U-282; D-W62-E4 … EB, round A): `/doctor/till-sale/done/<id>`
  in the same closed list (`doctorTillSaleDonePath`, the address `{ page: 'done', documentId }` — no receipt of a sale);
  the screen renders the slice `ui/done`. `api/issued` reads ONE issued receipt (`mapTillSaleIssued`, the closed fields
  of D-W62-E0 with `transmission.qrUrl`, D-W62-EH) at the server's pace; `api/delivery` what may be sent again and the
  sends (`sendTillSaleAgain`, `retryTillSaleDelivery`, each with its key); «Νέα απόδειξη» is 96's (`ui/new-receipt`,
  D-W62-EA · EI); `api/failure` `readTillSaleAgainFailure`. `lib/sale-done` the page in words (`tillSaleDonePage`: the lead,
  the card, «Δόθηκαν · Ρέστα», the QR, the rows «ΑΑΔΕ» / «Στον ασθενή») and «Στείλτε ξανά» (`tillSaleDoneAgain`, its plan);
  `ui/done/hooks/use-done` the read, the window and the sends (no station of this browser ⇒ the till's words, never
  silent, D-W62-EI), `hooks/given` the page's memory of 112;
  `components/view` and `components/again` the page and its window (`ActionDialog`, 112's `TillSaleChoiceRows`, exported by
  `ui/sale`). The QR is the kit's `QrCode` (`SH/ui/primitives/qr-code`) on our own encoder `SH/lib/qr` (D-W62-E6: no
  dependency). The page's Storybook: `ui/done/page/done.stories.svelte`, `Till/115 Receipt Issued` (the samples of
  `lib/sale-done/done.sample.ts`, D-W62-EB). 🔴 The browser's print (D-W62-E9, card w62-w14p): `api/receipt-print` reads,
  with each press of «Εκτύπωση» («Στον ασθενή», or «Στείλτε ξανά» ⇒ «Εκτύπωση»), the receipt's print model
  (`GET …/documents/{id}/print-model`) beside the doctor's colour template (`…/doctor/delivery-preferences` ⇒
  `…/templates/{id}`, a template not read ⇒ the default layout), ONE mapper each to a closed form (`mapTillSaleReceipt`,
  `mapTillSaleReceiptLayout`: the template's sections as the receipt's parts in its order, its colours only as `#rrggbb`);
  `lib/sale-print` the paper's words (`tillSaleReceiptSheet`; a card payment's «ProviderSignature» / «TransactionId»
  from `cardSigning` after UID / MARK / code, before the QR — D-W62-EJ, card w62-w14q, `ics-vcr`
  `ReceiptCardSigningSection`); `ui/receipt` (its own slice since 127, D-W63-41) draws them, and the page puts
  it in a print sheet (`styling-guidelines.md`, «A print of part of a page») while `use-done` calls `window.print()` once —
  `afterprint` removes the sheet and the read (🔴 D-W63-6A: on an iPhone / iPad the next press, the page left or its focus
  back; the page's title «Απόδειξη {σειρά} {αριθμός}» while it prints). 🔴 Wave 6.3 · screen 129 (card w63-w6, D-W63-65 ·
  6A · 6F): the row «Στον ασθενή» of a device's print — `api/issued` its reason / take / job's station and writing,
  `lib/sale-done` `printRowOf` its words (this browser's own station by its id), `api/delivery` `reprintTillSaleOnStation` on
  the job's `stationId` for «Ξανά στη {συσκευή}»;
  stories `Wwait` / `Wfail` / `Woff` / `Wexpired` / `Wdone`. 🔴 D-W63-6S (card w63-w6c): the browser's print is a job of this
  browser's station recorded once — `api/issued` `delivery.printKind`, `lib/sale-done` `browserRowOf` /
  `tillSaleDoneWaitingPrint`, `api/delivery` `createTillSaleBrowserPrint` (a new job, «Αντίγραφο» from `isCopy`) and
  `recordTillSaleBrowserPrint` (the ack), `lib/sale-print` the sheet's `copy` drawn by `ui/receipt` under the title; stories
  `Bown` / `Bprinted` / `Belse`. Its Storybook: `ui/receipt/page/receipt.stories.svelte`,
  `Till/115 Receipt Print` (the samples of `lib/sale-print/print.sample.ts`).
  🔴 Wave 6.2 · screen 117 «Απόδειξη από ραντεβού» (card w62-w16, U-285, U-270; D-W62-G7 … GC): an appointment's
  receipt on 68, 66, 96 and 107. The server reads `receipt` beside an appointment (a doctor with a till alone) and
  `appointment` beside a receipt. The shape lives in `SH/lib/appointment-receipt` (`readAppointmentReceipt`, ONE closed
  union `none | open | issued`, and `isAppointmentReceiptShown`: from «Ήρθε» to «Ολοκληρώθηκε», never offered new with an
  ended licence) — shared, because `doctor-dashboard` maps it on its appointments and `till` on 96's list, and a module
  never imports another. `doctor-dashboard` hands the slot (`lib/receipt`: the id, the office, the receipt, the active
  services, the final price, the page's read again) to a `receipt` snippet of `DoctorAppointment` (68) and
  `DoctorToday` (66, a card of «Ολοκληρώθηκαν σήμερα»). The screens (`screens/doctor/{appointments,calendar}/[...path]`,
  `screens/doctor/page`) compose the till's slice `ui/appointment-receipt` into it, with `receiptLinks` (107 and 115
  by the doctor's paths) — the way the till's settings compose an office's card. The slice draws 68's section
  (`components/block`) or 66's row (`components/row`) from `lib/appointment-receipt`, and its press is
  `useTillNewReceipt().startAppointment` (`ui/new-receipt`). 96 (`ui/home`) reads «ήρθε» + «ολοκληρώθηκε» in ONE read
  (`TILL_HOME_UNBILLED_STATUSES`; the issued ones left out by their `receipt`, the documents' read of D-W61-B1 gone) and
  puts the same press on each row. On 107 (`ui/sale`): `components/head` gains «Ραντεβού» (`lib/sale-appointment`),
  `components/missing` the box of a service without an item, and `components/item-dialog` its window
  (`hooks/use-appointment-item`, the items of 104 read while a service waits; «Νέο είδος» is 105's form over 107, as
  108's). `lib/sale-pay` says the lock `APPOINTMENT_ITEM_MISSING` after the till's own and before the receipt's
  (`sale.js:136`). Its Storybook: `ui/appointment-receipt/page/receipt.stories.svelte`, `Till/117 Appointment Receipt`
  (68, 66), and `ui/sale/page/appointment.stories.svelte`, `Till/117 Sale From Appointment` (107's box and window).
- 🔴 Wave 7.1 · screen 141: the backoffice of the eDoctor team, `src/routes/backoffice` — a group of routes with a frame of
  its own (the doctor's way): the site's frame draws none there (`BACKOFFICE_PAGES` in `site-frame/lib/frame.ts`), and its
  documents are `no-store`, `noindex, nofollow`, `no-referrer` (`+layout.server.ts`). Every page is `route [...path]` with
  the closed lists of `modules/backoffice/lib/paths` (`read…Address`, `null` ⇒ 404) ⇒ `screens/backoffice/**` ⇒
  `modules/backoffice/ui/<slice>` ⇒ `modules/backoffice/api/<slice>`.
  - The gate is `ui/frame` (`hooks/use-gate`): the page's server knows nobody, so until the browser's answer is here the
    page has no bar and no word of what it is; `session.isStaff` opens it; a guest goes to `/login?next=…`; any other
    account gets the site's own «not found» (`applyAction({ type: 'error' })` of the route's layout: the status, the frame and
    the words of every unknown address). The refusal itself is the API's.
  - ONE way to the API: `modules/backoffice/api/client` (`staffGet`, `staffPost`, `staffPut`, `staffPatch`, `staffDelete`,
    `staffQueryDefaults`). It renews the team's session (5 minutes) with a single `GET /auth/staff/me` before the calls that
    wait for it, and tells the frame of a `401 EC401`; a `401` with another code is a wrong word of the person's.
  - A `403` to a READ is a page the role may not open; a `403` to a PRESS never says so: the reader of the slice
    (`api/<slice>/failure`, `api/refusal`) tells whose account it is about by the server's words (guarded by
    `tests/architecture/server-words`), else «Η ενέργεια δεν έγινε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.»
    (`backoffice_action_refused`).
  - The rights are `modules/backoffice/lib/rights` (`canManageTeam`, `canReadAllHistory`, `canRevoke`): a button a role may
    not press does not exist. The bar, the ☰ (`lib/menu`) and the capsule list only pages that exist.
  - Days, hours, amounts and counts are written by `modules/backoffice/lib/format` alone (Greece's clock, an end told by the
    last day it is in force); `tests/architecture/backoffice-format.test.ts` keeps it so.
  - `ui/idle`: 30 minutes without movement in any tab of the browser end the session, the question «Είστε ακόμη εδώ;» for
    the last minute; the stage is read from the clock (`lib/timing`), never from counted ticks.
- 🔴 Wave 7.1 · screen 142 «Ομάδα»: `/backoffice/team[/new | /<id>[/role] | /invitations/<id>]` ⇒ `ui/team` (the list, and
  from 950 what the address opens beside it), its pane composed by the screen, a slice for each: `ui/member`, `ui/role`,
  `ui/invite`, `ui/invitation`, over `api/team` (`/auth/staff-team`). An admin alone: any other role is told so with no
  request. My own card has no change of role, no reset and no removal. A write puts the server's answer in the list and the
  card held (`api/team/cache`) and reads the list and the history again.
  - `ui/detail-row` (one fact of a card and the one thing it does) and `ui/reason-dialog` (a question before something that
    cannot be taken back, with the reason the history keeps, 3 to 500) are every card's of the backoffice.
- 🔴 Wave 7.1 · screen 144 «Ο λογαριασμός μου»: `/backoffice/account[/password | /phone | /recovery-codes]` ⇒ `ui/account` over
  `api/account` (`/auth/staff/me`, `/auth/sessions/me`). The QR, the six digits and the eight codes are the auth module's
  (`auth/ui/second-step`): the screen hands them over as snippets, for a module never imports another.
- 🔴 Wave 7.1 · screen 143 «Ιστορικό»: `/backoffice/history[/<id>][?kind=&q=]` ⇒ `ui/history` (the list by day, the action
  beside it from 950) over `api/history` (`GET /staff-history`). What is chosen and searched is the address; an action
  opened from the list is not read again, one opened alone is asked with the list. `lib/history` is the ONE place that says an action, a field and a value in words: a code
  this build does not know reads as a neutral word, never as itself.
  - `ui/recent-actions` («Τελευταίες ενέργειες», `{ doctorId?, actorId?, limit? }`) is the same reads inside a doctor's and a
    member's card: whoever reads the whole history goes to the action's page, the support opens the line in its place. Its
    `ActionChanges` is the table «Πριν / Μετά» of both.
- 🔴 Wave 7.2 · screen 147 «Άδειες»: `/backoffice/doctors/<id>/licenses[/new[?for=] | /<licenseId>/change]` ⇒ `ui/licenses`,
  `ui/license-form`, `ui/license-change` over `api/licenses` (`/license/doctors/:doctorId/licenses`, `/license/licenses/…`).
  The days of a new licence are the SERVER's (`quote`): the page counts none, and «Αποθήκευση» sleeps until they are here.
  A write names the newest licence the member saw (`basedOnLicenseId`): a `409` reads the licences again and keeps every
  choice. A press whose answer was lost is settled first: the doctor is read again, a licence that is there is said as the
  success it is, and only one that is not may be pressed again. In a change, a field nobody touched is the licence's own as
  the last answer has it, and the amount is sent only when it was touched. Days nothing covers before the next licence
  (`staffLicenseGap`) are said with «Κάλυψη κενού» (`?for=…&cover=1`: the form on «Μέχρι»). `lib/licenses` says a licence, a refusal and what a change
  or a revocation does; one with `replacedByLicenseId` was changed, never «Ανακλήθηκε».
- 🔴 Wave 7.2 · screen 148 «Πακέτα SMS»: `/backoffice/doctors/<id>/sms[/new]` ⇒ `ui/packages`, `ui/package-form` over
  `api/packages` (`/notification/backoffice/…`). The balance is the sum of the packages that give SMS now, so one the page
  cannot read fails the whole read. A grant carries a reservation (`Idempotency-Key`), one for every press of the same package
  and another once a field of it changes.
  - `ui/licenses-summary` and `ui/packages-summary` are the two sections of the doctor's card, each a read of its own. All
    seven take `{ doctorId, locale, links }` (`StaffDoctorPartLinks`); `ui/doctor-part` is what they share: a page with no
    facts yet, and `PartRow`. Their way back counts steps under `App.PageState.backofficeDoctorPart`.
- 🔴 Wave 7.2 · screens 150, 151, a doctor's own pages worked on by the team (`api-contract.md` §Η):
  `/backoffice/doctors/new`, `/backoffice/doctors/<id>/registration/**` (the pages of `/doctor/onboarding`) and
  `/backoffice/doctors/<id>/setup/{profile,practice-settings}/**` (those of `/doctor/{profile,practice-settings}`). The
  pages are the doctor's (`doctor-onboarding/ui/steps`, `doctor-dashboard/ui/{profile,practice-settings}`), composed in
  `screens/backoffice/doctors/[doctorId]/**` under `backoffice/ui/doctor-work`; there is no second form. Three things are
  solved once each:
  - For whom a call is: `shared/lib/http/on-behalf.ts` (`openOnBehalf`), the ONE place that writes `X-Doctor-Account`. It is
    open only while the pages live, decides when the call is made, and the next doctor's pages wait for the last write of
    the one before. `backoffice/api/on-behalf` holds the closed list of routes (another route never leaves the browser)
    and sends every call through the team's session. Without a visit every call is what it was.
  - The cache: a `QueryClient` for each visit (`doctor-work/hooks/use-visit`), for the keys of these reads name no doctor.
    A write reads the team's card, list and history again (`refreshStaffDoctor`).
  - The addresses: `doctorSetupPath` / `readDoctorSetupAddress` (`doctor-dashboard/lib/paths`) and the `href` of
    `DoctorOnboardingContext`. A page the team does not have leads to the card, never to `/doctor/…`.
  - What a page asks of whoever opened it is `shared/state/on-behalf` (`mayDeleteHere()`, `getOnBehalfOptional()`): no deletion
    for the support, and none of the preview, the calendar's connection, the notifications, the licences, the terms.
  - What the doctor only reads after the sign-up (U-207, U-209.2) the team corrects, each on a page in its section's place:
    `setup/profile/about/{name,description}`, `setup/profile/specialty/{profession,licence}`
    (`doctorProfileCorrectionPath`, a 404 under `/doctor/profile`). The name, the specialty and the licence are
    `doctor-onboarding/ui/corrections` (the sign-up's fields, list and rules), the description
    `doctor-dashboard/ui/description`; the screen hands the one the address names to the profile (`correction`).
  - The team's walk of the sign-up (`DoctorOnboardingWalk` `on-behalf`) has no email code and ends on «Ασφάλιση και όροι» with
    «Αποστολή στον γιατρό»: the doctor alone accepts the terms and confirms the email.
  - That doctor walks `ready` (`isLeftToTheDoctor`: what to turn on answered, only `TERMS` / `CONTACT_EMAIL` missing): the
    overview says who filled the sign-up in and opens what is left, the code is confirmed without typing the address again,
    and «Ασφάλιση και όροι» is the last step («Ολοκλήρωση εγγραφής»: the acceptance, then `complete` with no call asked
    for). A doctor's own sign-up answers «Πρόσβαση» with its end, so it is never `ready`.
  - The card reads `registrationMissing` (`backoffice/lib/doctors`, `waitsForDoctor`): «Περιμένει τον γιατρό», or the
    missing sections in words; `null`, or a server without the field, leaves it as it was.
