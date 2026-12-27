Generated on 2026-12-27 after the feature commit; base origin/main; branch feat/products-search; working tree clean when the checks ran. This replaces the earlier pre-commit matrix.

## Plan Verifier result: Product search on /products

Spec: `specs/2026-12-27-products-search.md` (Approved, open markers: 0) · Plan: `docs/plans/products-search.md` (Approved, commit `b948434`) · Feature commit: `b6f4ad1`

**Verdict: INCOMPLETE. 0 failed, 10 verified, 13 cannot-verify (they need a person in a browser or with a screen reader).**
Not mergeable as "fully verified" until the 13 browser/screen-reader rows are checked by a person.

### Commands run
| Command | Result |
|---|---|
| `npm run lint` | exit 0, "Checked 18 files … No fixes applied." |
| `npm run build` (`vite build` + `tsc --noEmit`) | exit 0, "✓ built in 109ms", no type errors |
| test command | UNVERIFIED: the repo has no test runner (plan and `CLAUDE.md`); none invented |
| `npm run dev` on :3000 + the plan's `curl -sL` checks | run (results below); the server was stopped afterwards and port 3000 was confirmed free |

### curl results (dev server, 2026-12-27)
| Request | Result |
|---|---|
| `/products` | 30 × `Buy for`; the text `Search products` is at byte 1266, the first `Buy for` at byte 3549 |
| `?q=%20%20` and `?q=` | 30 cards each; no `No products match`, no `Clear search` |
| `?q=essence`, `?q=ESSENCE`, `?q=%20%20essence%20%20` | the same single card, "Essence Mascara Lash Princess"; no `Clear search` |
| `?q=phone` | `value="phone"` is in the box, 0 cards, `No products match`, `Clear search`. **No title in the current 30 items contains "phone"**, so the plan's "every title contains phone" check holds only vacuously, and its "`?q=phone` has no `Clear search`" check cannot apply to this data. I used `essence` for the matching-title checks instead |
| `?q=%20%20zzzz%20%20` | `No products match &quot;zzzz&quot;`, `Clear search`, 0 `Buy for` |
| `?q=10` | `value="10"`, products page, no error page |
| `?q=1.50` | `value="1.50"`, products page |
| `?q=%5B1%5D` | `value="[1]"`, products page, no error page |
| `?q=a&q=b` | `value="a"`, 21 cards (titles containing "a"), no error page |
| `?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E` | `&lt;img src=x onerror=alert(1)&gt;` appears (twice: the box value and the message); 0 raw `<img src=x` |
| `?q=.*` | `No products match &quot;.*&quot;` |
| `?q=(` and `?q=%5C` | products page renders with the no-match message; no error page |

### Traceability matrix (AC → task → check → commit)
Task and implementation evidence are from `b6f4ad1` (spec ACs PS-AC1 to PS-AC23; all have a plan task). Task T2 is a support task with no AC.

