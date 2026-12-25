# Framework Stack

## Runtime

- Bun `1.3.13` is the only supported package manager/runtime for project commands.
- SvelteKit `^3.7.0` with `@sveltejs/adapter-node` `^6.0.8`: `bun run build` leaves a standalone server in `build/`,
  `bun run start` runs it.
- Svelte `~5.61.1`: from 5.62 on the compiler warns about every `{@const}` and `use:` of the project, so a newer one comes
  with that change of syntax, never by itself.
- Vite `^8.4.6`
- TypeScript `^6.0.2`
- Node `>=22.17` runs the built server (SvelteKit 3's own floor).
- The whole configuration lives in `vite.config.ts` (`sveltekit({ … })`); SvelteKit 3 reads no `svelte.config.js`. Runes mode
  for project code is `svelte.compiler.js`, shared by the build, Vitest and ESLint.
- A package that only gives styles (`tw-animate-css`, `shadcn-svelte`, the font) is a `devDependency`: the adapter leaves
  every `dependency` outside the server's bundle and cannot load a stylesheet there.
- Deprecated in 3 and still in use, to change before SvelteKit 4: `alias` of the configuration, `pushState` /
  `replaceState` and `invalidateAll` of `$app/navigation`.

## Routing and i18n

- SvelteKit filesystem routing under `src/routes`.
- Paraglide JS `^2.15.2` provides type-safe messages and localized URL routing.
- Locale strategy is `url`, `cookie`, then `baseLocale`.
- Greek is canonical at `/`.
- English is prefixed under `/en`.
- `/el` and `/el/**` redirect permanently to the Greek canonical URL without the locale prefix.

## Data and state

- TanStack Svelte Query owns remote/server state.
- Svelte 5 runes in `.svelte.ts` files own local app/UI state and preferences.
- Shared query defaults live under `src/shared/query`.
- Shared preferences and persistence live under `src/shared/preferences` and `src/shared/storage`.

## API contract and codegen

- The backend serves one OpenAPI 3.1 contract for all its modules
  (`servers[0].url = /api/v1`; every path carries its module segment, e.g.
  `/doctor/public/doctors`). Spec sharing model: **served + vendored
  snapshot**. This repo vendors a committed copy of the spec and codegen's
  types from that committed copy, so typecheck/CI work offline.
- `openapi-typescript` `^7` (devDependency) generates the types.
- `openapi-fetch` `^0` (runtime) is the typed client, wrapped by the shared
  building block at `src/shared/lib/api-client`.
- Generated output lives under `src/generated/api` (`openapi.json` +
  `schema.ts`), is tracked, and is never hand-edited.
- Scripts (Bun):
  - `bun run openapi:sync` — vendor the spec into `src/generated/api/openapi.json`.
    Primary source is the served URL derived from the API origin (override with
    `OPENAPI_URL`); local-dev fallback is a build-time file read of the sibling
    `../backend/openapi.json`.
  - `bun run openapi:types` — run `openapi-typescript` on the committed spec into
    `src/generated/api/schema.ts`. Also wired into `prepare` (like
    `paraglide:compile`) so types are present after install.
  - `bun run openapi:generate` — sync then regenerate types.
  - `bun run openapi:check` — CI drift gate: regenerate from the committed spec
    and fail if `schema.ts` is stale (mirrors the backend's `openapi:check`).

## Styling and UI

- Tailwind CSS `^4.2.2`
- shadcn-svelte `^1.2.7` (style reference / CLI for the `new-york` look)
- shadcn-svelte style: `new-york`
- UI components are in-house, built on the headless layer in
  `src/shared/lib/headless`. No external UI component library is allowed for new
  code. Bits UI is no longer a dependency (no `bits-ui` import remains in `src/`).
- Tailwind helpers: `clsx`, `tailwind-merge`, `tailwind-variants`, `tw-animate-css` (still imported by
  `src/routes/layout.css`, but no class of it is used: the kit's motion is its own CSS, U-12.2)
- Font: `@fontsource-variable/inter`
- Maps: `maplibre-gl` `6.14.0` (runtime, the owner's approval U-24.4 / U-26.3), only through the shared `MapView`
  (`src/shared/ui/organisms/map-view`): imported in the browser with `import()` once the map's box has a size, its
  CSS with it, never in a first bundle or on the server (`tests/architecture/map-bundle.test.ts`); the map's ONE look
  is `$shared/config/map`.
- Icons: the kit draws the application's Ionicons from local SVG paths in
  `src/shared/ui/icons/ionicon` (no package, U-03.3); older screens still use
  Icones through `unplugin-icons` and Iconify icon JSON packages.
- Storybook viewports (`.storybook/preview.ts`): `z375`, `z402`, `z744`, `z950`, `z1128`,
  `z1440`, `z1920`, `z2560`, chosen per story with `globals: { viewport: { value: 'z744' } }`
  or in the URL (`globals=viewport:z744;theme:dark`).

## Component workshop (Storybook)

- Storybook `^10.4.6` with the `@storybook/sveltekit` framework, which reuses the
  project `vite.config.ts` (design tokens, Tailwind v4, `unplugin-icons`,
  Paraglide) so stories render exactly like the app. Storybook has no SvelteKit
  server to inject runtime env, so `.storybook/main.ts` aliases
  `$app/env/public` to the shared stand-in `vitest-mocks/app-env-public.ts`
  (every `PUBLIC_*` setting keeps its default in stories).
- Stories are **Svelte CSF** (`@storybook/addon-svelte-csf`): `*.stories.svelte`
  files co-located next to each component, using `defineMeta` + `<Story>`.
- Addons: `@storybook/addon-a11y` (axe) and `@storybook/addon-docs` (autodocs via
  `tags: ['autodocs']`).
- Config lives in `.storybook/main.ts` (stories glob + addons) and
  `.storybook/preview.ts` (imports `src/routes/layout.css`, a Light/Dark theme
  toolbar that toggles the app's `.dark` class, and `a11y: { test: 'error' }`).
- Scope: every component under `src/shared/ui/**` (primitives, molecules,
  organisms, templates) plus a `Showcases/Registration form`. Doctor-specific
  components under `src/modules/doctors/**` are intentionally excluded (the
  kit's glob is scoped to `src/shared/ui/**`). 🔴 D-W62-CA (wave 6.2): a second
  glob, `src/modules/till/ui/**`, holds the till's PAGES whose live check on the
  web is their Storybook — screen 113 «Κάρτα σε εξέλιξη» (`Till/113 Card In
Progress`: its view component with the sample payments of `run.sample.ts`,
  every state, fixed counts), because the test server has no payment that runs
  and no provider is ever called. No other module has stories.
- Commands: `bun run storybook` (dev server on port 6006) and
  `bun run build-storybook` (static build to `storybook-static/`, git-ignored).
- Not yet wired: browser-mode story tests via `@storybook/addon-vitest` (would
  need `@vitest/browser` + `@vitest/browser-playwright` and a Vitest workspace) —
  deferred follow-up. Story `play` functions are authored as in-UI interaction
  demos but are not yet run headlessly.

## Testing and quality

- Current required checks:
  - `bun run check`
  - `bun run lint`
  - `bun run test` (Vitest, single run)
  - `bun run build` for routing, provider, config, env, or public UI changes
- Test stack in place:
  - Vitest `^4` (`vitest.config.ts`, jsdom)
  - Svelte Testing Library `^5` + `@testing-library/user-event`
  - `@testing-library/jest-dom` matchers (types in `src/vitest.d.ts`)
  - architecture contract tests under `tests/architecture` (i18n parity, the size scale and its parity, colours,
    touch targets, the generic shared UI, motion, pressable, the route mirror, the import boundaries, the modules'
    segments; `documentation/testing-strategy.md` «Architecture coverage»)
- Target test stack (not yet added):
  - Playwright for browser flows
  - the remaining architecture contract tests (the slice contract, leaf imports, the preferences' key)

## Notes

- Keep external dependencies intentionally low.
- Prefer SvelteKit and Svelte primitives before adding new framework-level libraries.
- Generated Paraglide files under `src/generated/paraglide` are not hand-edited.
- `components.json` is configured for future shadcn-svelte generation into the shared UI primitives layer.
