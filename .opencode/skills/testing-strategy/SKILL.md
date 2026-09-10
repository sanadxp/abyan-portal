---
name: testing-strategy
description: Design testing strategies and generate test cases for the project
---
## What I do
- Propose test architecture (Vitest + React Testing Library + Playwright)
- Generate unit tests for critical functions (analytics.ts, rbac.mjs, auth.mjs)
- Design integration tests for API endpoints
- Create E2E test scenarios for critical user flows
- Write test fixtures from existing seed data
- Output: test files + coverage plan + test strategy document

## When to use me
Use when adding tests or verifying correctness of critical paths.
Priority: auth flow, RBAC, analytics calculations, data integrity.

## Testing Pyramid
1. **Unit Tests** (70%): pure functions, utilities, data transformations
   - `src/lib/analytics.ts` — all exported functions
   - `server/rbac.mjs` — permission checks, scope logic
   - `server/auth.mjs` — password hashing, session management
   - `src/data/meta.ts` — data validation, formatting

2. **Integration Tests** (20%): API endpoints, component interactions
   - POST/PUT/DELETE on /api/projects
   - Auth flow: login → session → permission check
   - Document upload → storage → retrieval
   - Complaint/proposal submission → rate limiting

3. **E2E Tests** (10%): critical user journeys
   - Login → navigate → view project → logout
   - Admin: create project → edit → delete
   - Public: view map → filter → export
