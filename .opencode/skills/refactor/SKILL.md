---
name: refactor
description: Identify and execute code refactoring opportunities
---
## What I do
- Find code duplication across components (especially form patterns)
- Identify Extract Component / Extract Function opportunities
- Detect dead code and unused imports
- Suggest better TypeScript patterns (discriminated unions, branded types)
- Review naming conventions consistency (Arabic vs English)
- Check for SOLID principle violations
- Audit error handling patterns (try/catch consistency)
- Output: refactoring plan with before/after comparisons

## When to use me
Use when code quality degrades or before adding new features.
Focus on: DRY, single responsibility, clean interfaces.

## Refactoring Priorities
1. **Dead Code**: unused imports, unreachable code, commented-out blocks
2. **Duplication**: repeated form patterns, repeated API call patterns
3. **Complexity**: long functions (>50 lines), deep nesting (>3 levels)
4. **Type Safety**: `any` types, type assertions, missing null checks
5. **Naming**: inconsistent naming (camelCase vs snake_case), Arabic variable names
6. **Error Handling**: missing try/catch, swallowed errors, generic error messages
7. **Separation of Concerns**: business logic in components, API logic in UI
