# Haruki Toolbox Agent Guide

## Project Summary

Haruki Toolbox is a frontend-only project built with:

- Vue 3
- TypeScript
- Vite
- Bun
- Pinia
- Vue Router
- Vue I18n
- Tailwind CSS 4
- vite-plugin-pwa (custom Service Worker `src/sw.ts` via `injectManifest`: shell precache, network-first navigations, runtime caches)
- Playwright for E2E smoke tests

This repository is the web UI for the Haruki ecosystem. It integrates with Ory Kratos/Hydra/Oathkeeper, but it is not the backend repository.

## Source Map

- `src/main.ts`: app bootstrap, Pinia setup, auth/session bootstrap, i18n initialization
- `src/App.vue`: top-level app shell and retry of the account record
- `src/pwa.ts`: Service Worker registration, update policy (build-info polling, prompt / silent / forced updates, reload guard, chunk-load recovery), old-cache cleanup; pure decisions in `src/lib/app-update-policy.ts`
- `src/sw.ts`: the Service Worker (its own `tsconfig.sw.json`, WebWorker lib); talks to `src/pwa.ts` through `src/lib/app-update-protocol.ts`
- `src/core/`: app-wide router, HTTP and session infrastructure (`session/`: who is signed in, how a session starts and ends). It imports nothing from `src/modules` except the route tables
- `src/shared/`: shared stores, i18n, shared components, and the Sekai game-data layer (`src/shared/sekai/`: master-data loading/caching via a web worker, catalog helpers, asset endpoint/URL resolution, Service-Worker image cache recovery). Master data and music_metas come from the Haruki master registry's CDN face (`https://sekai-api-cdn.haruki.seiunx.com`, see `data-sources.ts`): `/v1/master/{region}/current` is the manifest (its `contentHash` is the IndexedDB cache version), listed files load from the immutable `blob/{sha256}`; an unlisted *required* file loads from `files/{name}.json` (so a manifest gap surfaces as an error), while an unlisted *optional* file is recorded as empty without a request, and music_metas from `/v1/metas/{region}/music_metas.json`. A tab holds the Web Lock of the version it reads (`master-version-in-use.ts`); superseded versions without one are deleted. All IndexedDB access goes through `src/lib/idb.ts`.
- `src/components/ui/`: reusable UI primitives (shadcn-vue style, `components.json`)
- `src/composables/`, `src/lib/`, `src/config/`: cross-feature composables, pure helpers (what the device can take: `getDeviceProfile()` in `src/lib/device-profile.ts`), and app config
- `src/modules/<feature>/`: feature-local `api`, `components`, `composables`, `lib`, `views`, and `routes`
- `src/types/`: shared API and domain typings; `.ts` files, since `skipLibCheck` skips `.d.ts`
- `scripts/`: repo tooling — `check-imports.mjs` (import guard), three Vite plugins (`cubism-core-plugin.ts` fetches and checks the Live2D Cubism Core, `page-scripts-plugin.ts` lets `index.html` ask for a page's scripts, `dev-services-plugin.ts` lets `bun run dev` use the deployed services), `sync-i18n-zh-tw.mjs` (writes the zh-TW messages), `build-unit-emblems.mjs` (regenerates `src/shared/sekai/unit-emblems.data.ts` from `assets/unit-emblems/*.svg`; see `assets/unit-emblems/README.md`), `build-sponsor-frame-previews.mjs` (renders the sample pictures of the sponsor frames), `verify-jp7-deck-engine.mjs` (JP 7.0 deck-engine validation against a private baseline; see `docs/jp-7.0.0-engine-validation.md`)
- `docs/`: JP 7.0.0 adaptation and deck-engine validation notes; `vendored-files.md` records source, licence and hash of every vendored build (checked by a test)
- `tests/`: Playwright browser tests against the dev server (`e2e/`), a production build (`pwa/`) and a real Kratos (`kratos/`)

## Runtime and Commands

Bun is the runtime and package manager (1.3.9 or newer; CI pins 1.3.14). Scripts from `package.json`:

- `bun i` — install dependencies
- `bun run dev` — Vite dev server (`bunx --bun vite`) on `http://localhost:5173`, against the deployed services. The page talks to the dev server alone; `scripts/dev-services-plugin.ts` passes the calls on under the site's address and translates addresses and cookies back (targets in `.env.development`). It handles real sessions: this machine only, other pages refused, no cookie or body in the log. Google sign-in, passkeys and security keys only work on the site's domain: sign in with a password, with an authenticator app if needed, and test passkeys with `bun run e2e:kratos`.
- `bun run build` — `check:imports` → `vue-tsc -b` → `vite build`
- `bun run build:edgeone` — `check:imports` + `vite build` without typecheck (the EdgeOne Pages build command in `edgeone.json`)
- `bun run preview` — `vue-tsc -b` + `bunx --bun vite preview`
- `bun run lint` — ESLint over the whole repository, tests included. It reads types, so that a promise nobody waits for is an error (in a component, only in its script)
- `bun run typecheck` — `check:imports` + `vue-tsc -b` (see "Type Checking")
- `bun run check:imports` — runs `scripts/check-imports.mjs` (see "Import Guard")
- `bun run check:unused` — knip: files, exports and packages nobody uses. Code that only its own test keeps alive counts as unused; an export made for a test says so with `@internal`
- `bun run test` — `bun test` (unit tests, `*.test.ts`); single file: `bun test path/to/file.test.ts`, by name: `bun test -t "name"`
- `bun run e2e` — Playwright tests in `tests/e2e/**/*.e2e.ts`; single file: `bunx playwright test tests/e2e/foo.e2e.ts` (add `--headed` / `--debug` as needed)
- `bun run e2e:pwa` — `tests/pwa/**/*.pwa.ts` against a production build and its Service Worker (`playwright.pwa.config.ts`; each test serves the build itself, `tests/pwa/site.ts`). Run it when changing the start-up, `src/sw.ts`, `src/pwa.ts` or the chunking. The build carries the real analytics property, so these specs run behind a dead proxy: keep it that way.
- `bun run e2e:install` — one-time `playwright install chromium`
- `bun run e2e:kratos` — `tests/kratos/**/*.kratos.ts` against a real Ory Kratos (`playwright.kratos.config.ts` starts it with `tests/kratos/kratos.yml` and serves the app with `vite --mode kratos`, `.env.kratos`). Needs the `kratos` binary of the production version with SQLite on PATH or in `KRATOS_BIN`; not part of CI. `SELFSERVICE_FLOWS_VERIFICATION_ENABLED=false bun run e2e:kratos verification` runs sign-up against a Kratos that does not verify addresses. Sessions are real and WebAuthn runs against Chromium's virtual authenticator; only the toolbox backend is mocked. Run it when changing sign-in, second-factor or session-level behaviour: the hermetic suite replays captured responses and cannot show what Kratos does with a session.
- `bun run quality` — lint, typecheck, check:unused and test, side by side

## Type Checking

`tsconfig.json` is a solution file with no sources of its own (`files: []`); `vue-tsc -b` checks each referenced project. Plain `vue-tsc --noEmit` on it checks nothing, so never go back to that.

- `tsconfig.app.json` — app sources: `src/**/*.{ts,tsx,vue}` except `*.test.ts` and `src/sw.ts`; DOM lib, no ambient `types`.
- `tsconfig.sw.json` — the Service Worker `src/sw.ts` with the WebWorker lib; whatever it imports must stay DOM-free.
- `tsconfig.test.json` — unit tests (`src/**/*.test.ts`), extends the app config and adds `bun` types. `@types/bun` stays at the version of Bun that CI runs.
- `tsconfig.node.json` — `vite.config.ts` and the Playwright configs with `node` types; `tsconfig.scripts.json` — `scripts/**/*.ts` with their tests, `bun` types added.
- `tsconfig.e2e.json` — `tests/e2e/**`, `tests/pwa/**` and `tests/kratos/**` (node types plus DOM for `page.evaluate` callbacks).
- The root `compilerOptions.paths` stays: `bun test` resolves `@/` through the root `tsconfig.json`.
- Module workers are checked with the DOM lib (the WebWorker lib conflicts with it); type their `self` with `DedicatedWorkerScope` from `@/lib/worker-scope`.
- Elements bound only through a template `ref="name"` belong in `useTemplateRef("name")` (in the component or its composable): vue-tsc does not count a string template ref as a use of a plain `ref()` variable.
- Fix type and lint errors properly; no `any`, `@ts-ignore` or rule switched off in place. A `@ts-expect-error` needs a reason and a genuine third-party typing gap.

## Build and PWA

- `vite.config.ts` groups chunks (`chunkGroups`, rolldown `codeSplitting`) so that little stands between a visitor and first paint: the entry loads `vendor-vue`, `vendor-base`, `vendor-ui`, `vendor-icons`, `app-shell` (the layout and what it imports), `app-boot` and the zh-CN core messages, and nothing else. A page's own code never belongs there: open dialogs from the layout through `defineAsyncComponent`, and import a part nobody has asked for yet through `loadAhead` (`src/pwa.ts`), whose failure neither reloads the page nor shows a message. The layout learns from `musicDock` (`@/modules/music-library/lib/music-dock`) when the player bar or the "add to playlist" dialog is needed, without loading either. The host speaks HTTP/1.1, six requests at a time, so what most pages share comes in a few files (`vendor-ui-kit`, `app-kit`, `catalog-list`, `catalog-common`, `sekai-indexes`) and only the rest is split by who uses it. `envPrefix` exposes both `VITE_` and `ENABLE_` env vars.
- The app is a PWA (`vite-plugin-pwa`, `strategies: 'injectManifest'`, worker source `src/sw.ts`, built as a classic IIFE to `dist/sw.js`; never rename it, every old registration points at `/sw.js`). The worker precaches only the navigation shell (`index.html` and root icons); the content-hashed `/assets/` build output is cached at runtime CacheFirst (`app-assets-v1`; an HTML page in place of a file is neither stored nor used, `src/lib/app-asset-cache.ts`), files with a fixed name (under `/assets/` and `/rank-border/`) StaleWhileRevalidate (`app-static-v1`), and Sekai/toolbox CDN images CacheFirst (`sekai-image-assets-v2`).
- `index.html` paints a skeleton of the layout's frame before any script runs, with the saved theme applied by an inline script; `src/main.ts` then starts the locale, the first page's chunks (`src/core/router/preload.ts`) and the session bootstrap together. Do not put an `await` in front of one of them; only the locale holds the mount back. `index.html` already asks for the scripts of the public pages people open directly (`DIRECTLY_OPENED_PAGES` in `scripts/page-scripts-plugin.ts`; the build fails when a listed view moves), and routes with `meta.masterData` (pages that download master data without being asked, so not the home page) start the data worker and its version check ahead. The skeleton stays until the first page is through its guard. When the app cannot start, `index.html` itself shows the message with the retry (`haruki:boot-failed`, a missing entry script, or 20 s without a page). Site storage may be blocked: open it with `openBrowserStorage` (`@/lib/browser-storage`) on the way to the first page.
- `/asset-manifest.json` lists what the background warm-up may download: chunks a visitor can reach by browsing, without the admin area, the story engine, the 3D engine and other pay-on-use views (`PAY_ON_USE_VIEWS`), what every page needs first. Messages of languages the reader does not use are skipped. The warm-up starts after the page's master data is there and leaves half of the connections free.
- Google Analytics (`src/lib/analytics.ts`) counts only the route patterns and parameters listed there, in production builds, and is not loaded before the first of them: a page that should be counted is added to the list. Google's tag also reports by itself, from the raw address (history changes, a `q`), so it stays switched off except within the calls of that file: nothing else may call `gtag` or clear the flag.
- Pictures and songs from the asset hosts are requested with `crossorigin="anonymous"` (`imageCrossOrigin` in `src/lib/sekai-image-hosts.ts`, bound before `src`; ESLint asks for it on every `<img>`): the login cookie stays out and the worker stores no error answers. `images.haruki.seiunx.com`, which only pages from before 9.56.0 still ask, sends no CORS header, so its cached answers are opaque and can pin a CDN error.
- Fixed pictures (character and attribute icons, card frames, honor layers) come with the site as WebP, in `public/assets/` and `public/rank-border/honor/`: `cwebp -m 6 -q 85 -sharp_yuv -alpha_q 100`, masks and pictures of a few pixels `-lossless -z 9`. Browsers keep them for a year under their name, so a changed picture gets a new name. `src/shared/sekai/site-pictures.test.ts` checks that every one the code names is there. The round attribute icons are SVG, redrawn from the game's 88 px pictures. The rarity stars stay WebP: a card list shows hundreds, and drawing them as SVG made a phone's scrolling about nine times the work; their SVGs are kept unused in `assets/rarity-stars/`. The home-screen icons stay PNG.
- Update policy: a new worker calls `skipWaiting()` + `clients.claim()`, and navigations are network-first (`/` fetched `no-cache`, precached shell only when offline or after 3 s), so a reload always lands on the deployed build. Open tabs poll `/build-info.json` (every 10 min, on becoming visible, on controller change): a newer commit shows the prompt, or reloads silently if the tab was hidden 15+ min with nothing to lose; a running version below `minSupportedVersion` is forced (1 min grace when there is). Something to lose is text in a field, or a hold: take one with `useAppUpdateHold(() => …)` for whatever a reload would destroy (playing audio, a secret shown once, unsaved edits outside a field), and check it in the page's spec with `isUpdateHeld` (`tests/e2e/app-update.ts`). Chunk-load errors reload once, or ask when something would be lost. All automatic reloads go through the sessionStorage reload guard (2 per tab towards one build, 2 per 10 min for missing chunks).
- `minSupportedVersion` comes from `package.json` `harukiToolbox.minSupportedVersion` and is written into `build-info.json`. Raise it in the same change as a deploy that breaks older builds (removed hosts or backend routes, changed API contracts).
- After activating, the worker probes open windows it has not seen announce themselves; windows that do not answer run pre-9.9 code and are reloaded. Pages answer in `installAppUpdateMessaging()`, which `src/main.ts` calls before any await.
- `edgeone.json` / `vercel.json` serve `/`, `/index.html`, `/sw.js`, `/build-info.json`, `/asset-manifest.json` and `/manifest.webmanifest` with `Cache-Control: no-cache`, and every path with the same security headers (`src/hosting-headers.test.ts` keeps the two files alike). Once the worker controls a tab, navigations get the headers of `/`: a header for one path reaches everybody only if the path is in the worker's navigation denylist.
- `Content-Security-Policy-Report-Only` in those two files names every host, socket and inline script the site uses; browsers only report so far. A new host, a new inline script or a change to the ones in `index.html` and `scripts/page-scripts-plugin.ts` has to be added there: `src/hosting-headers.test.ts` checks the hashes, and the browser tests send the same policy (`scripts/content-policy.ts`) and fail on anything it does not name. The tests replace every backend by one local address, so check a new production host by hand.
- Build-info checks only run in production builds, or with `VITE_APP_UPDATE_CHECKS=true` (set in `.env.e2e` for `tests/e2e/app-update.e2e.ts`).

## Architecture Conventions

- Keep feature code inside the owning module under `src/modules/<feature>/`.
- Keep `views/` thin. Move async logic, API orchestration, and reusable state into `composables/` or `lib/`.
- The deck form is one table, `src/modules/deck-recommend/lib/form-fields.ts` (default, parser and stored form per field); the page, "clear", the saved config, the result signature and the event planner derive from it. Its keys are stored in players' browsers: never rename one.
- Put app-wide infrastructure in `src/core/` only when it truly spans multiple features.
- Put reusable cross-feature state in `src/shared/stores/`.
- Reuse `src/components/ui/*` and shared components before introducing new UI primitives.
- A part of a page that loads on its own uses `useLatestRequest`, a list with pages `usePagedList` (`src/composables/`): both let only the latest request land.
- Values from outside are read with `@/lib/record-utils` (`isRecord`, `readNumber`, `parsePositiveInteger`, …) and `isSekaiRegion` (`@/lib/sekai-region`).
- Match the formatting/style of the file you are editing instead of reformatting unrelated code.

## Sekai Catalog Conventions

The catalog pages (`/cards`, `/events`, `/gachas`, `/music` list + detail) share one foundation; new catalog-like pages must build on it rather than re-implementing the pieces.

- **Shells and sections**: `src/shared/components/catalog/` — `CatalogPageShell` (list column: title row, toolbar, filters, results, footer), `CatalogDetailShell` (back/breadcrumb row, title row, loading/error/not-found states, document-title override), `CatalogDetailSection` (titled Card; `collapsible` sections emit `open` once — heavy/lazy data loads on that event, never on mount; `state` turns a failed load into an error with a retry instead of an empty section), `CatalogFilterPanel` (collapsed by default on phones, remembers its state per `pageKey`, shows removable `activeChips` while collapsed), `CatalogResultsBar`, `CatalogPagination`, `CatalogRegionSelect`, `CatalogCharacterPicker`, `CatalogStatusBadge`, `CatalogCountdown`, `CatalogEmptyState`, `CatalogErrorState`, `CatalogInlineError` (a filter or picker whose data did not load), `CatalogInfoList`/`CatalogInfoRow`, `CatalogEntityGrid`. A skeleton has the height of what replaces it (`CatalogHeroSkeleton` for a detail header, a kept row for a section that loads late) and is the slot of `CatalogDownloadProgress`, which lies on top of it.
- **Entity visuals**: `src/shared/components/Sekai*.vue` (`SekaiAssetImage` for any ordered-candidate image, `SekaiImage` for one address, `SekaiCardThumbnail`, `SekaiCharacterAvatar`, `SekaiUnitLogo`, `SekaiAttrIcon`, `SekaiRarityStars`) and `ImageLightbox`. They all route errors through `@/shared/sekai/image-recovery`; `handleSekaiImageError` returns `false` once retries are exhausted — only then switch to a placeholder.
- **Image viewer and editor**: `ImageLightbox` (`src/shared/components/ImageLightbox.vue`, its modes in `src/shared/components/image-lightbox/`, its own pure helpers in `src/lib/image-lightbox.ts`) is the interface only. Pages use `LazyImageLightbox`, which loads it when a picture is opened. The edit model, the Canvas renderer, the pixel filters, export and the crop / zoom geometry come from [`image-edit-kit`](https://github.com/seiunx-dev/image-edit-kit), installed from its release tarball like `pjsk-scenario-player`: a new operation or a rendering fix goes into that repository and arrives here with a version bump of the dependency. An edit is a list of operations replayed on the original picture; a mode previews its draft operation on top of the canvas of the committed ones and never changes that canvas.
- **URL is the state**: list filters/sort/page/size live in `route.query` through `useRouteQueryState(codec, …)` (`src/composables/`), with the page's codec in `lib/<module>-query.ts` (+ tests) built from `@/lib/query-codec` readers/writers. Layout preferences (grid/list view, art mode, filter panel open) are per-device localStorage values via `useCatalogViewPreference`, never query keys.
- **Scroll memory**: list routes carry `meta.scrollMemory`; the router then leaves scrolling to the page, which calls `useCatalogScrollMemory(ready)` and restores its position once real results rendered. A page that only writes its picks into the query (`/costumes`, `/cards/box`) carries `meta.keepsScrollOnQueryChange` instead, as a list of keys when it also links to itself (`/rank-border/detail`); without either flag the router scrolls to the top on every query change.
- **Data**: `useCatalogResource(region, key, files, build, options)` over `useSekaiCatalogStore` caches one built value per region + master version and keeps a small LRU of raw master arrays. Take cards, events, gachas, songs and characters from the canonical index resources: `useCardsIndex`, `useEventsIndex`, `useGachasIndex`, `useMusicsIndex` (`@/shared/sekai/indexes/use-*-index`, next to the pure helpers they are built from) and `useCharactersIndex` (`@/shared/sekai/catalog-resources`). Other resources declare their own `"<module>/<name>"` key exactly once with their file list and builder; builders return plain data (no reactivity, no asset URLs, no `t()`); region-conditional files go in `optional`. Account pages pass the account's server, or null while there is no account. For a one-off read use `useSekaiCatalogStore().readFiles()`. Pass `keepRaw: false` when nobody else reads the same raw files. The pages read the tens of megabytes of `cards` and `gachas` through small copies that the data worker stores next to them (`extracts`, `@/shared/sekai/master-extracts`), and a page to which one of them only adds something holds it back with `whenSettled(…)` as its `enabled`, so that what the page is about loads first. `music_metas` only comes with a request for it (`musicMetas: true`), so stored songs do not mean that it is there. Watch a region's state or the selected account with one source per value (`watch([() => a, () => b], …)`): a getter that returns a new array runs for every progress and error patch and every refreshed account list, and a load started from it never ends while the CDN is down or a read is refused. Never read `readSekaiMasterFile(s)` from a page: the store downloads a cached file again when its record is gone, a direct read returns nothing.
- **Labels**: enum values from master data go through `resolveSekai*Label({ t, te }, value)` (`@/shared/sekai/labels`) so unknown members render as raw text instead of i18n keys.
- **Game rules**: the game's closed lists (units, attributes, rarities, characters, area item targets, gates) live once in `@/shared/sekai/rules/`; a table with an entry per member is typed `Record<SekaiUnit, …>`. A member the game adds is shown under its raw name or reported, never dropped (`rules.test.ts`).
- **Data shape**: an index builder calls the checks in `@/shared/sekai/master-shape`. A file it cannot read fails like a download, so it is not cached as an empty catalogue; a field no row has and an unknown member go to the console.

## Import Guard

`scripts/check-imports.mjs` (`bun run check:imports`) is the first step of `bun run build`, `bun run build:edgeone` and `bun run typecheck`; a violation fails all of them. Types and `import()` count like any other import; tests are exempt from the layers.

A file imports from its own layer and the ones below it, lowest first:

1. `src/types`
2. `src/shared/i18n`
3. `src/lib`, `src/config`
4. `src/components/ui`, `src/composables`
5. `src/shared/sekai`, `src/shared/stores`, `src/shared/lib`, `src/core/http`, `src/core/session`, `src/pwa.ts`, `src/pwa-asset-warmup.ts`
6. `src/shared/components`
7. `src/modules/<feature>`
8. `src/core/router`, `src/account-data-stores.ts`, `src/App.vue`, `src/main.ts`, `src/sw.ts`

Between modules:

- A module may use another one's `api`, `lib`, `routes.ts` and types. Its views, components and composables are its own: one that a second module needs goes to `src/shared/`. The existing exceptions are listed in the script (`BORROWED`), and that list only gets shorter.
- Modules must not depend on each other in a cycle, directly or through a third one, and neither may files. Code that two modules need from each other belongs in `src/shared/` (game data: `src/shared/sekai/`).
- Import the concrete file (`@/modules/<feature>/components/X.vue`, `./api/user`). There are no module barrels (`index.ts`): a barrel pulls everything it names into the importer's chunk, so an edit to one page rehashes the chunks of the others.

Also checked: `@/` instead of `../../`, the router imported by `src/main.ts` only (elsewhere use `useRouter()` or take the router as an argument), axios only in `src/core/http` (elsewhere its types and `isAxiosError`), and no page reading `readSekaiMasterFile(s)` itself.

## HTTP, Auth, and Session Rules

- For business API requests, use `request()` from `src/core/http/call-api.ts`.
- Do not hardcode API or auth origins in feature code.
- API base URL is resolved centrally by `useSettingsStore().resolveApiBaseUrl(path)`: the endpoint the person selected, except for OAuth, admin and transfer-code paths (`isDirectOnlyPath` in `src/core/http/url.ts`), which always use the direct host, never the CDN. WebSocket URLs ask the same function.
- Kratos browser flows belong in `src/modules/auth/lib/kratos.ts` and related auth composables, whoami and logout in `src/core/session/kratos-client.ts`; none of them goes through `request()`.
- The backend sends the recovery mail (`POST /api/user/reset-password/send`, `src/modules/auth/api/recovery.ts`); its link opens `/user/recovery?flow=…`, where the code is entered. Without a flow the page shows its own address form (`RecoveryEmailForm.vue`), not the one of Kratos; `resolveRecoveryStep` (`src/modules/auth/lib/recovery-flow.ts`) decides what is shown. Never tell whether an address has an account.
- What an app sends people here for (Hydra login, consent and sign-out requests) is read and answered in `src/modules/oauth-provider`; the pages in `user-settings` only render it. How recent a sign-in must be is the backend's call (`fresh_login_required`; an older backend says nothing and any session will do), and signing in again starts from a button, never by itself, so it cannot go round.
- Kratos sends every UI text (flow and field messages, node labels, error-page reasons) in English with a stable numeric id. Render them only through `localizeKratosMessage` / `describeKratosFlowError` (`src/modules/auth/lib/kratos-messages.ts`), which translate by id into the core bundle's `auth.kratos.text.<id>` and keep the English as the fallback; never show `meta.label.text` or `messages[].text` directly, and tell buttons apart by label id or node name, not by label wording. The id inventory is `kratos-text-ids.ts` (Kratos v26.2.0); when the deployed version changes, add new ids there and refresh the captured responses in `tests/e2e/fixtures/kratos/`, which `tests/e2e/kratos-i18n.e2e.ts` renders and checks for leftover English.
- Show an error through `describeError` / `extractErrorMessage` (`@/lib/error-utils`), or `describeErrorCause` for the line under a headline. Only a `TranslatedError` (`@/lib/translated-error`) is shown in its own words; the text of any other error is for developers. An error while a page renders is caught by `ErrorBoundary`; put one around whatever else must not take the page down, a lazy part inside a lazy part included.
- `request()` defaults `skipErrorToast` to `true`; features should opt into local, user-meaningful toasts where appropriate.
- `request()` retries GET/HEAD/OPTIONS once by default on 5xx, timeout or network errors (override with `retry`), never before the time a refusal names. `readRetryAfter` (`@/lib/retry-after`) is the one reader of that time, for pollers too: the gateway hides the `Retry-After` header from the page, so it also looks in the body. `useRetryWait` counts it down on a button. On a 401 for a signed-in user (unless `skipAuthRedirect`) Kratos is asked once for all refused requests (`checkLiveSession`): no session ends it here and goes to the sign-in page, a session that owes its second factor goes to that step, another account reloads the page, and no answer changes nothing.
- Give a plain `fetch` a time limit: `signal: AbortSignal.timeout(ms)`, or `fetchWithTimeout` (`src/lib/fetch-with-timeout.ts`) when the caller has a signal of its own. Both cover the body; a file of some 100 KB and more is read with `readWhileArriving`, which starts the limit over with every piece, so a slow line is not cut off.
- The event tracker answers public data over HTTP (`rank-border/api/rank-border.ts`) and pushes over one ticketed socket per address (`api/tracker-socket.ts`). Pages follow an event through `createTrackerRealtime` (`rank-border/lib/tracker-realtime.ts`), which owns reconnecting, and read through the refresh gate; both have to be disposed with the page, the gate first.
- The admin area needs a Kratos session that passed a second factor (AAL2): the backend refuses every `/api/admin/` request without one, and the route guard checks it after the role (`src/core/session/assurance.ts`). Kratos owns the level; the app reads it from `GET /sessions/whoami` (`fetchKratosSessionState`), asked once per document. A session that passed only its first factor on an account with a second one is the state `second-factor-required` (whoami answers 403 `session_aal2_required`): Kratos and the backend treat it as signed out, and a plain login flow on it answers "already signed in", so the sign-in page starts the flow with `aal=aal2` instead (also on `/user/login?aal=aal2&redirect=…`). An account with no second factor goes to the two-step settings page with `?aal2_redirect=<path>`, which says why it opened and continues to that page once Kratos reports the new level. The return target of a second-factor sign-in carries `_aal2=1`; arriving with it and still below AAL2 stops with a toast instead of going round again. A refused admin request is never sent again after the verification.
- In the settings flow, `passkey` (signs in without a password, AAL1) and `webauthn` (a key for the second step, AAL2) are separate Kratos credentials with separate nodes: a passkey never switches on the second step, and `hasSecondFactorMethod` does not count it. Do not make a passkey count as the second factor in the app or the backend. Measured on Kratos v26.2.0: someone who has only the password of an account with a passkey can sign in, open the settings and add a passkey of their own, and Kratos records that the same way as a passkey sign-in (`authentication_methods`), so any rule built on "the session used a passkey" is as weak as the password. An account with an authenticator app is not open to this: Kratos then refuses whoami and the settings until the second factor is passed.
- The second step the pages steer to is the authenticator app. The `webauthn` group is presented as 硬件安全密钥, for keys such as a YubiKey: a device or password manager that already holds the site's passkey would need a second credential for the same site, which some refuse or offer as overwriting the first (Bitwarden keeps one passkey per login item). The two-step settings page lists the second-step methods first and passkey sign-in last.
- `src/core/session/`, `src/App.vue`, and `src/shared/stores/user.ts` are a sensitive cluster. Partial Kratos session data is not a full substitute for synced toolbox user data.
- A session ends only through `endSession(cause)`: a sign-out asks Kratos first, and one that fails there rejects, changes nothing and is offered again. `endSession` also deletes what the browser keeps about an account; code that caches such data registers it in `src/account-data-stores.ts`, and stores an answer only when `currentSessionEpoch()` is still the one the request started with.
- When hydrating from a fallback Kratos session, preserve cached user context unless the session is definitely gone. Otherwise post-login sync paths that depend on `userId` can break.
- Somebody who signs in for the first time has no toolbox account until the e-mail address is confirmed: `/api/user/me` answers 401 while whoami is active with an unverified address. Only both together set `isVerificationRequired`, and `src/core/session/email-verification.ts` then leads to `/user/verification` with the page they came for in `return_to`. A record with `emailInfo.verified: false` is an account whose address was changed; it stays usable. The backend mails and checks the code (8 digits); an address with `?flow=` still belongs to Kratos and its own form (6 digits), and never both at once.

## State and Persistence

- `useUserStore()` is the source of truth for current user/session state. `sessionStatus` is `checking` until the backend or Kratos has answered and `unknown` when neither did: show a neutral placeholder (`isSessionPending`), and treat only `signed-out` as signed out. Key requests on `activeUserId`, not on `userId`, and list game accounts from `activeGameAccountBindings` on a page that opens without a session: the account a tab remembers may not be the one that is signed in, and both are `null` until that is known.
- `settingsSyncState` is meaningful. If you change bootstrap or sync flows, verify how it affects `App.vue`.
- `useSettingsStore()` owns endpoint selection, theme, and locale.
- Theme and locale are persisted (`pinia-plugin-persistedstate`); do not add duplicate persistence elsewhere without a strong reason.
- Avoid clearing the user store on recoverable bootstrap errors unless you are certain the session is invalid.

## Routing Rules

- Route definitions live in the owning feature's `routes.ts`; `@/modules/web/routes` collects them and `src/core/router/` builds the router from that tree and installs the guards.
- Use route `meta.titleKey` values for page titles when adding routes.
- Respect `requiresAuth`, `requiresAdmin`, `requiresSuperAdmin`, and `guestOnly` semantics already handled by `src/core/router/guards.ts`. Only these routes and those with `waitsForSession` wait for the session (at most 4 s); every other page opens at once and follows the store.
- If you change auth routing, review existing auth flow code in `src/modules/auth/` carefully first.

## UI and UX Expectations

- Prefer `<script setup lang="ts">` for Vue components.
- Keep forms, dialogs, and toasts consistent with surrounding modules.
- Copy is kept short; users have said the site explains too much. Text earns its place only if it tells the reader something the title, the label and the control do not already say:
  - A page keeps one short line under its title saying what it is for (a phrase, not a list of its features), and each tool on the home page keeps its one-line description: the owner wants those. A section heading inside a page has no description unless reading it changes what the user does.
  - A field or a settings row has help text only when a wrong choice is likely or costly; otherwise the label (and an example in the placeholder) is enough. Never describe how a standard control works ("click to…", "you can…", "supports…").
  - Detail that only some users need some of the time goes behind something they open (a fold the page already has, a tooltip on the value it explains), not into always-visible text.
  - An empty or failed state is one sentence that says what to do next, plus the action.
  - Warnings about something irreversible, shown-once or unsafe stay, as short as they can be.
  - When shortening, cut filler first (请、您可以、支持、用于、please, you can, allows you to), keep numbers, limits and names.
  - Final periods: a string that is one sentence or a fragment ends without "。"/"." — titles, labels, buttons, placeholders, hints, descriptions, toasts, errors, empty states and tooltips alike. A string of two or more sentences ends every sentence, the last one included. Judge each locale's own text (zh "操作失败，请稍后重试", en "The action failed. Try again later.") and each plural branch separately. Never change "？！…：" endings, an abbreviation's period ("ver.", "feat.") or a proper name (「25时，Nightcord见。」). Items of one list are punctuated alike: if any item has two sentences, every item ends with a period. Keep the period when the template puts more text after the string in the same paragraph (another string, an inline link, a joined array); better still, merge such pieces, and any `…Prefix`/`…Suffix` fragments, into one `<i18n-t>` message. The legal pages (`legal.*`) and the about page (`navigationPages.about.*`) are prose and keep normal punctuation.
- A dialog is `DialogContent` holding a `DialogHeader`, a `DialogBody` and (when it has actions) a `DialogFooter`, all from `@/components/ui/dialog`. The header and footer stay put; only `DialogBody` scrolls, and it owns the padding. Pick the width with `size` (`sm` 28rem, `md` 35rem — the default, `lg` 45rem, `xl` 60rem, `2xl` 72rem) and add `tall` for a picker whose list is filtered; do not pass `max-w-*`, `max-h-*`, `overflow-*` or padding classes to `DialogContent`. A `<form>` that spans the body and the footer is `class="flex min-h-0 flex-1 flex-col"`. A toolbar that must not scroll (a picker's search) sits between the header and the body as a `shrink-0` row with a hairline below. No icon before the title, and none on Cancel/Save/Close buttons (a spinner on the pending one is fine). Give every dialog a description: a visible `DialogDescription`, or the `description` prop for a screen-reader-only one. Two dialogs lay out their own content inside `DialogContent` because they are not a header over a body: the settings dialog (a side menu beside its pane) and the search palette (a field, a scope row and a list).
- Confirmations go through `@/shared/components/ConfirmDialog.vue`, not hand-rolled `AlertDialogAction` buttons (those close on click, so a failed request drops the user back with only a toast). Pass the action as `:on-confirm` (a function returning a promise); the dialog shows a spinner, blocks Escape/outside/cancel while pending, closes on success and stays open with the error inline on rejection (a toast when the page was left meanwhile). Give the action `throwOnError: true` (`runAsyncAction`, the admin user-detail `runAction`/`runTask`) so it rethrows instead of toasting. `non-dismissable` is for shown-once secrets/tokens: only its "I have saved it" button closes it.
- A cancelled admin password prompt rejects with `AdminReauthCancelledError` (`@/lib/admin-reauth`): nothing ran, so it must not be reported. The toast helpers (`runAsyncAction`, `toastErrorWithExtractedMessage`, the admin user-detail runners) and `ConfirmDialog` already skip it through `shouldReportError` (`@/lib/error-utils`); check it before any hand-written error toast.
- Settings-style pages and dialogs are built from `@/shared/components/settings`: `SettingsGroup` (a titled, divided list; `surface="card"` on a page, the default faint fill inside a dialog), `SettingsRow` (icon well, label, help, control on the right), `SettingsLinkRow` (a whole-line link or button; `href` for an external link) and `SettingsFacts`. One border level only: do not put a card inside a card.
- Admin pages share a kit in `src/shared/components/admin` (never in `src/modules/admin`, which aggregates every admin route and would make each page depend on all of them): `AdminStatGrid` + `AdminStatTile` (count-up figures, optional sparkline and trend), `AdminSparkline`, `AdminMeterList` (share bars), `AdminPanel` (titled block with `actions` and `footer` slots) and `AdminPagination`; the geometry and the list paging helpers live in `src/shared/lib/admin`. A statistic shows only what a backend response carries, and a figure counted from the rows on screen says so ("本页"). Motion plays once per load and is off under `prefers-reduced-motion`.
- An account can have no confirmed address: admin answers then carry `<user id>@unconfirmed.invalid`. Show an account's address through `describeEmail` (`@/lib/email`), which says so, and prefill or compare it through `confirmedEmail`.
- Lay out by the component's own width with container queries (`@container` + `@min-[…]:`) rather than viewport breakpoints wherever a block can sit beside a sidebar or inside a dialog.
- Text that can carry a long unbreakable token (backend or Kratos messages, URLs, ids) needs `min-w-0` on its flex/grid item and `[overflow-wrap:anywhere]`; `break-words` alone does not shrink a flex item, so the token pushes the layout wider than its card.
- The page does not bounce at its ends with a mouse or trackpad (`overscroll-behavior-y: none` in `style.css`): the macOS bounce carries sticky bars off the window. Touch devices keep it.
- The scroll-to-top/bottom buttons hang off the layout's bottom dock (`WebLayout.vue`, above the music player). A page with its own bottom bar marks it `data-page-bottom-bar` so the buttons move up past it on narrow screens.
- Use `vue-sonner` for toast feedback.
- Maintain responsive behavior for both desktop and mobile.

## Internationalization

- Three locales: `zh-CN` (default), `zh-TW`, `en-US`. Messages are split into lazy per-feature bundles (`core`, `catalog`, `deck`, `rank`, `tools`, `user-settings`, `admin`, `tickets`, `public-pages`); files live at `src/shared/i18n/messages/<locale>/<locale>-<bundle>.ts`. The `catalog` bundle (routes `/cards`, `/events`, `/gachas`, `/music`) holds the page-level namespaces `cardCatalog`, `eventCatalog`, `gachaCatalog`, `musicCatalog`; the shared shell strings (`catalog.*`) and every game enum label (`cards.unit/attr/rarity/supply`, `events.type`, `gachas.type`, `musicLibrary.difficulty`, …) stay in `core` because other features render them.
- All user-facing text is a message, reused where one fits, and must exist in all three locales, in the same bundle file. Write zh-CN and en-US by hand; zh-TW is generated from zh-CN by `bun scripts/sync-i18n-zh-tw.mjs` (OpenCC s2twp), which converts every string again on each run. Never edit a zh-TW file: a wrong term is corrected in `TERM_FIXES` or `SCOPED_TERM_FIXES` of that script.
- `core` loads at boot; other bundles load per route prefix via `src/shared/i18n/bundles.ts`. A new top-level route prefix needs a mapping there, or its non-core strings won't load.
- Name keys after the owning module. A message nothing asks for fails a test (`unused-keys.test.ts`); a group whose keys are put together at run time counts as used.

## Testing and Validation

Run the smallest relevant set (see "Runtime and Commands"), and for broad changes `bun run quality` and `bun run e2e`.

- Add or update `*.test.ts` files when changing pure helpers, normalizers, or domain mapping logic.
- Consider Playwright coverage when changing routing, auth redirects, bootstrap behavior, or page-level flows. A spec imports `test` and `expect` from `./test`, which also fails on an error thrown in the page or a message that does not exist (a spec that provokes one takes it out of `pageErrors`), and signs in with `signIn(page, account)` from `tests/e2e/session.ts`; with every service unreachable the session is unknown, not signed out (`visitSignedOut`).
- `bun run build` is a good final confidence check for larger UI or type-heavy changes.
- A file that no unit test loads is counted as uncovered in Sonar unless `sonar-project.properties` names it. That list only gets shorter.
- The Playwright web server runs Vite under node on purpose (`./node_modules/.bin/vite` in `playwright.config.ts`): under the bun runtime it hangs before listening on linux-x64 CI runners.

## CI

`.github/workflows/ci.yml` is a thin caller of the shared templates in [seiunx-dev/ci-templates](https://github.com/seiunx-dev/ci-templates) (`@v1`):

- **Web** (`node-ci.yml`): install; lint, typecheck and `check:unused` side by side; `bun test` with lcov coverage; `vite build`; then Playwright e2e and e2e:pwa (chromium, browsers cached). Bun is pinned to 1.3.14 in the caller (1.4.0 breaks the Playwright webServer on linux-x64).
- **Sonar** (`sonar.yml`): scans with the lcov artifact from the Web job (the tests are not rerun); skips green on Dependabot and fork PRs, which get no `SONAR_TOKEN`.
- **Workflow lint** (`actionlint.yml`).
- **CI OK**: the aggregate job and the only check to require.

Rules:

- Reuse the shared templates first. Add a custom job or step only when a template genuinely cannot meet the need, keep it in the caller file, and comment why.
- Template bugs and missing features get fixed upstream in seiunx-dev/ci-templates, not patched around here.
- Deployment is not done by CI: Vercel / EdgeOne Pages build the site from the repo (`vercel.json`, `edgeone.json`).

## Common Pitfalls

- Do not hand-roll `<img>` error handling for Sekai/CDN images: the Service Worker caches them CacheFirst, the image host's errors included, so recovery must go through `@/shared/sekai/image-recovery` (purge + cache-busted retry). On the China CDN route, a failing host (network error, timeout or 5xx, found by a HEAD probe in `@/shared/sekai/asset-image-fallback`) moves an image to the same path on the global host first; a 404 never does.
- Scenario files have the same path in every region but one: EN keeps the card scenarios in `startapp/character/member_scenario/` instead of `member/`. Ask `scenarioPathsIn` (`story/lib/story-catalog.ts`) for a region's paths.
- The `ScenarioId` inside a scenario file is not always the episode's (a working title, another event's number). Everything on the asset host is filed under the episode's id, so `useStoryPlayback` puts that one in before the player sees the file.
- The story player (`pjsk-scenario-player`) preloads every file of an episode into the HTTP cache before it plays, and its resolver's `fallback()` (`src/modules/story/engine/urls.ts`) moves any load to the global host when the China CDN fails; keep new story asset URLs on that resolver.
- A story's shared part voices (`partvoice_*`) are looked for in the speaker's own packs first (`partVoiceDirs`), then in the packs of every character that appears in the scenario, by the library's `sharedVoicePaths` rule: a line can have no speaker, and its suffix does not name its pack. The runtime hands that function to `createStoryResolver`; `urls.ts` imports only types from the library, so pages that build story URLs do not load the player.
- Data a page hands the viewer as a file goes through `downloadFile` (`src/lib/download-file.ts`), and a table through `toCsv` (`src/lib/csv.ts`): it writes the UTF-8 mark Excel needs, and writes text that starts with `=`, `+`, `-` or `@` as text, because cells can hold player names. Column titles are i18n strings; times are a local `YYYY-MM-DD HH:mm:ss` column plus the raw timestamp. The exports so far: the standings and a trace on the rank border pages (`rank-border/lib/export.ts`), and the Suite in the user data settings (`user-snapshot/export.ts`), which is what the backend's key allowlist serves, not the raw upload.
- Only the Live2D costumes an episode is about to need stay in memory: `CostumeWindow` (`story/engine/costume-window.ts`) drives the player's private stage members, and `costume-window.test.ts` checks that an update of the library still has them. A costume that fails or is late never stops the story: the character joins when it arrives. The Cubism Core comes from our own origin at a pinned hash (`story/engine/cubism-core.ts`), fetched by the build and never committed: its licence allows shipping it with the app, not putting it under this repository's.
- Everything that makes sound claims the page's one audio slot with `useAudioExclusive` (`src/composables/`) and gives it up when it stops. The 3D viewer's kernels are created and destroyed only by `KernelOwner` (`costumes/lib/kernel-owner.ts`), one canvas each; it also holds the content lease (`costume-content.ts`) a kernel reads from, which goes back only after the kernel is destroyed.
- Markup written by hand goes through `html` and `setHtml` (`src/lib/html.ts`), which escape every value; ESLint rejects `v-html` and other HTML sinks.
- Interactive story BGM (CRI block cues such as `bgm90013`: an intro, looping sections, transitions) has a block sequence beside its flat track, written by the asset updater: `<cue>/<cue>.sequence/sequence.json` and one MP3 per note. The resolver's `bgmSequence` names it; a 404 there is the usual answer (most cues are ordinary tracks), and a cue without a descriptor plays its flat track. The library fetches the waves as their blocks come up, so they are not part of the episode preload.
- The site-wide music player (`useGlobalMusicPlayer`) knows one song; what plays next lives in `useMusicQueue` (same folder, its rules in `player/play-queue.ts`). Start a song only through the queue (`playNow`, `playAll`, `enqueue`, `enqueueNext`); `player.play` is for the song already loaded (resume, change singers). Queue items are references (`region`, `musicId`, optional pinned `vocalId`): a song's audio, filler and versions all come from that one server, because vocal ids and `fillerSec` differ between servers. The track is built when the song comes up (`queue-track-resolver.ts`) and the following one ahead of time, so the change at the end of a song happens inside the `ended` event on the same audio element (a locked phone lets only that element carry on). The queue lives in sessionStorage: it survives a reload, restored paused without fetching audio, and ends with the tab.
- Playlists (`usePlaylists`, `api/playlists.ts`, pages under `/music/playlists`) live on the account: every button that needs one goes through `usePlaylistLoginGate`, and "add to playlist" is one dialog mounted in the layout, opened with `requestAdd`. A playlist belongs to no server: an item keeps the server it was added from, and is shown and played from the viewer's server when that server has the song (`playlistItemsToQueue`). Favorites is the built-in playlist behind the heart; the backend stores its name as `Favorites`, so pages name it themselves. Reordering sends the whole order with the `revision` last returned, one write at a time; a refused write reloads the playlist. Lists of fixed-height rows reorder through `useRowReorder`.
- The static chart is drawn with plain shapes first; `lib/chart-pictures.ts` (music library) then puts the note skin and the jacket in as `data:` URLs, because an SVG drawn into a canvas ("save image") loads nothing. Never give the engine a real address. The skin is the game's `live/note/custom01` in the jp files of the asset hosts; the China host does not carry it, so here a 404 does ask the global host.
- Song lyrics (`lib/lyrics.ts`, `useSongLyrics`) are the `playback/` set of the sekai-lyrics project, mirrored under `sekai-lyrics/` on the asset hosts: a manifest (`version.json`, song id to content hash) and one file per song. They are keyed by song id only and their timestamps are on the audio file's own clock, filler included: compare them with `state.mediaTime`, and seek with `line.start - track.fillerSec`. A version whose length differs from the lyrics' by more than a few seconds is shown without following (`lyricsFollowAudio`). `VITE_SEKAI_LYRICS_BASE_URL` points development at another copy.
- Transfer-code (inherit) uploads are backend jobs (`src/modules/tools/api/inherit.ts`): followed over a ticketed WebSocket with HTTP polling as fallback (`lib/inherit-job-connection.ts`), confirmed with the Toolbox sign-in password or, for accounts without one, a vault PIN (which one is `resolveUnlockMode` in `lib/inherit-vault.ts`: the live vault key status first, the job's creation-time `unlock` hint only as fallback), and their new transfer code lives in the owner's encrypted vault. Whether the entered code still works comes from the job's `code_state` (`enteredCodeValidity`), never from an error text. Never put a transfer code, its password or an unlock secret in browser storage; only the followed job id is kept (`lib/inherit-job-storage.ts`).
- Do not commit generated artifacts like `dist/`, `coverage/` or Playwright `test-results/`.

## Recommended Change Checklist

Before finishing a non-trivial change, verify:

1. The change lives in the correct module or shared layer.
2. New strings exist in all three locales (zh-TW via the sync script is fine).
3. API calls use the shared request/auth patterns.
4. Session/bootstrap behavior still preserves valid user context.
5. `bun run quality` and the browser specs of the change pass.

## Commit Message Format

All commits must follow `[Type] Short description`:

- Allowed types: `[Feat]` (new feature), `[Fix]` (bug fix), `[Chore]` (maintenance, refactor, deps, build), `[Docs]` (docs-only).
- Description must start with a capital letter.
- Use imperative mood ("Add X", not "Added X").
- Do not end the subject line with a period.
- Keep it short.
- When an agent authors the commit, append a `Co-Authored-By:` trailer identifying the agent (blank line between subject and trailer).
- Version bumps (`version` in `package.json`, `major.minor.patch`): **patch** for `[Fix]`, **minor** for `[Feat]`, **major** for breaking changes. `[Chore]`/`[Docs]` commits normally do not bump. When several commits ship together, one bump for the batch is enough.

Examples (from this repo's history):

- `[Feat] Add hydra oauth2 flow`
- `[Fix] Sidebar option big gap issue in Safari`
- `[Chore] Add AGENTS.md and copilot-instructions.md`
- `[Docs] Update CLAUDE.md with commit format`

## Release notes

Release notes follow the org standard in [seiunx-dev/ci-templates/RELEASE_NOTES.md](https://github.com/seiunx-dev/ci-templates/blob/main/RELEASE_NOTES.md) and are written in English.

- Title every release with the tag only, for example `v9.4.0`.
- Publish tags with an `-alpha`, `-beta` or `-rc` suffix as pre-releases and every other tag as a regular release; every tag gets a release.
- Omit empty sections, and end every item with its PR number `(#123)`, or the short commit SHA when there is no PR.
- No workflow publishes releases here; if a release is created with GitHub's auto-generated notes, rewrite them to the standard right after it is published.
