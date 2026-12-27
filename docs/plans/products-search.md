# Implementation Plan: Product search on /products

| Field | Value |
|---|---|
| Status | Approved (2026-12-27, by the repository owner) |
| Spec | `specs/2026-12-27-products-search.md` (Approved 2026-12-27) |
| Execution mode | single-agent — chosen by the caller on 2026-12-27: small, tightly coupled change (one page, three files) |
| Date | 2026-12-27 |

## Overview
Add a search box above the product cards on `/products` that narrows the already loaded products by title
(substring, case-insensitive, trimmed), with the URL's `?q=` as the single source of the query, a no-match
message with "Clear search", and a server-rendered first page that is already narrowed. The work is a
router-level plain-string search serializer, a validated `q` on the `/products` route, a new shadcn `Input`
primitive, and the search UI in the route's page component. No new request, endpoint or dependency.

## Feasibility notes & recommendations
- PS-AC1: the check "no horizontal scroll at 320 px" fails today because of the existing cards, not the box:
  each card has `min-w-sm` (`src/routes/products.tsx:34`), which is `min-width: 24rem` = 384 px
  (`node_modules/tailwindcss/theme.css:336`, `--container-sm: 24rem`). That is wider than a 320 px viewport.
  → **Default taken (not asked):** T3 changes that one class to `min-w-[min(100%,24rem)]`. This keeps the
  layout identical at viewports of 416 px and wider, and fits the cards at 320 px. If the owner does not want
  the cards touched, drop that change and send PS-AC1's 320 px check back to `sdd-engineering:spec-creator`
  to be limited to the box.
- PS-AC14: the router's default search parser cannot return "the same text" for numbers in non-canonical
  form. `?q=1.50` arrives as `1.5`, and `?q=1e3` as `1000`, because of `JSON.parse` in `defaultParseSearch`
  (`node_modules/@tanstack/router-core/dist/esm/searchParams.js:4,17-29`). The default stringify also writes
  typed `10` as `?q=%2210%22` (`searchParams.js:42-58`). → Solved in HOW (T1: plain-string serializer), with
  no change to the WHAT.
- PS-AC6: feasible with the library default. A search-only navigation keeps the same match id, so the cause
  is `stay`, and with no `loaderDeps` the loader is not re-run
  (`node_modules/@tanstack/router-core/dist/esm/router.js:859,906`, `load-matches.js:429-436`). → The plan
  must not add `loaderDeps`, `shouldReload` or `staleTime`. Side note: clicking the header "Products" link
  from `/products?q=lap` therefore makes no request. Clicking it from `/products` (same href) still reloads
  as today (`router.js:540-545`).
- Edge case "other parameters in the URL": the router canonicalises the URL through `validateSearch`. On the
  server it redirects (`router.js:502-518`); on the client it replaces on mount
  (`node_modules/@tanstack/react-router/dist/esm/Transitioner.js:29-46`). With `validateSearch` returning
  only `q`, `/products?q=` redirects to `/products`, `?q=a&q=b` to `?q=a`, and unknown parameters such as
  `?utm_source=x` are dropped. The spec accepts this ("whether they are kept … is not specified"); it is
  listed under Risks.
- Rec: add a test runner (Vitest) in a separate change. The title filter and the `q` coercion are pure
  functions that would get cheap unit tests. Not part of this plan (spec D12; repository `CLAUDE.md`: no test
  runner).
- Rec: once merged, add one line to the root `CLAUDE.md` Conventions saying search params are parsed as plain
  text (router-level serializer), so future routes coerce in `validateSearch`. This is a docs question for
  the owner, not planned here.

