# Known Limitations — Abyan Portal

**Date:** 2026-09-09
**Version:** 1.0

---

## 1. SQLite Concurrency

**Description:** SQLite uses a single-writer model. Only one write transaction can occur at a time across all connections.

**Impact:** Under high concurrent write load, requests may experience brief delays or `SQLITE_BUSY` errors. The current `busy_timeout` setting mitigates this for normal usage.

**Risk:** Low for current expected load (institutional use, not public consumer app).

**Why:** SQLite is chosen for simplicity, zero-config deployment, and single-server architecture. The 1383+ projects dataset fits comfortably in SQLite.

**Future Recommendation:** Migrate to PostgreSQL only when: (a) multiple app instances are needed, (b) concurrent write load exceeds SQLite capacity, or (c) advanced relational features are required.

**Trigger:** Monitor for `SQLITE_BUSY` errors in production logs. If they exceed 1% of requests, evaluate migration.

---

## 2. In-Memory Rate Limiting

**Description:** Rate limiting state is stored in JavaScript `Map` objects in memory. State is lost on server restart.

**Impact:** Rate limits reset when the server restarts. An attacker could potentially brute-force during the restart window.

**Risk:** Low. Rate limiting is a defense-in-depth measure, not the sole security control. Authentication also uses scrypt hashing and session management.

**Why:** In-memory rate limiting is simple, fast, and sufficient for single-server deployments. No external dependency (Redis) required.

**Future Recommendation:** If multiple server instances are deployed, implement Redis-backed rate limiting or use a reverse proxy (Nginx) rate limiting.

**Trigger:** Deploying multiple Node.js instances behind a load balancer.

---

## 3. No CI/CD Pipeline

**Description:** No automated build, test, or deployment pipeline exists. All deployments are manual.

**Impact:** No automated quality gates. Regressions can reach production undetected.

**Risk:** Medium. Requires discipline in manual testing before deployment.

**Why:** The project is in early development/staging phase. CI/CD was not prioritized over feature development.

**Future Recommendation:** Add GitHub Actions for: (a) lint + build on PR, (b) test suite on PR, (c) deploy to staging on merge to main, (d) deploy to production on tag.

**Trigger:** Before any production deployment.

---

## 4. Bundle Size

**Description:** The main JavaScript bundle is ~2.8MB unminified (843KB gzipped). ECharts and Leaflet contribute significantly.

**Impact:** Slow initial load on mobile networks (3G: ~8-12 seconds for JS alone).

**Risk:** Medium. Users on slow connections may abandon the site before it loads.

**Why:** ECharts (~500KB) and Leaflet (~200KB) are heavy libraries. They are loaded eagerly even if the user never visits the map or charts views.

**Future Recommendation:** Code split ECharts and Leaflet behind dynamic import(). Load map/charts components only when the user navigates to those views.

**Trigger:** Production deployment targeting mobile users.

---

## 5. Advisor Data Exposure

**Description:** The AI advisor feature (`/api/advisor`) sends project data to the external OpenRouter API for context.

**Impact:** Project data (names, districts, sectors, costs, beneficiaries) is transmitted to a third-party API.

**Risk:** Medium. Depends on the sensitivity of project data and OpenRouter's data handling policies.

**Why:** The advisor needs project context to provide relevant answers. No local LLM is available.

**Future Recommendation:** (a) Document data exposure in privacy policy, (b) Consider data minimization (only send relevant subset), (c) Evaluate local LLM options for sensitive deployments.

**Trigger:** Production deployment with sensitive project data.

---

## 6. No Formal Database Migrations

**Description:** Schema changes are applied via `ALTER TABLE ... ADD COLUMN` wrapped in try/catch blocks. No migration versioning or rollback capability.

**Impact:** Schema evolution is fragile. Rollback requires manual intervention.

**Risk:** Low. The schema is stable and changes are infrequent.

**Why:** The project uses a simple schema that hasn't required major changes. Formal migration tools add complexity.

**Future Recommendation:** If schema changes become frequent, implement a lightweight migration runner (e.g., `node-sqlite-migrations` or a custom version-tracked approach).

**Trigger:** First schema change that requires modifying existing columns (not just adding).

---

## 7. No HTTPS at Application Level

**Description:** The Node.js server does not terminate TLS. HTTPS must be handled by a reverse proxy (Nginx) or load balancer.

**Impact:** Without a reverse proxy, the application runs over plain HTTP.

**Risk:** High in production. All traffic (including session cookies, passwords) would be unencrypted.

**Why:** Node.js is not typically used as a TLS terminator. This is standard practice — Nginx handles TLS termination.

**Future Recommendation:** Deploy behind Nginx with TLS termination. Configure `proxy_set_header X-Forwarded-Proto https` for secure cookie detection.

**Trigger:** Any production deployment.

---

## 8. MIME Validation Gaps

**Description:** File upload validation relies on file extension only. No content-based MIME sniffing is performed.

**Impact:** A malicious file with a valid extension (e.g., `.jpg` containing executable code) could bypass validation.

**Risk:** Low-Medium. The file is stored with a randomized filename and served with `Content-Type` headers. The attack requires: (a) uploading a malicious file, (b) finding a way to execute it, (c) the server serving it in an executable context.

**Why:** Content-based MIME sniffing is complex and error-prone. Extension validation is sufficient for the current threat model.

**Future Recommendation:** Add magic byte validation for critical file types (images, PDFs) if the threat model escalates.

**Trigger:** If the platform becomes a high-value target or handles truly sensitive uploads.

