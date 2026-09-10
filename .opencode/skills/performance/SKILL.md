---
name: performance
description: Analyze and optimize frontend and backend performance
---
## What I do
- Identify unnecessary re-renders in React components
- Check for missing React.memo, useMemo, useCallback where beneficial
- Audit bundle size (large imports, tree-shaking opportunities)
- Review database query patterns (N+1 queries, missing indexes)
- Check image/asset optimization (lazy loading, proper sizing)
- Verify lazy loading opportunities (React.lazy, dynamic imports)
- Audit CSS for unused styles and bundle impact
- Output: optimization suggestions with expected impact

## When to use me
Use when optimizing load times or identifying performance bottlenecks.
Focus on: render performance, bundle size, database efficiency.

## Optimization Checklist
1. **React Renders**: unnecessary re-renders, missing memoization, new objects in JSX
2. **Bundle Size**: large imports (echarts, leaflet), code splitting opportunities
3. **Images**: lazy loading, proper sizing, WebP format
4. **Database**: N+1 queries, missing indexes, connection pooling
5. **Caching**: API response caching, static asset caching
6. **Loading States**: skeleton screens, progressive loading
7. **Virtual Lists**: large dataset rendering (projects list)
8. **Debouncing**: search inputs, filter changes