## HOW decisions
- **Router-level plain-string search serialization**: `parseSearch: parseSearchWith(value => value)` and
  `stringifySearch: stringifySearchWith(JSON.stringify)` on `createRouter`, both exported from
  `@tanstack/react-router` (`node_modules/@tanstack/react-router/dist/esm/index.js:32,34`). Typed text then
  round-trips exactly, ordinary URLs stay readable (`?q=10`, `?q=iphone+9`), and `validateSearch` still
  coerces the numbers and booleans that qss `decode` produces. Rejected: keeping the default JSON
  serializer and coercing in `validateSearch`. It loses non-canonical numbers (`?q=1.50` becomes `1.5`),
  which breaks PS-AC14, and it writes quoted URLs. TanStack has no per-route serializer. (default, not
  questioned)
- **`validateSearch` returns exactly `{ q?: string }`.** String values are kept as is. Numbers and booleans
  go through `String(value)`, which is exact because `decode` converts only canonical forms (`qss.js:41-46`).
  For an array (repeated `q`), the first element is coerced the same way. Anything else, and `''`, becomes
  absent. Rejected: passing unknown parameters through, which widens the search type for no consumer.
  (default, not questioned)
- **No loader change.** Rely on the default "no reload on search-only change" (see Feasibility). Rejected:
  `staleTime: Infinity`, which would stop the refetch on re-entering `/products` (loading behaviour is a
  non-goal). Rejected: `shouldReload`, which is not needed. (default, not questioned)
- **The box text is local state that follows the URL `q`.** `useState(q ?? '')` starts the state from the URL.
  When the URL `q` changes, the state takes the new value during render ("adjust state when a prop changes",
  no `useEffect`). Each change writes the URL with `navigate({ search, replace: true, resetScroll: false })`.
  Rejected: binding the input `value` directly to `Route.useSearch()`. `useSearch` updates only after the
  load commits (`router.js:546-590`), so a controlled input would jump its caret or drop keys. Rejected: a
  debounce. The spec narrows on every change, and 30–200 items are cheap. (default, not questioned)
- **The list is derived during render from the box text.** The match is
  `title.toLowerCase().includes(query.toLowerCase())` with `query = text.trim()`, using no RegExp and no
  `useMemo`. `toLowerCase()` is locale-independent, so server and client render the same list. Rejected:
  filtering from `q`, which lags one commit behind the box. (default, not questioned)
- **Placement.** All feature code stays in `src/routes/products.tsx`. It has one consumer, so it stays
  colocated (react-frontend-architecture STR-2), and the route file keeps its loader. Pure helpers are
  private at the top of that file. The one new shared file is the UI primitive `src/components/ui/input.tsx`
  (standard shadcn new-york `Input`, written by hand). Rejected: an inline-styled `<input>` (`CLAUDE.md`:
  reuse or add `ui/` primitives). Rejected: `npx shadcn add input`, which needs the network and may touch
  config and dependencies. (default, not questioned)
- **`<input type="search">` without a `<form>`.** Enter has nothing to submit (PS-AC21). The browser's own
  clear affordances (the X button, and Escape in Chromium/WebKit) fire `onChange`, so the URL stays in
  sync. No custom key handlers are added. Rejected: a `<form>` with `preventDefault` (extra code for nothing).
  Rejected: `type="text"` (loses the `searchbox` role). (default, not questioned)
- **Status region.** A `role="status"` element is always mounted and holds only the message text. "Clear
  search" sits outside it. Rejected: mounting the region together with the message, which screen readers
  do not announce reliably. Rejected: making the whole block live, which would also read the button.
  (default, not questioned)
