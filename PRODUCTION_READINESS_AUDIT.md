# Production Readiness Audit — Abyan Portal

**Date:** 2026-09-09
**Auditor:** opencode (automated)
**Version:** 1.0
**Status:** NOT PRODUCTION READY (pre-conditions required)

---

## Executive Summary

Abyan Portal is a bilingual (Arabic/RTL) institutional web platform for the Abyan Governorate Strategic Development Plan 2026–2031. The platform demonstrates strong foundational security practices (parameterized SQL, CSRF protection, scrypt password hashing, RBAC with scope enforcement) but has critical secrets exposure, missing production infrastructure, and several medium-severity issues that must be resolved before production deployment.

**Build Status:** Passing (tsc + vite build, 3.62s)
**Test Status:** 155/155 passing (12 unit test files + 1 integration test)
**Lint Status:** Warnings only (oxlint, no errors)

---

## Architecture

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| ARCH-01 | HIGH | Backend | Mixed SQLite drivers: `node:sqlite` DatabaseSync for main DBs, `better-sqlite3` for knowledge base | `server/knowledge.mjs` uses `better-sqlite3`, all others use `node:sqlite` | Inconsistent API surface, larger attack surface, native dependency risk | Migrate knowledge.mjs to `node:sqlite` DatabaseSync | OPEN |
| ARCH-02 | MEDIUM | Backend | No formal database migration system; schema applied via ALTER TABLE wrapped in try/catch | `server/auth.mjs:27-31`, `server/rbac.mjs:175-183` | Fragile schema evolution, no rollback capability | Implement migration runner with version tracking | OPEN |
| ARCH-03 | LOW | Backend | Server uses raw `http` module without framework | `server/index.mjs` (1308 lines) | Manual routing, no middleware pattern, harder to maintain | Acceptable for current scale; document routing conventions | OPEN |

---

## Frontend

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| FE-01 | HIGH | Performance | Main bundle is 2.8MB (index.js) with 1.2MB pdfExport chunk | Build output: `index-DAHg5qVQ.js 2,800.33 kB` | Slow initial load, especially on mobile/3G | Code split ECharts, Leaflet, and heavy components via dynamic import() | OPEN |
| FE-02 | MEDIUM | React | Multiple `set-state-in-effect` lint warnings (9 occurrences) | `store.ts:73`, `BriefTicker.tsx:35`, `NewsDetailView.tsx:15`, `ProposalsView.tsx:19`, `RolesView.tsx:19`, `SystemView.tsx:40`, `UsersView.tsx:41`, `Admin.tsx:690`, `ComplaintsView.tsx:19` | Cascading renders, unnecessary re-renders | Refactor to derive state during render or use event-driven updates | OPEN |
| FE-03 | MEDIUM | React | `useMemo` missing dependency `inScope` in `Admin.tsx:43` | `Admin.tsx:43` | Stale closure may show incorrect data | Add `inScope` to dependency array or restructure | OPEN |
| FE-04 | MEDIUM | React | `Date.now()` called during render in `AdvisorChat.tsx:190,197,203` | `AdvisorChat.tsx` | Impure render produces unstable results | Move to `useMemo` or `useState` initializer | OPEN |
| FE-05 | LOW | Code Quality | 27 lint warnings total (unused imports, set-state-in-effect, React fast refresh) | oxlint output | Code quality, developer experience | Fix incrementally | OPEN |
| FE-06 | LOW | UX | No skeleton loading states for API-dependent views | Various components | Poor perceived performance on slow connections | Add skeleton loaders for critical paths | OPEN |
| FE-07 | LOW | Performance | ECharts and Leaflet loaded eagerly even if user never visits map/charts | Bundle analysis | Wasted bandwidth for users who don't use these features | Lazy load DistrictMap and GovernorateDashboard | OPEN |
| FE-08 | INFO | Accessibility | `style-src 'unsafe-inline'` in CSP weakens XSS protection | `server/index.mjs:467` | Inline styles could be injected by attacker | Use nonce-based or hash-based CSP for styles | OPEN |

