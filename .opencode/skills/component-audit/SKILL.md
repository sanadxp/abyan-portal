---
name: component-audit
description: Audit React components for bugs, performance issues, and React best practices
---
## What I do
- Check useEffect cleanup (AbortController, event listeners, timers)
- Find race conditions in async state updates
- Detect missing dependency arrays in useEffect/useMemo/useCallback
- Identify unnecessary re-renders and missing React.memo
- Verify TypeScript types (no `any` usage, proper generics)
- Check accessibility (aria labels, keyboard navigation, focus management)
- Audit form handling (validation, error states, submission)
- Output: file:line references with severity and fix suggestions

## When to use me
Use when reviewing component quality or after any frontend changes.
Focus on: state management, memory leaks, type safety, a11y.

## Audit Checklist
1. **Memory Leaks**: AbortController in useEffect, event listener cleanup, timer cleanup
2. **Race Conditions**: stale closures, concurrent state updates, async ordering
3. **Re-renders**: unnecessary useMemo/useCallback, missing keys, new objects in JSX
4. **Type Safety**: `any` types, missing null checks, improper type narrowing
5. **Forms**: controlled vs uncontrolled, validation timing, error display
6. **Accessibility**: aria labels, role attributes, keyboard navigation, focus traps
7. **Error Boundaries**: error boundary coverage, fallback UIs
8. **Performance**: lazy loading, code splitting, image optimization
