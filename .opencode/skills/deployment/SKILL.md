---
name: deployment
description: Handle build, deployment, and production readiness checks
---
## What I do
- Verify build succeeds (npm run build) with no errors
- Check for production-ready configurations
- Review environment variable handling (.env.example)
- Audit security headers (HSTS, CSP, X-Frame-Options, etc.)
- Verify Docker configuration (Dockerfile, docker-compose)
- Check database migration readiness
- Verify backup and recovery procedures
- Output: deployment checklist with status for each item

## When to use me
Use before deploying to production or after configuration changes.
Ensure: build passes, env vars correct, security headers set.

## Deployment Checklist
1. **Build**: `npm run build` succeeds, no TypeScript errors
2. **Server**: `node --check server/*.mjs` passes
3. **Environment**: .env.example documented, no secrets in code
4. **Security Headers**: HSTS, CSP, X-Frame-Options, Permissions-Policy
5. **Database**: schema migrations ready, backup strategy
6. **Docker**: multi-stage build, non-root user, health checks
7. **Monitoring**: error logging, audit trail, rate limiting
8. **Backup**: automated backups, restore procedure tested