---

## Backend

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| BE-01 | CRITICAL | Security | `server/.env` contains live OpenRouter API key and weak admin password (`admin123`) | `server/.env:1-4` | Secret exposure if committed to VCS | Remove file, use environment variables only | OPEN |
| BE-02 | CRITICAL | Security | `.gitignore` does not cover `server/.env` | `.gitignore:37-38` patterns match root `.env` only | Secrets could be committed | Add `server/.env` to `.gitignore` | OPEN |
| BE-03 | HIGH | Security | `start-server.ps1` hardcodes `ADMIN_PASSWORD=admin123` | `start-server.ps1:1` | Credential exposure | Use environment variables, document secure startup | OPEN |
| BE-04 | HIGH | Security | CORS sets `Access-Control-Allow-Origin: *` when no Origin header present | `server/index.mjs:452-461` | Overly permissive CORS in edge cases | Only set specific origins when configured | OPEN |
| BE-05 | MEDIUM | Security | `Access-Control-Allow-Headers` does not include `x-csrf-token` | `server/index.mjs:461` | CSRF token may not be transmittable in some browsers | Add `x-csrf-token` to allowed headers | OPEN |
| BE-06 | MEDIUM | Reliability | No graceful shutdown handler | No SIGTERM/SIGINT handling | Active connections dropped on restart | Add graceful shutdown with drain period | OPEN |
| BE-07 | MEDIUM | Observability | No health check endpoint | No `/health` or `/ready` endpoint | Cannot verify application readiness | Add lightweight `/health` endpoint | OPEN |
| BE-08 | MEDIUM | Security | Rate limiting uses in-memory Maps, lost on restart | `server/index.mjs:324-367` | Rate limits reset on server restart | Acceptable for current scale; document limitation | OPEN |
| BE-09 | LOW | Security | No password complexity requirements beyond 8-char minimum | `server/index.mjs:165-171` | Weak passwords allowed | Add complexity requirements (uppercase, digit, symbol) | OPEN |
| BE-10 | LOW | Performance | `process.loadEnvFile()` called at module level | `server/index.mjs:63` | Fails silently if .env missing | Wrap in try/catch with clear error message | OPEN |

---

## Database

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| DB-01 | MEDIUM | Integrity | No foreign key constraints between projects and users | Schema in `server/index.mjs` | Orphan records possible | Add FOREIGN KEY constraints where appropriate | OPEN |
| DB-02 | MEDIUM | Performance | No explicit indexes beyond primary keys | Schema definitions | Slow queries on large datasets | Add indexes on frequently filtered columns (district, pillar, status) | OPEN |
| DB-03 | LOW | Operations | `knowledge.db*` files not in `.gitignore` | `.gitignore` | Runtime files could be committed | Add to `.gitignore` | OPEN |
| DB-04 | LOW | Operations | `abyan.db-shm` and `abyan.db-wal` not in `.gitignore` | `.gitignore` | WAL artifacts could be committed | Add to `.gitignore` | OPEN |

---

## API

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| API-01 | MEDIUM | Contract | OpenAPI spec (`server/openapi.json`) does not document all endpoints | Missing: `/api/advisor`, `/api/documents`, `/api/proposals` responses | API consumers have incomplete documentation | Update OpenAPI spec to cover all endpoints | OPEN |
| API-02 | LOW | Consistency | Inconsistent error response format across endpoints | Some return `{ error: string }`, others return `{ message: string }` | Client-side error handling complexity | Standardize error response format | OPEN |
| API-03 | LOW | Documentation | `/api/docs` serves Swagger UI but spec is incomplete | `server/index.mjs` serves openapi.json | Misleading documentation | Complete the OpenAPI spec | OPEN |

---

