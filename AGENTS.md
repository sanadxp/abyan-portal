# Abyan Portal — AGENTS.md

## Project Identity
React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Leaflet + ECharts
Backend: Node.js (http module, no Express) + SQLite (node:sqlite)
Vitest for tests. Arabic UI, English code.

## Build & Run
- `npm run build` = `tsc -b && vite build`
- `npm run dev` = Vite dev server
- `node server/index.mjs` = production server on :3001
- `node --check server/*.mjs` = syntax check backend
- `npm test` = Vitest (unit + integration, 155 tests)

## Environment Overrides (server)
- `DB_PATH`, `AUDIT_DB_PATH`, `PUBLICATIONS_DB_PATH`, `NEWS_DB_PATH`
- `PUBLICATIONS_FILES_DIR`, `NEWS_FILES_DIR`
- `SEED_PATH` (defaults to `src/data/projects.json`)
- `LOGIN_MAX`, `SUBMIT_MAX`, `LOGIN_WINDOW_MIN`, `SUBMIT_WINDOW_MIN`
- `SKIP_SEED=1`, `NO_LISTEN=1`, `DISABLE_BACKUP_SCHEDULER=1`
- `ADMIN_USERNAME`, `ADMIN_PASSWORD`

## Code Conventions
- No comments in code unless explicitly requested
- Arabic UI text, English code
- Tailwind v4 CSS-based config (no tailwind.config.js)
- All colors defined in src/index.css @theme block
- RTL-first layout (direction: rtl on body)
- Relative imports (no path aliases)
- `verbatimModuleSyntax: true` — use `import type` for types
- `noUnusedLocals` / `noUnusedParameters`: true
- `erasableSyntaxOnly: true`

## Architecture
- `src/components/` — React components (24+ files)
- `src/data/` — Static data + type definitions (meta.ts, districts.ts, districtStats.ts, organizations.ts, news.ts)
- `src/lib/` — Utilities (analytics.ts, newsApi.ts, pillarColors.ts, csrf.ts, rbac.ts, projectsExport.ts, pdfExport.ts, pdfWorkerClient.ts, arabicShaper.ts)
- `src/store.ts` — Project data store with API integration
- `src/auth.tsx` — Auth context + RBAC hooks
- `src/workers/pdf.worker.ts` — Web Worker for PDF generation (off main thread)
- `server/*.mjs` — Node.js backend (13 files: index.mjs, auth.mjs, rbac.mjs, publications.mjs, news.mjs, backup.mjs, audit.mjs, pillar-map.mjs, taxonomy.mjs, verify-data.mjs, uploads.mjs, logger.mjs, sync-pillars.mjs)
- `tests/unit/` — Vitest unit tests (rbac, auth, taxonomy, analytics, rbac-client, projectsExport, pdfExport, export-verify, export-full)
- `tests/integration/` — Vitest integration tests (spawns server, exercises endpoints, CORP headers)
- `public/` — Static assets served at root (Amiri-Regular.ttf)
- `dist/` — Build output (served by server)

## Security Rules
- NEVER write secrets to files (no admin_password.txt, no console.log of passwords)
- NEVER log sensitive data (use `server/logger.mjs` `log.error/info/warn` — auto-redacts `password`, `token`, `cookie`, `sid`, `csrf`, `authorization`)
- Always validate input server-side
- Use `rbac.mjs` `assertCanGrant()` for permission changes
- Use `guard()` + `requirePerm()` for route protection
- Use `inScope()` to enforce district/sector scope (also via `scopeWhere` for SQL)
- Treat `'كل المديريات'` in scope as global sentinel (`ALL_DISTRICTS_SENTINEL` in `rbac.mjs` / `rbac.ts`)
- Sanitize error messages (no stack traces to client)
- Rate limit public endpoints (complaints, proposals)
- Validate document upload extensions against allowlist
- Use `parseMultipart` from `server/uploads.mjs` for all multipart parsing

## Data Model
- Projects: 19 fields including district, sector, pillar, status, priority, cost, beneficiaries
- 6 sectors (FSL, INFRA, WASH, HUMAN, SOCIAL, GOV)
- 7 governorates/districts in Abyan
- 8 roles: super_admin, admin, content_editor, governorate_coordinator, local_authority, donor, planning_officer, viewer
- RBAC with scope (districts + sectors) and direct permissions
- SQLite WAL mode + busy_timeout enabled on `abyan.db`

## Key Patterns
- Server: raw `http` module, no frameworks, URL-based routing
- Auth: cookie-based sessions (sid), CSRF tokens (double-submit)
- RBAC: role_id + scope (districts/sectors) + direct perms; `effectivePermissions(db, userRow)` returns `{ permissions, scope }`
- `scopeOf(userRow)` returns `{ districts, sectors, isGlobal }` — `isGlobal=true` when sentinel present
- `scopeWhere(scope, alias)` builds SQL `AND ...` clause + params
- `inScope(scope, project)` checks if project is within scope
- `parseMultipart(req, opts)` in `uploads.mjs` — unified Busboy helper
- Logger: `log.info/warn/error/debug` with auto-redaction of sensitive keys
- File downloads: `Content-Disposition: attachment; filename*=UTF-8''<encoded>` + `Cross-Origin-Resource-Policy: same-origin` (in `server/index.mjs:sendFile`)
- Project export: unified column definitions in `src/lib/projectsExport.ts` (`EXPORT_COLUMNS`, `exportRowAsArray`, `exportHeaders`) shared by Excel/CSV/PDF
- PDF export: `src/lib/pdfExport.ts` uses `pdf-lib` + `@pdf-lib/fontkit` with Amiri TTF (no subsetting for speed); runs in Web Worker (`src/workers/pdf.worker.ts`) via `src/lib/pdfWorkerClient.ts` to keep main thread responsive
- Arabic shaping: `src/lib/arabicShaper.ts` performs Arabic OpenType shaping (initial/medial/final + lam-alef ligatures + reverse) using a pure-JS table lookup; transforms Unicode Arabic codepoints to Arabic Presentation Forms-B (U+FB50+) before passing to pdf-lib, so glyphs render connected
- Web Worker: PDF generation runs off the main thread, UI stays interactive (loader + progress % shown on button); 1.2MB chunk loaded lazily on first export
- Frontend: functional components, hooks, no state management library
- Charts: ECharts with hardcoded hex colors in `src/components/charts/options.ts`
- Map: Leaflet with GeoJSON boundaries for Abyan governorates

## Testing
- `npm test` — runs all Vitest projects
- `tests/unit/*.test.ts` — pure logic, fast (no I/O)
- `tests/integration/smoke.test.ts` — spawns real server in tmpdir, exercises auth + RBAC + scope + CSRF + CORP
- Integration tests use env-overrides (`DB_PATH`, `AUDIT_DB_PATH`, etc.) + `SKIP_SEED=1` + random PORT to avoid collisions
- `tests/unit/export-verify.test.ts` — verifies column coverage + small PDF generation
- `tests/unit/export-full.test.ts` — generates full 1383-row PDF from production seed (~83s) and validates magic bytes + phases