- **No test runner is added.** Verification is `npm run lint`, `npm run build`, SSR `curl` checks and manual
  UI checks (caller's brief, `CLAUDE.md`, spec D12). (answer from the caller)

## Affected areas & contracts
- `src/router.tsx`: router options gain the plain-string search serializer. This affects every route, but
  only `/products` declares search params (map source: root `CLAUDE.md` Layout; code
  `src/routes/{index,about,__root}.tsx`).
- `src/routes/products.tsx`: the route gains `validateSearch`. The page gains the search box, filtering,
  no-match state and the card min-width fix. The loader is unchanged (map source: `CLAUDE.md` Layout "data
  loading in route loaders"; code `src/routes/products.tsx:17-51`).
- `src/components/ui/input.tsx` (new): a shadcn/ui primitive next to `button.tsx` and `card.tsx` (map source:
  `CLAUDE.md` Layout and Conventions; `components.json` style `new-york`, `ui` alias `@/components/ui`).
- Generated, never edited: `src/routeTree.gen.ts`. Its `Register` (`src/routeTree.gen.ts:97-102`) picks up
  the new search type from `typeof Route` automatically (`CLAUDE.md` "Do not").
- Repository facts: one package, with no workspaces, `AGENTS.md` or `INSIGHTS.md`. CI
  (`.github/workflows/deploy.yml`) runs only on pushes to `main` and deploys. There is no PR check, so local
  lint and build are the only automated gate.
- Contracts: **new** `/products` URL search params `ProductsSearch { q?: string }` (spec "Contracts"). The
  only consumer is the `/products` page. Existing `<Link to="/products">` (`src/routes/__root.tsx:46`,
  `src/routes/index.tsx:30-35`) must keep compiling without a `search` prop, so `q` must be optional in the
  validated type. The product shape and network contract are unchanged.

## Verification commands
| Area | Test | Typecheck | Lint | Source |
|---|---|---|---|---|
| app (single package) | UNVERIFIED: no test command found | `npm run build` (`vite build && tsc --noEmit`) | `npm run lint` (`biome check .`; `npm run lint:fix` to apply fixes) | root `CLAUDE.md` Commands; `package.json` scripts; searched `README.md`, `package.json`, `.github/workflows/deploy.yml` (no test step), no Makefile/justfile |
| SSR HTML check (PS-AC11 and server-side checks) | `npm run dev`, then `curl -sL '<url>'` (e.g. `curl -sL 'http://localhost:3000/products?q=phone'`) | n/a | n/a | spec PS-AC11 verification hint; `package.json` `dev`. Use `-L` because the router may redirect non-canonical URLs |
| Manual UI and performance checks | browser checks from the spec's Verification column, on `npm run build` then `npm run start` | n/a | n/a | spec Acceptance criteria and Non-functional; `package.json` `start` |

## Architecture changes
- `src/router.tsx` (app composition root, router config): `createRouter({ …, parseSearch, stringifySearch })`.
- `src/routes/products.tsx` (route module): `validateSearch` with the `ProductsSearch` type and a private
  coercion helper. In `ProductsPage`: the box state and its adoption from `q`, the derived `visibleProducts`
  (private pure filter helper), the no-match branch with the persistent status region and "Clear search".
- `src/components/ui/input.tsx` (shared UI kit): the `Input` primitive.

```mermaid
sequenceDiagram
  participant V as Visitor
  participant P as ProductsPage (products.tsx)
  participant R as Router (router.tsx serializer)
  participant H as Browser history
  V->>P: types in search box
  P->>P: setText(value), list derived from text.trim()
  P->>R: navigate({ search: { q }, replace: true, resetScroll: false })
  R->>H: history.replace(?q=value) via stringifySearch (plain text)
  H-->>R: location change, load() with cause "stay" (no loader run)
  R->>R: parseSearch + validateSearch -> { q?: string }
  R-->>P: Route.useSearch().q committed
  P->>P: q differs from adopted q? adopt into text (no-op when equal)
  V->>H: Back / Forward
  H-->>R: popstate, load() with cause "stay"
  R-->>P: new q -> adopted into box, list follows
```

## Phased tasks

### Phase 1 — Search contract   (runs: sequential)
- **T1 — Plain-string search serialization and validated `q` on /products**
  - **Satisfies:** PS-AC13, PS-AC14, PS-AC15, PS-AC6 | support (T3 and T4 read the validated `q`)
  - **Action:**
    1. In `src/router.tsx`, import `parseSearchWith` and `stringifySearchWith` from `@tanstack/react-router`.
       Pass `parseSearch: parseSearchWith(value => value)` and
       `stringifySearch: stringifySearchWith(JSON.stringify)` to `createRouter`. Add a one-line comment:
       search values are kept as typed text, and routes coerce in `validateSearch`.
    2. In `src/routes/products.tsx`, add `type ProductsSearch = { q?: string }` and a private pure helper
       (e.g. `toQueryText(value: unknown): string | undefined`). A string is returned as is. A number or
       boolean becomes `String(value)`. An array becomes its first element, coerced the same way. Anything
       else becomes `undefined`. `''` becomes `undefined`.
    3. Add `validateSearch: (search: Record<string, unknown>): ProductsSearch => …` to the route. When `q` is
       undefined, return `{}`; otherwise return `{ q }`. Leave the loader exactly as it is. Add no
       `loaderDeps`, `shouldReload` or `staleTime`.
  - **Area:** app: `src/router.tsx`, route `/products`
  - **Type:** core
  - **Skills to use:** engineering-paved-path:typescript-expert, engineering-paved-path:security
  - **Owned paths:** `src/router.tsx`, `src/routes/products.tsx`
  - **Depends-on:** none
  - **Risk:** medium (router-wide serializer)
  - **Known gotchas:**
    - qss `decode` converts canonical number and boolean strings even with the identity parser
      (`node_modules/@tanstack/router-core/dist/esm/qss.js:41-65`), so the coercion in step 2 is required.
      `String()` restores the exact text because only canonical forms are converted.
    - The return type must be the explicit `ProductsSearch` with an optional `q`. A required key
      (`{ q: string | undefined }`) makes `<Link to="/products">` in `__root.tsx:46` and `index.tsx:30` fail
      `tsc`.
    - The server redirects when the rebuilt href differs from the request (`router.js:502-518`). Keep the
      coercion idempotent so a redirect target never redirects again.
    - Adding `loaderDeps` that include `q` would refetch on every keystroke, which breaks PS-AC6.
    - Never edit `src/routeTree.gen.ts`. If `npm run build` rewrites it, leave the generated content as
      produced and mention it in the task report.
  - **Acceptance:**
    - `npm run lint` and `npm run build` both exit 0.
    - Reading check: `src/router.tsx` passes both serializer options. `src/routes/products.tsx` has a
      `validateSearch` typed `ProductsSearch` and no `loaderDeps`, `shouldReload` or `staleTime`. The loader
      still contains the single `fetch('https://dummyjson.com/products')`.
    - With `npm run dev` running, each of `curl -sL 'http://localhost:3000/products?q=10'`,
      `curl -sL 'http://localhost:3000/products?q=%5B1%5D'` and `curl -sL 'http://localhost:3000/products?q=a&q=b'`
      returns the products page (contains `Buy for`), not the error page ("Failed to fetch" or "Try Again"
      absent). The box values are checked in T3.

### Phase 2 — Search UI   (runs: sequential)
- **T2 — `Input` UI primitive**
  - **Satisfies:** support (T3 renders the search box with it, for PS-AC1)
  - **Action:** Create `src/components/ui/input.tsx` with the standard shadcn/ui new-york (Tailwind v4)
    `Input`: `function Input({ className, type, ...props }: React.ComponentProps<'input'>)`, rendering
    `<input type={type} data-slot="input" className={cn(…)} {...props} />`. Use the shadcn base classes,
    including visible `focus-visible:` ring styles consistent with `button.tsx`, and `export { Input }`.
    Following React 19, `ref` arrives through `props` (no `forwardRef`). Write it by hand; do not run the
    shadcn CLI.
  - **Area:** app: `src/components/ui/`
  - **Type:** ui
  - **Skills to use:** engineering-paved-path:react-frontend-architecture, engineering-paved-path:react-best-practices
  - **Owned paths:** `src/components/ui/input.tsx`
  - **Depends-on:** none
  - **Risk:** low
  - **Known gotchas:**
    - Mirror the style of `button.tsx` and `card.tsx`: `import type * as React from 'react'`, `cn` from
      `@/lib/utils`, and a named export block.
    - Biome enforces the import groups in `biome.json`; run `npm run lint:fix` if ordering is reported.
    - The spec's Accessibility row requires a visible focus indicator, so do not drop the focus ring classes.
  - **Acceptance:**
    - `npm run lint` and `npm run build` exit 0.
    - `git diff --stat -- package.json package-lock.json` prints nothing (no new dependency).
    - The file exports only `Input`.

- **T3 — Search box, URL sync and title filtering on /products**
  - **Satisfies:** PS-AC1, PS-AC2, PS-AC3, PS-AC4, PS-AC5, PS-AC6, PS-AC7, PS-AC8, PS-AC9, PS-AC10, PS-AC11, PS-AC12, PS-AC21
  - **Action:** In `ProductsPage` in `src/routes/products.tsx`:
    1. Read `q` with `Route.useSearch()` and get `navigate` with `Route.useNavigate()`.
    2. Box state: `const [text, setText] = useState(q ?? '')` plus `const [adoptedQ, setAdoptedQ] = useState(q)`.
       During render, `if (q !== adoptedQ) { setAdoptedQ(q); setText(q ?? ''); }`. This covers reload,
       shared links and Back/Forward, without `useEffect`.
    3. `onChange`: call `setText(value)`, then
       `navigate({ search: value === '' ? {} : { q: value }, replace: true, resetScroll: false })`.
       Write the text exactly as typed (untrimmed).
    4. Derive during render: `query = text.trim()`; `visibleProducts = query === '' ? products :
       filterByTitle(products, query)`. `filterByTitle` is a private pure helper at the top of the file,
       generic over `{ title: string }` and using `title.toLowerCase().includes(query.toLowerCase())`. Keep
       source order. No RegExp, no `useMemo`, no `fetch` in the component.
    5. Layout: wrap the page in a column container (`flex flex-col gap-4 p-4`). Before the grid, render
       `<label htmlFor="product-search" className="sr-only">Search products</label>` and
       `<Input id="product-search" type="search" ref={inputRef} value={text} onChange={…}
       placeholder="Search products" autoComplete="off" className="w-full max-w-md" />`. The box comes first
       in DOM order. No `tabIndex` and no `<form>`. Create `inputRef` with `useRef<HTMLInputElement>(null)`
       here; T4 uses it.
    6. The grid (`flex flex-wrap gap-4`) maps `visibleProducts` with the existing card markup unchanged,
       except the card class `min-w-sm`, which becomes `min-w-[min(100%,24rem)]` (Feasibility note, PS-AC1 at
       320 px).
    7. When the query matches nothing, leave the grid empty for now; T4 adds the no-match state.
  - **Area:** route `/products`
  - **Type:** ui
  - **Skills to use:** engineering-paved-path:react-best-practices, engineering-paved-path:react-frontend-architecture, engineering-paved-path:typescript-expert
  - **Owned paths:** `src/routes/products.tsx`
  - **Depends-on:** T1, T2
  - **Risk:** medium
  - **Known gotchas:**
    - `Route.useSearch()` updates only after the router commits the load
      (`node_modules/@tanstack/router-core/dist/esm/router.js:546-590`). Never bind the input `value` to it
      directly, or the caret jumps and keys are lost.
    - `resetScroll` defaults to `true` (`router.js:426`, `scroll-restoration.js:118-165`). Without
      `resetScroll: false`, every keystroke scrolls the window to the top.
    - Use `toLowerCase()`, not `toLocaleLowerCase()`: it is the standard Unicode mapping, and server and
      client must render the same list or hydration mismatches.
    - Filter from `text`, not `q`, so the box and the list agree in the same render.
    - Do not log the query (spec Security: no new logging).
    - The initial state comes from `q`, so the server HTML is already narrowed and the box filled
      (PS-AC11). Text typed before hydration may be lost; the spec accepts this.
    - Biome `useExhaustiveDependencies` is a warning only; the plan uses no effects.
  - **Acceptance:**
    - `npm run lint` and `npm run build` exit 0.
    - With `npm run dev` running:
      - PS-AC11 / PS-AC10: `curl -sL 'http://localhost:3000/products?q=phone'` contains an `<input` with
        `value="phone"`, and every `data-slot="card-title"` text in it contains "phone" in some letter case.
      - PS-AC3: `curl -sL 'http://localhost:3000/products' | grep -o 'Buy for' | wc -l` prints `30`, and so
        does the same command for `'http://localhost:3000/products?q=%20%20'`.
      - PS-AC1 / PS-AC2: in the HTML of `/products`, the text `Search products` appears before the first
        `Buy for`.
      - PS-AC14: `curl -sL 'http://localhost:3000/products?q=1.50'` shows `value="1.50"`, and `?q=10` shows
        `value="10"`.
      - PS-AC15: `?q=a&q=b` shows `value="a"`, and `?q=%5B1%5D` shows `value="[1]"`.
    - Manual UI checks from the spec for PS-AC1, PS-AC2, PS-AC4, PS-AC5, PS-AC6, PS-AC7, PS-AC8, PS-AC9,
      PS-AC12, PS-AC13 and PS-AC21 (see AC coverage). Report them as UNVERIFIED unless a person ran them.

- **T4 — No-match state: message, "Clear search", focus, announcement**
  - **Satisfies:** PS-AC16, PS-AC17, PS-AC18, PS-AC19, PS-AC20, PS-AC22, PS-AC23
  - **Action:** In `ProductsPage` in `src/routes/products.tsx`:
    1. `const noMatch = query !== '' && visibleProducts.length === 0`.
    2. Directly after the search box, render a status region that is always mounted,
       `<div role="status" className="min-w-0 wrap-anywhere">`. When `noMatch`, it contains one text node
       `{`No products match "${query}"`}` (a template literal, straight ASCII quotes, the trimmed query);
       otherwise it is empty.
    3. When `noMatch`, render `<Button type="button" variant="outline" onClick={clearSearch}>Clear search</Button>`
       outside the status region, in place of the grid. Otherwise render the grid from T3.
    4. `clearSearch`: `setText('')`, then `navigate({ search: {}, replace: true, resetScroll: false })`, then
       `inputRef.current?.focus()`.
    5. Render the query only as JSX text. Never use `dangerouslySetInnerHTML`, and never put it in
       `title`/`head`.
    6. Make sure every flex ancestor of the message allows shrinking (`min-w-0`), so a 300-character
       unbroken query wraps at 320 px.
  - **Area:** route `/products`
  - **Type:** ui
  - **Skills to use:** engineering-paved-path:react-best-practices, engineering-paved-path:security
  - **Owned paths:** `src/routes/products.tsx`
  - **Depends-on:** T3
  - **Risk:** low
  - **Known gotchas:**
    - The live region must already be in the DOM before the message text appears, or VoiceOver and NVDA
      may stay silent.
    - Do not move focus when the message appears (PS-AC20); move it only in `clearSearch` (PS-AC19).
    - An empty catalog with an empty query shows no message (`noMatch` is false), as the spec requires. An
      empty catalog with a non-empty query shows the message.
    - Typographic quotes would break the exact string `No products match "<query>"`.
    - `wrap-anywhere` exists in the installed Tailwind 4.2.4 (`node_modules/tailwindcss/dist/lib.js:10`).
      `break-words` alone does not shrink the min-content width inside flex.
  - **Acceptance:**
    - `npm run lint` and `npm run build` exit 0.
    - With `npm run dev` running:
      - PS-AC16 / PS-AC17: `curl -sL 'http://localhost:3000/products?q=%20%20zzzz%20%20'` contains
        `No products match &quot;zzzz&quot;` and `Clear search`, and no `Buy for`.
        `curl -sL 'http://localhost:3000/products?q=phone'` contains no `Clear search`.
      - PS-AC22: `curl -sL 'http://localhost:3000/products?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E'`
        contains `&lt;img src=x onerror=alert(1)&gt;` and no raw `<img src=x`.
      - PS-AC5: `curl -sL 'http://localhost:3000/products?q=.*'` contains `No products match`.
    - Manual UI checks from the spec for PS-AC18, PS-AC19, PS-AC20 and PS-AC23 (see AC coverage). Report them
      as UNVERIFIED unless a person ran them.

## AC coverage
| AC-ID | Priority | Verification (spec) | Tasks | Planned test / check |
|---|---|---|---|---|
| PS-AC1 | P1 | UI check | T2, T3 | curl: `Search products` before the first `Buy for` on `/products`; manual: box above the first card at 1280 and 320 px, no horizontal scroll at 320 px, a11y tree name "Search products" |
| PS-AC2 | P2 | UI check | T3 | reading: input precedes the grid in JSX, no `tabIndex`; manual: Tab from the header reaches the box before any "Buy for" |
| PS-AC3 | P1 | UI check | T1, T3 | curl: `grep -o 'Buy for' \| wc -l` = 30 for `/products` and `?q=%20%20` (`?q=` redirects to `/products`); manual: same cards, same order |
| PS-AC4 | P1 | UI check | T3 | curl: `?q=phone` titles all contain "phone"; manual: `phone`, `PHONE`, `  phone  ` show the same cards |
| PS-AC5 | P2 | UI check | T3, T4 | curl: `?q=.*` shows `No products match`; manual: `?q=(` and `?q=%5C` render the page, not the error page |
| PS-AC6 | P1 | UI check | T1, T3, T4 | reading: no `loaderDeps`/`shouldReload`/`staleTime`, loader unchanged, no `fetch` in the component; manual: network panel shows 0 requests to `dummyjson.com` while typing, deleting and using "Clear search" |
| PS-AC7 | P1 | UI check | T3 | manual: typing `lap` shows `/products?q=lap`, no document request |
| PS-AC8 | P1 | UI check | T3 | manual: deleting all text shows `/products` |
| PS-AC9 | P2 | UI check | T3 | reading: `replace: true` on navigate; manual: Home → Products → type `lap` → Back shows Home |
| PS-AC10 | P1 | UI check | T1, T3 | curl: `?q=phone` has `value="phone"`; manual: new tab on `/products?q=phone` |
| PS-AC11 | P2 | command + UI check | T3 | command: `npm run dev` + `curl -sL 'http://localhost:3000/products?q=phone'` contains only matching titles and `value="phone"`; manual: no flash on a throttled reload |
| PS-AC12 | P2 | UI check | T3 | manual: on `/products?q=lap` click header "Products", press Back, box shows `lap` and the list is narrowed |
| PS-AC13 | P2 | UI check | T1, T3 | manual: type `10`, `true`, `[1]`, `"x"`, reload, box text identical |
| PS-AC14 | P2 | UI check | T1, T3 | curl: `?q=10` has `value="10"`, `?q=1.50` has `value="1.50"`; manual: `/products?q=10` narrows by `10` |
| PS-AC15 | P2 | UI check | T1, T3 | curl: `?q=%5B1%5D` and `?q=a&q=b` render the products page (`value="[1]"`, `value="a"`); manual: `?q={"a":1}` shows no error page, cards match the box |
| PS-AC16 | P1 | UI check | T4 | curl: `?q=%20%20zzzz%20%20` contains `No products match &quot;zzzz&quot;`, no `Buy for`; manual: typing `  zzzz  ` |
| PS-AC17 | P1 | UI check | T4 | curl: `Clear search` present with the message, absent for `?q=phone`; manual |
| PS-AC18 | P1 | UI check | T4 | manual: mouse click, Enter and Space each give an empty box, `/products` and all cards |
| PS-AC19 | P2 | UI check | T4 | manual: keyboard-only Clear moves focus to the box, typed characters go into it |
| PS-AC20 | P2 | UI check | T4 | reading: persistent `role="status"` holding only the message; manual: VoiceOver/NVDA reads the message, focus stays in the box |
| PS-AC21 | P1 | UI check | T3 | reading: no `<form>` around the box; manual: Enter after `lap`, no document request, nothing changes |
| PS-AC22 | P1 | UI check | T4 | curl: `<img …>` query appears as `&lt;img src=x onerror=alert(1)&gt;`, no raw `<img src=x`; manual: no dialog, no image element |
| PS-AC23 | P2 | UI check | T4 | manual: `?q=` + 300 characters without spaces at 320 px, no horizontal scrollbar |

Uncovered ACs: none

## Execution brief (multi-agent only)
Not applicable: single-agent mode. One implementer works T1 → T2 → T3 → T4 in order on branch
`feat/products-search`, with no git writes inside tasks. Never push to `main`, because every push to `main`
deploys (`CLAUDE.md`).

## Testing strategy
- Unit / integration: none. The repository has no test runner, and this plan does not add one (see
  Recommendations). Every task is gated by `npm run lint` and `npm run build`; the build includes the
  `tsc --noEmit` typecheck.
- Server-rendered output: T1, T3 and T4 use `npm run dev` plus `curl -sL` checks (Verification commands)
  for PS-AC3, PS-AC5, PS-AC10, PS-AC11, PS-AC14, PS-AC15, PS-AC16, PS-AC17 and PS-AC22.
- Manual UI (person or plan-verifier, on `npm run build` + `npm run start`): the spec's UI checks in the AC
  coverage table, run at 1280 px and 320 px, keyboard-only, and with VoiceOver or NVDA. The network panel
  covers PS-AC6 and the Network budget. A performance-panel recording of a typed query covers INP ≤ 100 ms.
- e2e: none available. Anything not run is reported as UNVERIFIED.

## Risks & mitigations
- No automated behaviour tests (UNVERIFIED area: the app has no test command), so regressions can slip →
  curl checks for server output and a manual checklist per AC; recommend Vitest as a follow-up.
- The router-wide serializer changes how every route parses search params. Future params arrive as strings
  (or a number or boolean for canonical forms), never as JSON objects → only `/products` uses search today.
  Recommend a `CLAUDE.md` note.
- Canonical redirects drop unknown parameters (`?utm_source=x`) and collapse `?q=`/repeated `q` →
  accepted by the spec as unspecified. If tracking parameters matter, return them from `validateSearch` in
  a follow-up.
- During fast typing, a late commit of an older `q` could briefly overwrite the box. The race was not
  traced to the end; `cancelMatches` aborts older loads (`router.js:237-247`) → it heals on the next commit.
  Verify with fast typing and pasting during the manual check. If it shows, adopt `q` only on history
  traversal.
- The card min-width change touches existing layout (PS-AC1 at 320 px) → desktop layout stays identical. The
  owner may veto it; see Feasibility notes.
- With `type="search"`, Chromium/WebKit clear the box on Escape → this goes through `onChange` and keeps the
  URL in sync. Switch to `type="text"` if the owner objects.
- INP budget (≤ 100 ms, up to 200 products) is not measured automatically → filtering is O(n) over at most
  200 short strings, with no loader run per keystroke. Measure in the manual check; if it exceeds the
  budget, render the list from `useDeferredValue(text)`.
- `npm run build` may regenerate `src/routeTree.gen.ts` → never hand-edit it, and report any regenerated
  diff.
- Pushing to `main` deploys → work on `feat/products-search` and open a pull request.

## Red-flags check
- [x] Spec is Approved with no open markers; no AC was added, renumbered or reworded
- [x] Every task has `Satisfies`; every AC is in the coverage table; uncovered ACs are flagged
- [x] Every P1 AC has a task whose Acceptance names its test or check
- [x] Every Acceptance command comes from Verification commands; `UNVERIFIED` areas are listed under Risks
- [x] Execution mode is recorded and the plan is shaped for it
- [x] Dependencies form a DAG (no cycles)
- [x] (multi-agent) Concurrent tasks have non-overlapping Owned paths; the execution brief is present (n/a: single-agent)
- [x] Every Acceptance is measurable
- [x] Shared-contract changes are an explicit early task that updates every documented copy or consumer