## Authentication

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| AUTH-01 | MEDIUM | Security | No account lockout after failed attempts (only rate limiting) | `server/index.mjs:324-338` | Brute force possible within rate limit window | Consider account lockout after N failures | OPEN |
| AUTH-02 | LOW | Security | Session TTL is 7 days (configurable) | `server/auth.mjs:155` | Long-lived sessions increase risk | Document recommendation for shorter TTL in production | OPEN |

---

## Authorization / RBAC

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| RBAC-01 | MEDIUM | Security | Scope bypass possible if scope object is malformed | `server/rbac.mjs` scope normalization | User could see data outside scope | Validate scope structure on every request | OPEN |
| RBAC-02 | LOW | Testing | No test for horizontal privilege escalation (user A accessing user B's scoped data) | `tests/unit/rbac.test.ts` | Untested attack vector | Add integration test for cross-scope access denial | OPEN |

---

## CSRF

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| CSRF-01 | INFO | Security | CSRF exempt list includes `/api/complaints` and `/api/proposals` | `server/index.mjs:486-488` | Public endpoints rely only on rate limiting | Acceptable for public submission endpoints | VERIFIED |

---

## CORS

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| CORS-01 | MEDIUM | Security | When `CORS_ORIGINS` is empty and no Origin header, sets `Access-Control-Allow-Origin: *` | `server/index.mjs:452-461` | Overly permissive for server-to-server scenarios | Only set `*` when explicitly configured | OPEN |
| CORS-02 | LOW | Security | `Access-Control-Allow-Headers` limited to `Content-Type` only | `server/index.mjs:461` | Custom headers like `x-csrf-token` may be blocked | Add common custom headers to allowlist | OPEN |

---

## File Uploads

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| UPLOAD-01 | MEDIUM | Security | MIME validation relies on file extension only, not content sniffing | `server/uploads.mjs:68-82` | Malicious file with valid extension could bypass | Add magic byte / content sniffing validation | OPEN |
| UPLOAD-02 | LOW | Security | Document upload allowlist includes 16 extensions | `server/index.mjs:117` | Broad extension list increases attack surface | Review and tighten allowlist | OPEN |

---

## Data Integrity

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| DATA-01 | MEDIUM | Accuracy | Some projects have `progress: 0` and `beneficiaries: 0` | `src/data/projects.json` | Dashboard may show misleading 0 values | Distinguish "no data" from "zero" in UI | OPEN |
| DATA-02 | LOW | Consistency | No `updated_at` field on projects table | Schema | Cannot track when projects were last modified | Add `updated_at` column via migration | OPEN |

---

## Security

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| SEC-01 | CRITICAL | Secrets | `server/.env` contains `OPENROUTER_API_KEY=sk-or-v1-...` and `ADMIN_PASSWORD=admin123` | `server/.env` | Secret leakage if committed | Remove file, rotate API key, use env vars | OPEN |
| SEC-02 | CRITICAL | Secrets | `start-server.ps1` contains hardcoded `ADMIN_PASSWORD=admin123` | `start-server.ps1:1` | Credential exposure | Use environment variables | OPEN |
| SEC-03 | HIGH | Security | `docker-compose.yml` has empty `ADMIN_PASSWORD=` | `docker-compose.yml:13` | May result in no password set | Require password via env or documentation | OPEN |
| SEC-04 | MEDIUM | Security | No HSTS preload directive | `server/index.mjs:470` | Browser may not enforce HSTS on first visit | Add `preload` to HSTS header | OPEN |
| SEC-05 | MEDIUM | Security | Advisor sends all project data to external OpenRouter API | `server/advisor.mjs:68-100` | Data leakage to third party | Document data exposure risk, consider data minimization | OPEN |
| SEC-06 | LOW | Security | `node:sqlite` WAL mode not explicitly set for all databases | Various | Potential performance impact | Verify WAL mode is enabled on all databases | OPEN |

---

## Performance

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| PERF-01 | HIGH | Bundle | Main JS bundle is 2.8MB unminified | Build output | Slow initial load on mobile networks | Code split heavy libraries (ECharts, Leaflet) | OPEN |
| PERF-02 | MEDIUM | Bundle | pdfExport chunk is 1.2MB (loaded eagerly) | Build output | Wasted bandwidth for users who don't export | Lazy load via dynamic import (already done for worker) | OPEN |
| PERF-03 | MEDIUM | API | `GET /api/projects` returns all projects without pagination | `server/index.mjs` | Slow response with 1383+ projects | Add server-side pagination | OPEN |
| PERF-04 | LOW | Database | No query plan analysis or slow query logging | No EXPLAIN or timing | Cannot identify bottlenecks | Add optional query timing in development | OPEN |
| PERF-05 | LOW | Frontend | ECharts charts re-render on every state change | `GovernorateDashboard.tsx` | Unnecessary CPU usage | Memoize chart options | OPEN |

---

## Accessibility

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| A11Y-01 | MEDIUM | Accessibility | No skip-to-content link functional testing | `src/index.css` has `.skip-link` | Keyboard users may not be able to skip nav | Verify skip link works with screen readers | OPEN |
| A11Y-02 | LOW | Accessibility | Some form inputs lack visible labels | Various form components | Screen reader users may not understand fields | Add visible labels to all form inputs | OPEN |
| A11Y-03 | LOW | Accessibility | Color contrast not tested for chart elements | `src/components/charts/options.ts` | May fail WCAG AA for color-blind users | Add pattern/texture alternatives | OPEN |

---

## UX

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| UX-01 | MEDIUM | UX | No loading skeleton for dashboard data | `GovernorateDashboard.tsx` | Poor perceived performance | Add skeleton UI during data fetch | OPEN |
| UX-02 | LOW | UX | No empty state illustration for projects directory | `ProjectsDirectory.tsx` | Confusing when no projects match filters | Add empty state with illustration | OPEN |
| UX-03 | LOW | UX | Mobile navigation relies on hamburger menu | `NavMenu.tsx` | Standard pattern but no test evidence | Verify mobile UX with actual devices | OPEN |

---

## Reliability

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| REL-01 | HIGH | Reliability | No graceful shutdown handler | No SIGTERM/SIGINT handling | Active connections dropped, data loss risk | Add graceful shutdown with drain period | OPEN |
| REL-02 | MEDIUM | Reliability | Rate limiting state lost on restart | In-memory Maps | Rate limits reset on restart | Acceptable for current scale; document | OPEN |
| REL-03 | MEDIUM | Reliability | No circuit breaker for external API calls (OpenRouter) | `server/advisor.mjs` | External API failure could cascade | Add circuit breaker pattern | OPEN |

---

## Backup / Recovery

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| BAK-01 | MEDIUM | Backup | Backup uses `VACUUM INTO` which locks database | `server/backup.mjs:27-33` | May cause brief write blocking during backup | Document expected lock duration, consider online backup | OPEN |
| BAK-02 | LOW | Backup | No restore test automation | No restore test script | Backup success unverified | Add restore test to CI or manual procedure | OPEN |

---

## Deployment

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| DEP-01 | HIGH | Deployment | No CI/CD pipeline | No `.github/workflows/` | Manual deployment, no automated quality gates | Add GitHub Actions for build/test/deploy | OPEN |
| DEP-02 | HIGH | Deployment | No Nginx/reverse proxy configuration | No nginx config files | No HTTPS termination, no caching, no compression | Add Nginx configuration documentation | OPEN |
| DEP-03 | MEDIUM | Deployment | No systemd or PM2 process manager config | No `.service` or `ecosystem.config.js` | Server process not managed, no auto-restart | Add PM2 ecosystem config or systemd unit | OPEN |
| DEP-04 | MEDIUM | Deployment | `docker-compose.yml` has empty `ADMIN_PASSWORD` | `docker-compose.yml:13` | Deployment may fail or have no auth | Require password via env variable | OPEN |
| DEP-05 | LOW | Deployment | `Dockerfile` uses `node:24-slim` but `engines` says `>=18` | `Dockerfile:1`, `package.json` engines | Version mismatch could cause issues | Align engine requirements with Dockerfile | OPEN |

---

## Observability

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| OBS-01 | MEDIUM | Logging | No request ID tracking across logs | `server/logger.mjs` | Cannot correlate log entries for single request | Add X-Request-ID header propagation | OPEN |
| OBS-02 | LOW | Logging | No structured access logs (method, route, status, duration) | `server/logger.mjs` | Cannot analyze traffic patterns | Add access log middleware | OPEN |

---

## Maintainability

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| MAINT-01 | MEDIUM | Code | `server/index.mjs` is 1308 lines with all routes in single file | `server/index.mjs` | Hard to navigate and maintain | Consider route separation (acceptable for current scale) | OPEN |
| MAINT-02 | LOW | Code | No JSDoc or API documentation beyond OpenAPI spec | Various | Developer onboarding difficulty | Add key function documentation | OPEN |

---

## Testing

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| TEST-01 | HIGH | Coverage | No integration tests for news, publications, or complaints endpoints | `tests/integration/smoke.test.ts` | Untested critical paths | Add integration tests for all CRUD endpoints | OPEN |
| TEST-02 | MEDIUM | Coverage | No test for horizontal privilege escalation | `tests/unit/rbac.test.ts` | Untested attack vector | Add cross-scope access denial test | OPEN |
| TEST-03 | MEDIUM | Coverage | Coverage only includes 4 files: rbac.mjs, auth.mjs, analytics.ts, rbac.ts | `vitest.config.ts` | Most code untested | Expand coverage targets | OPEN |

---

## Scalability

| ID | Severity | Area | Description | Evidence | Impact | Recommended Fix | Status |
|----|----------|------|-------------|----------|--------|-----------------|--------|
| SCALE-01 | MEDIUM | Architecture | Single Node.js process, no clustering | `server/index.mjs` | Cannot utilize multiple CPU cores | Document single-process limitation; consider cluster mode for future | OPEN |
| SCALE-02 | LOW | Database | SQLite single-writer limitation | SQLite architecture | Write contention under high load | Acceptable for current scale; document limitation | OPEN |
| SCALE-03 | LOW | Storage | Files stored on local filesystem | `data/files/`, `data/news-media/` | Not scalable to multiple instances | Document limitation; plan for object storage migration | OPEN |

---

## Summary Statistics

| Severity | Count |
|----------|-------|
| CRITICAL | 4 |
| HIGH | 12 |
| MEDIUM | 28 |
| LOW | 22 |
| INFO | 2 |
| **Total** | **68** |

---

## Priority Actions (Top 10)

1. **CRITICAL:** Remove `server/.env` and rotate exposed API key
2. **CRITICAL:** Update `.gitignore` to cover `server/.env`, `server/knowledge.db*`, `server/abyan.db-shm`, `server/abyan.db-wal`
3. **CRITICAL:** Remove hardcoded credentials from `start-server.ps1`
4. **HIGH:** Fix `docker-compose.yml` empty password
5. **HIGH:** Add graceful shutdown handler
6. **HIGH:** Add health check endpoint
7. **HIGH:** Fix CORS headers (`x-csrf-token` in Allow-Headers)
8. **HIGH:** Add code splitting for ECharts/Leaflet bundles
9. **MEDIUM:** Fix React `set-state-in-effect` warnings
10. **MEDIUM:** Add database indexes for query performance

---

## Verdict

**NOT PRODUCTION READY** — 4 critical issues must be resolved before any production deployment. The application has strong security fundamentals but requires secrets remediation, production infrastructure setup, and several medium-severity hardening measures.
