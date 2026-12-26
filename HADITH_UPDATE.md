# Hadith module update — verification pending

Based on the uploaded SPA archive. No dependency or lockfile changes. Existing shared layout, styles, and other features retained. New feature-scoped CSS uses existing design tokens. Existing `/hadith` and legacy redirect retained; added `/hadith/explore`, `/hadith/categories/:categoryId`, `/hadith/details/:hadithId`, `/hadith/favorites` with lazy React Router modules.

Implemented in source: home, daily local-day persistence, random request, category discovery, paginated list, URL search/filter state, debounced search, favorites, recent history, resume link, font preference, copy/share, error/loading/empty feedback. Source text is preserved; missing full text is explicitly marked, no grade inferred. Arabic explanation only from `arabic.explanation`. No production mock content. Search endpoint does not document combined filters; source/book filters not added. Random repetition is not guaranteed to be avoided. Daily selection uses provider's UTC daily endpoint and stores first result per local day; users may see different selections. Storage synchronization uses storage events. Existing shared clipboard fallback retained.

## API evidence
Official docs https://hadithshare.com/ar/api and OpenAPI https://hadithshare.com/api/v1/openapi.json reviewed. Documented GET endpoints used: /hadiths, /hadiths/daily, /hadiths/random, /hadiths/{id}, /search, /categories. Public read-only, no key, 120 JSON requests/min/IP; attribution retained. Live endpoint access failed (DNS resolution in container and web fetch inaccessible). CORS and real response shape not verified. No alternative provider or proxy introduced. Rate limit handling uses Retry-After or 60-second fallback; requests have timeout and query cancellation.

## Files
Replaced src/features/hadith/Hadith.tsx; added api/hadith.ts, hooks/storage.ts, hooks/queries.ts, components/Common.tsx, pages/Explore.tsx, pages/Details.tsx, pages/Favorites.tsx, hadith.css under same feature. Modified src/app/App.tsx for routes and tests/journeys.spec.ts for unavailable-source behavior. Added tests/hadith.test.ts (synthetic nonreligious fixtures, tests only).

## Skills consulted
UI UX Pro Max (existing design tokens, RTL, touch controls); Frontend Doctor (component patterns and static design review); Awesome Agent Skills architecture-and-design and accessibility; PyModel React and TanStack Query; Vercel React Best Practices. No Next.js patterns applied. Skill CLI searches and browser audits were not run.

## Verification and blockers
Global TypeScript transpile syntax check passed for 8 feature TS/TSX files. This is NOT type checking. npm ci --offline failed ENOTCACHED (zod-validation-error tarball); registry unavailable in environment, Node 22.16 also below several locked packages' minimum. Build attempted and failed due missing node/vite types; lint and Vitest attempted and failed because binaries unavailable. Browser, live API, accessibility, visual regression, performance and functional tests not executed. No production build delivered. Existing historical verification files refer to the previous SPA, not this update. Use Node version in .nvmrc, npm ci, npm run build, npm run lint, npm run test, npm run test:e2e. This source update is not certified production-ready.
