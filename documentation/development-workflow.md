# Development Workflow

## Canonical workflow

- Use Bun for all project commands.
- Use SvelteKit/Vite for local dev, builds, and previews.
- Use Paraglide compilation as part of prepare/check flows.
- Keep generated Paraglide output under `src/generated/paraglide`.

## Command groups

- Install:
  - `bun install`
- Dev server:
  - `bun run dev`
- Verification:
  - `bun run check`
  - `bun run lint`
  - `bun run build`
- Formatting:
  - `bun run format`
- Preview production build:
  - `bun run preview`
- i18n generation:
  - `bun run paraglide:compile`
  - Its two plugins are files of this repository, `inlang-plugins/` (versions, licences and how to change one: its `README.md`),
    named by path in `project.inlang/settings.json`: the compile needs no network. Never an address there: without a network the
    compiler writes no texts and still exits 0. Guard: `tests/architecture/i18n-plugins.test.ts`.

## Envs and variants

Runtime envs:

- `development`
- `test`
- `preview`
- `production`

Web variants:

- `development`
- `preview`
- `production`

`appEnv` controls runtime behavior and env-scoped persistence. `appVariant` controls the deploy/build flavor. Do not use `NODE_ENV` as the app env or variant selector.

## Vite mode policy

Vite modes select env files:

```txt
.env
.env.local
.env.<mode>
.env.<mode>.local
```

Use these modes:

- `development` for local dev
- `test` for tests
- `preview` for preview/staging builds
- `production` for production builds

Client-visible values must use SvelteKit's public prefix, normally `PUBLIC_`. Every setting is declared in `src/env.ts`; private ones stay in server-only code (`*.server.ts`) and are read from `$app/env/private`.