| AC-ID | P | task | implementation evidence | check run | commit | status |
|---|---|---|---|---|---|---|
| PS-AC1 | P1 | T2, T3 | `products.tsx` label "Search products" and `<Input type="search">` before the grid; card `min-w-[min(100%,24rem)]` | curl: label before the first card. Not run: box above the cards at 1280 px and 320 px, no horizontal scroll, accessibility-tree name | b6f4ad1 | cannot-verify |
| PS-AC2 | P2 | T3 | input precedes the grid in JSX, no `tabIndex` | reading only. Not run: Tab order in a browser | b6f4ad1 | cannot-verify |
| PS-AC3 | P1 | T1, T3 | `query === '' ? products : …`; `toQueryText` maps `''` to undefined | curl: 30 cards for `/products`, `?q=%20%20`, `?q=` | b6f4ad1 | verified |
| PS-AC4 | P1 | T3 | `toLowerCase().includes(needle)` on the trimmed query | curl: `ESSENCE` and `  essence  ` give the same one matching card. Manual comparison in a browser not run | b6f4ad1 | verified |
| PS-AC5 | P2 | T3, T4 | no RegExp in the filter | curl: `.*`, `(` and `\` are matched literally and render the page, not the error page | b6f4ad1 | verified |
| PS-AC6 | P1 | T1, T3, T4 | loader unchanged, one `fetch`; no `loaderDeps`, `shouldReload`, `staleTime`; no fetch in the component | reading only. Not run: network panel shows 0 requests while typing, deleting, clearing | b6f4ad1 | cannot-verify |
| PS-AC7 | P1 | T3 | `navigate({ search: {q: value}, replace: true, resetScroll: false })` | needs a browser | b6f4ad1 | cannot-verify |
| PS-AC8 | P1 | T3 | `value === '' ? {} : { q: value }` | needs a browser | b6f4ad1 | cannot-verify |
| PS-AC9 | P2 | T3 | `replace: true` | needs a browser (Home → Products → type → Back) | b6f4ad1 | cannot-verify |
| PS-AC10 | P1 | T1, T3 | `useState(q ?? '')` | curl: `?q=phone` has `value="phone"`; `?q=essence` narrows the list | b6f4ad1 | verified |
| PS-AC11 | P2 | T3 | the initial state comes from `q`, so the server renders it narrowed | curl: server HTML for `?q=essence` already has 1 card and the box value. Throttled-reload flash check is a browser check and was not run | b6f4ad1 | verified |
| PS-AC12 | P2 | T3 | the box adopts a changed `q` during render | needs a browser (header link, then Back/Forward) | b6f4ad1 | cannot-verify |
| PS-AC13 | P2 | T1, T3 | `parseSearchWith`/`stringifySearchWith` plain-string pair in `router.tsx` | needs a browser (type `10`, `true`, `[1]`, `"x"`, reload) | b6f4ad1 | cannot-verify |
| PS-AC14 | P2 | T1, T3 | `String(item)` for number and boolean | curl: `?q=10` gives `value="10"`, `?q=1.50` gives `value="1.50"`, no error page | b6f4ad1 | verified |
| PS-AC15 | P2 | T1, T3 | array becomes its first element; other types become undefined | curl: `?q=%5B1%5D` gives `value="[1]"`, `?q=a&q=b` gives `value="a"`, no error page. The `{"a":1}` browser case was not run | b6f4ad1 | verified |
| PS-AC16 | P1 | T4 | `No products match "${query}"` with the trimmed query | curl: `No products match &quot;zzzz&quot;`, 0 `Buy for` | b6f4ad1 | verified |
| PS-AC17 | P1 | T4 | "Clear search" button only when `noMatch` | curl: present with the message (`zzzz`), absent for the matching `essence` query. Plan's `?q=phone` absence check does not apply to this data (see above) | b6f4ad1 | verified |
| PS-AC18 | P1 | T4 | `clearSearch` empties the text and navigates with `search: {}` | needs a browser (mouse, Enter, Space) | b6f4ad1 | cannot-verify |
| PS-AC19 | P2 | T4 | `inputRef.current?.focus()` in `clearSearch` | needs a browser (keyboard-only) | b6f4ad1 | cannot-verify |
| PS-AC20 | P2 | T4 | `<output>` always mounted, holds only the message; button outside | needs a screen reader (VoiceOver or NVDA). `<output>` replaces the plan's `<div role="status">`; it carries the implicit status role | b6f4ad1 | cannot-verify |
| PS-AC21 | P1 | T3 | no `<form>`, no key handlers | reading only. Not run: Enter in a browser | b6f4ad1 | cannot-verify |
| PS-AC22 | P1 | T4 | the query is a JSX text node; no `dangerouslySetInnerHTML` | curl: `&lt;img src=x onerror=alert(1)&gt;` present, no raw `<img src=x`. Browser "no dialog" check not run | b6f4ad1 | verified |
| PS-AC23 | P2 | T4 | `min-w-0 wrap-anywhere` on the status element | needs a browser at 320 px | b6f4ad1 | cannot-verify |

### Counts
- Verified: 10 (P1: PS-AC3, 4, 10, 16, 17, 22; P2: PS-AC5, 11, 14, 15)
- Failed: 0
- Missing: 0
- Cannot-verify: 13 (P1: PS-AC1, 6, 7, 8, 18, 21; P2: PS-AC2, 9, 12, 13, 19, 20, 23)

### Unclosed before merge
The 13 cannot-verify rows need a person: browser checks (PS-AC1, 2, 6, 7, 8, 9, 12, 13, 18, 19, 21, 23, including 320 px and the network panel) and a screen reader (PS-AC20). Six are P1: PS-AC1, 6, 7, 8, 18, 21.

### Other notes
- The plan's `?q=phone` curl check no longer exercises matching titles, because none of the 30 products has "phone" in its title. The plan could use a term such as `essence` instead.
- The INP budget in the spec's non-functional section was not measured.
- No product code was changed. The spec's Traceability table was not edited.

## Browser checks (2026-12-27)

The browser rows above were then run in headless Chrome against `npm run dev` (Chrome DevTools Protocol:
input events, `Network.requestWillBeSent` for every request, device-metrics override for widths).

| AC | Check | Observed | Status |
|---|---|---|---|
| PS-AC1 | box above the first card at 1280 px and 320 px; accessible name; no horizontal scroll at 320 px | above at both widths; name "Search products"; no horizontal scroll | verified |
| PS-AC2 | Tab from the page start | first stop is the search box, before any "Buy for" button | verified |
| PS-AC6 | requests to dummyjson.com while typing, deleting and clearing | 0 | verified |
| PS-AC7 | type `lap` | URL `?q=lap`, 0 new document requests | verified |
| PS-AC8 | delete back to empty | URL has no `q`, box empty | verified |
| PS-AC9 | Home → Products (link) → type `lap` → Back once | back on `/` | verified |
| PS-AC12 | `?q=mascara` → header link Products → Back | header link: no `q`, 30 cards; Back: box `mascara`, `?q=mascara`, 1 card | verified |
| PS-AC13 | type `10`, `true`, `[1]`, `"x"`, reload | each value comes back unchanged in the box | verified |
| PS-AC18 | "Clear search" by mouse, Enter and Space | each time: box empty, no `q`, all 30 cards | verified |
| PS-AC19 | keyboard clear, then type `x` | focus on the box after clearing; `x` goes into the box | verified |
| PS-AC20 | no-match message | `<output>` element (implicit status role) holds "No products match …"; focus stays in the box. Spoken output with VoiceOver or NVDA not tested | cannot-verify (screen reader) |
| PS-AC21 | Enter in the box with `lap` | URL and cards unchanged, 0 new document requests | verified |
| PS-AC23 | 300-character query at 320 px | "No products match" shown, no horizontal scroll | verified |

No page errors during the run.

### Counts after the browser checks
- Verified: 22
- Failed: 0
- Missing: 0
- Cannot-verify: 1 (PS-AC20, P2: needs a screen reader)

**Verdict after the browser checks: all P1 criteria verified; one P2 row needs a person with a screen reader.**