---

## 9. Single-Server Architecture

**Description:** The application runs as a single Node.js process on a single server. No clustering, load balancing, or horizontal scaling.

**Impact:** Cannot handle traffic spikes beyond a single server's capacity. No high availability.

**Risk:** Low for current expected load. High availability is not required for an institutional development portal.

**Why:** Single-server architecture is simple, cheap, and sufficient for the expected user base.

**Future Recommendation:** If scaling is needed: (a) Add PM2 cluster mode for multi-core utilization, (b) Deploy behind a load balancer, (c) Move to containerized deployment (Docker + Kubernetes).

**Trigger:** Traffic exceeds ~1000 concurrent users or availability requirements increase.

---

## 10. Local File Storage

**Description:** Uploaded files (documents, news media, publications) are stored on the local filesystem under `data/`.

**Impact:** Files are not replicated across servers. If the server disk fails, files are lost (unless backups include the data directory).

**Risk:** Medium. Data loss is possible if backups don't cover the `data/` directory.

**Why:** Local storage is simple and sufficient for single-server deployments.

**Future Recommendation:** (a) Ensure backups include the `data/` directory, (b) Consider S3-compatible object storage for durability, (c) Implement file checksums for integrity verification.

**Trigger:** Production deployment where data durability is critical.

---

## 11. Weak Password Policy

**Description:** Passwords must be 8-128 characters but no complexity requirements (uppercase, digits, symbols) are enforced.

**Impact:** Users can set weak passwords like `password` or `12345678`.

**Risk:** Medium. Weak passwords are a common attack vector.

**Why:** The platform is for institutional use with a small number of known users. Strong password policy was not prioritized.

**Future Recommendation:** Add complexity requirements: at least one uppercase letter, one digit, and one special character.

**Trigger:** Before production deployment with real users.

---

## 12. No Account Lockout

**Description:** After failed login attempts, accounts are not locked. Only IP-based rate limiting applies.

**Impact:** An attacker with a distributed botnet could attempt brute-force attacks across multiple IPs.

**Risk:** Low. Rate limiting (5 attempts per 2 minutes per IP) is effective against most attacks. Account lockout could cause denial-of-service for legitimate users.

**Why:** Account lockout can be weaponized by attackers to lock out legitimate users.

**Future Recommendation:** Consider progressive delays (exponential backoff) instead of hard lockout.

**Trigger:** If brute-force attacks are observed in production.

---

## 13. Data Lifecycle Refresh Is Manual and Pending

**Description:** The 1383 seed records were migrated to the 10-status lifecycle taxonomy (`legacy_status` preserves the original), but progress values, dates, executors and beneficiaries are still sparse (see §Data warnings in README). The guide (§11.3) treats this as the first post-launch duty of directorates and sectors.

**Impact:** Time-based indicators and "execution rate" read near zero until field teams fill `progress`, `planned_start`, `planned_end`, `executor` and `actual_beneficiaries`.

**Risk:** Medium for decision quality (not for platform stability). Dashboards and the monthly report are only as good as the entered data.

**Why:** Baseline data come from printed needs assessments that lacked these fields.

**Future Recommendation:** Use the "اكتمال البيانات" screen (`/api/data-quality`) as the working list for the quarterly refresh required by the guide (§11 §8 operating conditions), and track completeness per district as the first-phase success indicator (§11.3 leadership note).

**Trigger:** Phase 2 of the roadmap (full operation, 2027) requires a monthly report for every district.

---

## 14. Transition Rules Are Advisory (Medium Enforcement)

**Description:** Per the approved implementation decision, the 10 statuses and the full immutable action log are enforced, but the API does not block "out of order" transitions: any user holding an edit/progress/review permission can move a request to any valid status. Only status validity and `noteRequired` rules (approval, stalled, closure) are enforced server-side.

**Impact:** Process discipline depends on the stage screens and the action log rather than hard workflow constraints.

**Risk:** Low–Medium. Mis-ordered transitions remain visible and attributable in the action log.

**Future Recommendation:** If the governor's office later mandates strict sequencing, gate `to_status` against `TRANSITION_RULES[to].perm` and an allowed-source list in `POST /api/projects/:id/transition`.

**Trigger:** Formal adoption of the platform's procedural order by decree (§11 condition 1, §13 decision 1).

---

## 15. Partner Register Is Seeded From Repository Data, Not an Official Registry

**Description:** The `partners` table is seeded from `src/data/organizations.json` (7 UN agencies + 7 international NGOs listed in the guide §10.6). The guide states that the official register governs before printing.

**Impact:** Partner contacts, sector and district coverage may drift from the official coordination register.

**Risk:** Low. Records are editable through the "التعهدات والمواءمة" screen.

**Future Recommendation:** Replace the seed with the official register from the Planning and International Cooperation Office and add a "verified at" date.

**Trigger:** Roadmap phase 3 (coordinated partnership, 2028).

---

## 16. Monthly Reports and Citizen Tracking Are Single-Instance

**Description:** Monthly report snapshots and citizen tracking are served from the same single SQLite database. Publishing a report writes to `monthly_reports`; there is no per-district report variant yet (a single governorate-wide snapshot is generated).

**Impact:** District-level monthly reports must be filtered manually from the snapshot's `byDistrict` block.

**Risk:** Low for current scale.

**Future Recommendation:** Add a district filter to `buildMonthlyReport` and a `scope` column on `monthly_reports` when districts begin publishing their own reports.

**Trigger:** Phase 2 (all districts publish a monthly report).