Public runtime settings (all declared in `src/env.ts` and read through `src/shared/config/public-env.ts`, so a deployed value is picked up at runtime by the server and serialized to the browser without a rebuild; `import.meta.env` only exposes Vite's own values such as `MODE`, never `PUBLIC_*`):

- `PUBLIC_TENANT_SLUG` — the tenant every sign-in request names (default `edoctor-seed-main`, the seeded server's).
- `PUBLIC_API_BASE_URL` — the marketplace API base (`{origin}/api/v1`) used by both the SSR load and the browser, resolved by `getApiBaseUrl()` in `src/shared/config/api.ts`. A trailing slash is dropped; a missing or blank value falls back to `http://localhost:8080/api/v1` (the local seed-mock backend). Every deployed environment must set it, and the backend's `CORS_ALLOWED_ORIGINS` must include the web origin for the browser requests. Its origin joins each page's `connect-src` / `img-src` (see «Content-Security-Policy» below).
- A deployed site (`PUBLIC_APP_ENV` `preview` or `production`, also what a build without the setting is) does not START
  without an `https` `PUBLIC_API_BASE_URL` (`init` of `src/hooks.server.ts`): it used to read `localhost` in silence. To run a
  build on your own machine: `PUBLIC_APP_ENV=development bun run start`.
- `API_INTERNAL_BASE_URL` (private, optional) — the same API as the server reaches it inside the cluster
  (`http://<service>:8080/api/v1`). `handleFetch` sends the pages' own reads there; the browser keeps `PUBLIC_API_BASE_URL`.
- `PUBLIC_APP_ENV` — `development | test | preview | production`, resolved once at startup by `src/shared/config/env.ts`. A missing or unknown value falls back to the Vite mode, then `development`. It scopes the preferences key `edoctor.<appEnv>.preferences.v1`, which `src/hooks.server.ts` also writes into the theme pre-paint script of `src/app.html`.
- `PUBLIC_APP_VARIANT` — `development | preview | production`. A missing or unknown value is derived from `appEnv`.
- `PUBLIC_SUPPORT_EMAIL` — the support mailbox shown on the public account deletion page (`/account-deletion`, `/en/account-deletion`, the "Delete account URL" of the store listings), on the help centre's «Δεν βρήκατε απάντηση;» (`/help`) and in the footer. Read at run time by `getSupportEmail()` in `src/shared/config/support.ts` (a leaf import, not exported from the `src/shared/config` barrel), so a new value needs no rebuild. A missing or malformed value falls back to `support@edoctor.gr`.
- `PUBLIC_SITE_ORIGIN` — the site's public origin (`https://…`, no path), the base of every absolute address a page prints: the doctor's canonical address, `og:url`, the `hreflang` alternates and the shared link. Read at run time by `getSiteOrigin()` / `siteUrl()` in `src/shared/config/site.ts` (a leaf import). Never the request's `Host` (a header anyone sets) and never a relative `resolve()` result. A missing or malformed value (anything but a bare http(s) origin) falls back to `https://edoctor.gr`; every deployed environment sets its own (a local one may set `http://localhost:5173` for shared links that open locally). Outside a deployed site a page asked on `localhost` or `127.0.0.1` is sent to this origin when its host is another one (see «The web in the local Kubernetes» below).
- While prerendering, `$app/env/public` returns the build machine's values and they are frozen into the prerendered HTML (for example the preferences key that `src/hooks.server.ts` writes into the pre-paint script), while the browser then loads the runtime values from `/_app/env.js`, so a different runtime `PUBLIC_APP_ENV` would bring back the wrong-theme flash on load. Every page reads these settings through `src/shared/config/env.ts`, so keep pages server-rendered (none is prerendered today), or make the settings `static` in `src/env.ts` before prerendering one.

## Content-Security-Policy (U-243.2)

Every server-rendered page answers with a `Content-Security-Policy` header. Its guards live in `tests/architecture/csp-rules.test.ts`.

- **Where it is defined.**
  - `src/shared/config/csp.ts` holds the fixed directives (`mode: 'auto'`); `vite.config.ts` gives them to SvelteKit.
  - SvelteKit gives each answer a nonce for the scripts it writes itself.
  - The two pre-paint scripts of `src/app.html` (theme, doctor mode) carry `nonce="%sveltekit.nonce%"`. A new inline script there needs the same attribute.
- **`script-src`: `'self'`, the nonce, and `'unsafe-hashes'` with ONE hash.**
  - The hash is that of `this.__e=event`. Svelte's SSR writes that attribute on an `<img>` with `onload` / `onerror`, so that an event fired before hydration is replayed.
  - The policy never takes `'unsafe-inline'`, `'unsafe-eval'`, a wildcard or a scheme. A feature that needs one is redesigned instead.
- **`style-src`: `'self' 'unsafe-inline'`.** Svelte writes inline `style=""`. A nonce in `style-src` would switch `'unsafe-inline'` off, so SvelteKit adds none there.
- **Fixed origins:**
  - `connect-src` allows the map host (`src/shared/config/map.ts`, OpenFreeMap). MapLibre fetches its style, tiles, glyphs and sprites from there.
  - `worker-src 'self'` covers the map worker, a file of the build.
  - `frame-src` allows the two article-video templates (`articleVideoEmbedUrl`).
  - `img-src` is `'self' data: blob: https:`: photos come from the backend's storage provider, which the web does not know.
  - `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`.
- **Run-time origin.**
  - The API's origin comes from `PUBLIC_API_BASE_URL`, which is read at run time.
  - `src/hooks.server.ts` adds it to `connect-src` and `img-src` of each page's header, through `withPolicyOrigins` in `src/shared/lib/csp`. Only a bare http(s) origin is ever added.
- **A new external source** (a script, an API, a frame, a font) is added to `src/shared/config/csp.ts` in the same change, and measured live with the browser console's CSP errors at zero.

## The other security headers

`src/shared/lib/security-headers`, added by `src/hooks.server.ts` to every answer the server writes:

- `X-Content-Type-Options: nosniff`, and a `Permissions-Policy` that leaves open only what the site uses (the location, a
  video's full screen). A feature that needs another one (a camera) opens it there in the same change.
- `Referrer-Policy: strict-origin-when-cross-origin`, unless the page set its own (`/a/<token>`: `no-referrer`).
- `Strict-Transport-Security` for one year on a deployed site only; it does not speak for the subdomains.

## The built server in a container

- `bun run build`, then `bun run start` (`node build`), port 3000 (`PORT`).
- `/healthz` answers `ok` without asking the API: the container's readiness and liveness checks.
- Behind Google's load balancer: `KEEP_ALIVE_TIMEOUT=620`, `HEADERS_TIMEOUT=625` (it keeps its connections for 600 seconds, so
  a server that closes first gives random 502s), `ADDRESS_HEADER=X-Forwarded-For` with `XFF_DEPTH=2`.
- After a SIGTERM the process ends with its last request. A page rendered on the server must leave no timer behind: the query
  client's `gcTime` is `Infinity` there (`src/shared/query/query-client.ts`), five minutes in the browser, and a query sets no
  other than `0` or `Infinity`. Guards: its spec and `tests/architecture/server-timers.test.ts`.
- `/test-components` is a 404 on a deployed site.

## The web in the local Kubernetes

The folder `infra/`, beside `frontend/`, runs the built site with the API, its workers and the databases. Its commands
(`npm run up`, `status`, `down`) are in `infra/README.md`; the web itself needs no command, `up` prints the address to open.

- **Where its address comes from.** `infra/scripts/settings.mjs` finds the Mac's network address and writes
  `infra/.local/address.env`: `WEB_ORIGIN` (`http://192.168.1.10:5173`) and `API_ORIGIN` (`http://192.168.1.10:8080`), or
  `localhost` in both without a network. Every setting of the web derives from these two, none is written here by hand:

  | Setting                        | Value                    |
  | ------------------------------ | ------------------------ |
  | `ORIGIN`, `PUBLIC_SITE_ORIGIN` | `WEB_ORIGIN`             |
  | `PUBLIC_API_BASE_URL`          | `API_ORIGIN/api/v1`      |
  | `API_INTERNAL_BASE_URL`        | `http://api:8080/api/v1` |
  | `PUBLIC_APP_ENV`               | `development`            |
  - `ORIGIN` is read by the Node server, not by `src/env.ts`. Without it the server takes itself for `https`, the API refuses
    the `Origin` of its reads (403) and the pages come out empty.
  - `PUBLIC_APP_ENV=development` is what lets a build start with an `http` API.

- **The site and the API share one host.** The session cookie belongs to the host (the port does not matter), so a page on
  `localhost` with an API on the network address loses the sign-in without any message. `src/hooks.server.ts` therefore answers
  such a page with a 307 to the same path and query on `PUBLIC_SITE_ORIGIN` (`src/shared/lib/local-visit`). It never does so in
  `preview` or `production`, without `PUBLIC_SITE_ORIGIN`, for another host, for `/healthz`, or for anything but a GET or a HEAD.
- **Three features need `bun run dev` on `localhost`**, against the same cluster (`http://localhost:8080`, the default API). Vite
  takes 5174 while the cluster holds 5173; `PUBLIC_SITE_ORIGIN` stays unset there, so nothing is redirected.

  | Feature                                  | Why not on `http://192.168.1.10:5173`                                                                                                     |
  | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
  | Location («Κοντά μου», the office's pin) | The browser gives it only to a secure page: `https`, or `localhost`                                                                       |
  | Copy link (a doctor's, an article's)     | The clipboard has the same rule; the button does nothing. On `bun run dev` the copied link names `https://edoctor.gr`, the default origin |
  | Google sign-in                           | Google returns only to `https` or `localhost`, and its `g_oauth_nonce` cookie stays on the host that asked                                |

  Apple sign-in on the web needs `https` on a domain name: it works on neither, only on a deployed site.

## Suggested scripts

The current package has the core scripts. When env-specific scripts are added, use this shape:

```json
{
	"dev": "vite dev",
	"dev:preview": "vite dev --mode preview",
	"build": "vite build",
	"build:preview": "vite build --mode preview",
	"build:production": "vite build --mode production"
}
```

## Git hooks

Same shape as the eDoctor application's hooks. `frontend/` is one part of the repository `remedon`: `remedon/.githooks`
starts them when a commit or a push touches this folder.

- `.husky/pre-commit`: `bun scripts/check-secrets.mjs` (staged files, below), then `bun run verify:commit`
  (`bun run lint` + `bun run check`: Prettier, ESLint, svelte-check).
- `bun run lint` keeps a cache in `node_modules/.cache` (Prettier and ESLint, by file content), so a commit checks again
  only the files that changed. A new Node, ESLint, Prettier or lint config starts it over once.
- **`bun run lint` never builds the TypeScript program** (`projectService`): with it one commit took more than 30 minutes.
  The three rules that read types (`svelte/no-navigation-without-resolve`, `svelte/no-unused-props`,
  `svelte/require-store-reactive-access`) live in `eslint.types.config.js` and run with `bun run lint:types`, once before
  a wave is handed over; one part of it: `bun run lint:types src/modules/auth`. Guard: `tests/scripts/lint-commit-speed.test.ts`.
- `.husky/pre-push`: `bun run verify:push` (`bun run test` + `bun run openapi:check`).
- A red hook is fixed, never skipped: no `--no-verify`, no `HUSKY=0`.

## Secret check on every commit

- `.husky/pre-commit` runs `bun scripts/check-secrets.mjs` (backend D-132). It reads ONLY the staged files
  (`git diff --cached --name-only --relative --diff-filter=ACMR`, those of `frontend/` alone), from the index, and stops the commit on a key file (`.p8`,
  `.pem`, `.key`, `.p12`, `.keystore`, `.jks`), any `.env*` that is not a `*.example` template, a private key block, a
  Google service account JSON with a private key, an AWS access key id, a Google API key, a Twilio Account SID or Auth
  Token, a Slack token or webhook URL, or a GitHub token. It prints the file, the line and the kind, never the value; a
  placeholder (`AC000…`, `AKIAXXXX…`) passes.
- `PUBLIC_*` values reach the browser and are PUBLIC: never put a secret in one. A secret is read only by server code
  through `$env/*/private` (none exists today). Backend secrets: `backend/documentation/secrets-inventory.md`.
- `bun scripts/check-secrets.mjs --all` scans every tracked file (0 findings on 2026-10-16, 594 files).
- A false alarm is fixed in ONE place, `ALLOWED_FINDINGS` of `scripts/check-secrets.mjs`, with its reason. Never
  `git commit --no-verify`. Tests: `tests/scripts/check-secrets.test.ts`.
- **The hooks are turned on once per clone, at the root of `remedon`: `git config core.hooksPath .githooks`.** Where that
  is empty NO hook runs — neither `pre-commit` nor `pre-push`. The `husky` of `prepare` finds no `.git` in this folder and
  changes nothing.

## Final verification loop

- Before delivering any task that changes code, run `bun run check`.
- If `bun run check` reports errors, fix them and rerun until clean or report the blocker.
- For implementation work, run `bun run lint`.
- For routing, provider, config, env, or public UI changes, run `bun run build`.
- Do not say an error is fixed until the relevant verification command passes.

## Documentation workflow

- Permanent rules live in `documentation/`.
- Task-specific notes live in `docs/runs/<RUN_ID>/`.
- If implementation and docs disagree, update the stale side before delivery.
