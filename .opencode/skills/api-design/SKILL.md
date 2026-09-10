---
name: api-design
description: Review and improve REST API design patterns in server/index.mjs
---
## What I do
- Check RESTful conventions (HTTP methods, status codes, URL structure)
- Verify consistent error response format across all endpoints
- Review pagination patterns and response envelope
- Audit CRLF injection prevention in auditEvent calls
- Check HTTP method guards on all routes (no method confusion)
- Verify content-type validation on all POST/PUT endpoints
- Review CORS configuration for API endpoints
- Output: improvement suggestions with code examples

## When to use me
Use when adding new API endpoints or reviewing API quality.
Ensure: consistent patterns, proper status codes, error handling.

## Design Checklist
1. **REST Conventions**: GET=read, POST=create, PUT=update, DELETE=remove
2. **Status Codes**: 200=success, 201=created, 400=bad request, 401=unauthorized, 403=forbidden, 404=not found, 405=method not allowed, 429=rate limited, 500=server error
3. **Error Format**: `{ error: string }` consistently
4. **Input Validation**: required fields, type checks, range validation
5. **Pagination**: offset/limit with total count
6. **Filtering**: query params for list endpoints
7. **Security**: auth checks, scope enforcement, rate limiting
8. **Documentation**: OpenAPI spec in server/openapi.json
