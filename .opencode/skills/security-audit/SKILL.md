---
name: security-audit
description: Perform comprehensive security audits on the Abyan portal backend and frontend
---
## What I do
- Audit server/index.mjs for injection, XSS, CSRF, auth bypass
- Check rbac.mjs for privilege escalation vulnerabilities
- Verify rate limiting, input validation, error sanitization
- Review document upload for path traversal attacks
- Check session management and cookie security
- Audit CORS configuration and security headers
- Verify CRLF injection prevention in audit events
- Check SQL injection vectors in all database queries
- Output: categorized findings (CRITICAL/HIGH/MEDIUM/LOW) with file:line references

## When to use me
Use when reviewing security posture or after any backend changes.
Always check: auth flow, RBAC enforcement, input validation, error messages.

## Audit Checklist
1. **Authentication**: session creation, cookie flags, password hashing, login rate limiting
2. **Authorization**: RBAC enforcement, scope checks, privilege escalation
3. **Input Validation**: all POST/PUT body parsing, query params, URL params
4. **SQL Injection**: parameterized queries, dynamic SQL construction
5. **Path Traversal**: file upload, document serving, backup restore
6. **Error Handling**: stack traces, internal paths, database errors
7. **Rate Limiting**: login, public endpoints, API abuse
8. **Headers**: HSTS, CSP, X-Frame-Options, X-Content-Type-Options
9. **Dependencies**: known vulnerabilities in npm packages
10. **Secrets**: hardcoded passwords, API keys, tokens in code
