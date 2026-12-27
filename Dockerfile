# syntax=docker/dockerfile:1

# One image for every environment: each PUBLIC_* setting is read when the server starts (`src/env.ts`), never here.
# Memory: `vite build` is the heavy step and takes up to 2.5 GB. That fits a Docker VM of 12 GB beside the whole local
# stack, or one of 8 GB without the workers. With less memory free the build stops at once and starves no neighbour.
ARG BUN_IMAGE=oven/bun:1.3.13-slim@sha256:7e8ed3961db1cdedf17d516dda87948cfedbd294f53bf16462e5b57ed3fff0f1
ARG NODE_IMAGE=node:22.24.0-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e

FROM ${BUN_IMAGE} AS bun

# Bun installs and starts the scripts, Vite itself runs on Node: the pair that builds the site on a developer's machine.
FROM ${NODE_IMAGE} AS base
WORKDIR /app
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY package.json bun.lock ./

FROM base AS deps
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts

# Measured on 25/12/2026: the build passes with a heap of 1024 MB and holds about 1 GB more outside it.
# The count: when the Paraglide plugins do not load, the compiler warns, exits 0 and leaves a site without texts.
FROM deps AS build
COPY . .
RUN awk '/^MemAvailable:/ && $2 < 2500000 { print "This build needs 2.5 GB of free memory, the Docker VM has " int($2 / 1000) " MB."; exit 1 }' /proc/meminfo \
 && NODE_OPTIONS=--max-old-space-size=1536 bun run build \
 && test "$(ls src/generated/paraglide/messages | wc -l)" -gt 1000 \
 && find build/server -name '*.map' -delete

# The packages the server imports. The map is drawn in the browser only and is already inside `build/client`.
FROM base AS prod-deps
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production --ignore-scripts \
 && rm -rf node_modules/maplibre-gl node_modules/@maplibre

FROM bun AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000
COPY --from=prod-deps /app/node_modules node_modules
COPY --chown=1000:1000 package.json ./
COPY --from=build /app/build build
USER 1000:1000
EXPOSE 3000
ENTRYPOINT ["bun", "--no-env-file"]
CMD ["build/index.js"]
