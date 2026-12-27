# Spec: Product search on /products

| Field | Value |
|---|---|
| Status | Approved (2026-12-27) in the authoring session: the request told the spec author to treat the stated decisions as approved; there is no separate owner record |
| Owner | Repository owner |
| Date | 2026-12-27 · updated 2026-12-27 |
| Areas | `/products` page (route `src/routes/products.tsx`, existing) |
| Related | none — no prior specs or plans (`specs/` and `docs/plans/` did not exist before this spec); no `INSIGHTS.md` in the repository; conventions from root `CLAUDE.md` |
| AC prefix | PS |

## Problem & goals

The `/products` page renders one card per product returned by the product source, in one wrapping grid
with no way to narrow it (`src/routes/products.tsx:28-50`). A visitor looking for a specific product has to
scroll and scan every card, and cannot send someone a link to a narrowed view.

Goals (observable outcomes):
- A visitor narrows the visible product cards by typing part of a product title, case-insensitive and
  ignoring surrounding spaces.
- The narrowed view survives a reload and can be shared: the query lives in the URL as `?q=`.
- When nothing matches, the visitor sees why (`No products match "<query>"`) and gets back to the full
  list in one action ("Clear search").
- An empty query shows every product, exactly as the page does today.

## Non-goals

- **Searching beyond the products the page already loads.** The page loads the source's default page:
  30 of 194 products (`limit: 30`, `total: 194` — DummyJSON products docs,
  https://dummyjson.com/docs/products). The search narrows those 30; it does not query the source.
  DummyJSON's own search endpoint (`/products/search?q=`) also matches descriptions, so it would not meet
  the title-only rule either. Searching the full catalog or adding pagination is a separate feature.
- **Matching other fields** (description, price, category, brand) — title only.
- **Fuzzy matching**: no typo tolerance, no accent/diacritic folding (`cafe` does not match `Café`), no
  word-prefix or relevance ranking, no highlighting of the matched part of a title.
- **Visible result count** ("12 of 30 products") — not requested; can be added later.
- **Keyboard shortcuts** (e.g. `/` to focus the box, Escape to clear) — not requested.
- **Remembering the query across in-app navigation.** Links into `/products` (header "Products",
  `src/routes/__root.tsx:46-48`; home "View products", `src/routes/index.tsx:30-35`) keep opening the
  unfiltered list. Browser Back/Forward still restores a query because it lives in the URL (PS-AC12).
- **Changing the existing loading, error or empty-catalog behaviour** of the page.
- **A translation layer** — the repository has none; strings are English (see Non-functional).
- **Adding a test runner** — `CLAUDE.md` states there is none; whether to add one is a planning decision.

## Users & flows

**Actor:** any visitor of `/products`. The app has no sign-in today, so there is no permission or tenancy
boundary. A second actor is **whoever authors a link** to `/products?q=…`; that person can be anyone, so
`q` is untrusted.

**Happy path**
1. The visitor opens `/products` without `q`. A search box labelled "Search products" sits above the cards;
   it is empty and every loaded product is shown (PS-AC1, PS-AC3).
2. The visitor types `phone`. After each change the cards narrow to products whose title contains `phone`,
   ignoring case and surrounding spaces (PS-AC4). No new request goes to the product source (PS-AC6). The
   address bar becomes `/products?q=phone` without a reload and without a new history entry (PS-AC7,
   PS-AC9).
3. The visitor reloads, or opens the same link in another browser. The box shows `phone` and the same
   narrowed list is in the first rendered page (PS-AC10, PS-AC11).
4. The visitor types `zzzz`. No cards match; the page shows `No products match "zzzz"` and a
   "Clear search" button (PS-AC16, PS-AC17). Screen-reader users hear the message (PS-AC20).
5. The visitor activates "Clear search". The box empties, `q` leaves the URL, every loaded product returns,
   and focus moves to the search box (PS-AC18, PS-AC19).

**Invariant:** the URL's `q` is the single source of the query. The box text and the card list always
agree with it, whether the change came from typing, "Clear search", a reload, a shared link, or Back/Forward.

**States**
- **Loading:** unchanged. The page renders once the existing product request has finished (on the server
  for a full page load, in the browser for in-app navigation). The search box appears together with the
  cards.
- **Error:** unchanged. If the product request fails, the existing error page with "Try Again" is shown
  (`src/routes/products.tsx:20-22`, `src/components/DefaultCatchBoundary.tsx:13-46`). There is no search box;
  the URL, including `q`, stays as it was.
- **Empty query** (no `q`, empty `q`, or only spaces): every loaded product (PS-AC3).
- **Some matches:** only the matching cards, in source order (PS-AC4).
- **No match:** message and "Clear search" button instead of cards (PS-AC16, PS-AC17).
- **Empty catalog** (source returns zero products): with an empty query, no cards and no message, as
  today (accepted, see Non-goals). With a non-empty query, the no-match message.
- **Stale data:** not applicable. The query never triggers a refetch; data is as fresh as the last page
  load, as today.
- **Large data:** 30 products today; budgets hold for up to 200 (see Non-functional).
- **Narrow screens:** box and message fit at 320 px width without horizontal scrolling (PS-AC1, PS-AC23).

```mermaid
flowchart TD
  open(["Visitor opens /products, with or without ?q="]) --> load["Existing product request to DummyJSON"]
  load -->|fails| err["Existing error page with Try Again"]
  load -->|ok| apply["Box shows q; query is q with surrounding spaces trimmed"]
  typed(("Visitor types")) --> url["URL q replaced with box text; no reload, no new request"]
  url --> apply
  clear(("Clear search")) --> reset["Box emptied, q removed, focus to box"]
  reset --> apply
  history(("Back or Forward")) --> apply
  apply --> isEmpty{"Query empty?"}
  isEmpty -->|yes| all["Every loaded product"]
  isEmpty -->|no| anyMatch{"Any title contains the query, ignoring case?"}
  anyMatch -->|yes| some["Matching cards only, in source order"]
  anyMatch -->|no| none["No-match message and Clear search button"]
```

## Design sources & gaps found

| Source | What it shows |
|---|---|
| Request text (relayed by the caller, 2026-12-27) | Search box on `/products`; filter by title, case-insensitive, trimmed; query in URL as `?q=`; reload/shared link shows the same list; no-match text `No products match "<query>"` with "Clear search" that empties the query; empty query shows all |
| `src/routes/products.tsx:6-11` | Product shape used by the page: `id`, `title`, `description`, `price` |
| `src/routes/products.tsx:17-26` | Products come from `https://dummyjson.com/products` at navigation time; non-OK response throws "Failed to fetch products"; no URL search parameters declared |
| `src/routes/products.tsx:28-50` | One card per product (title, description, "Buy for {price}" button) in a wrapping grid; no heading, no search UI |
| `src/routes/__root.tsx:42-52`, `src/routes/index.tsx:30-35` | Header link "Products" and home link "View products" go to `/products` without parameters |
| `src/router.tsx:10-13` | Router preloads on link hover intent and restores scroll position |
| `src/components/DefaultCatchBoundary.tsx:13-46` | Existing error page with "Try Again" (re-runs the current URL) |
| `src/components/ui/` | Only button and card primitives exist; no text-input primitive yet (evidence for planning, not a requirement) |
| Root `CLAUDE.md` (Conventions, Commands) | State that must survive reload or sharing lives in the URL, typed on the route; no test runner; verify with `npm run lint` and `npm run build` |
| DummyJSON docs and live response (via researcher, 2026-12-27) | Default page is 30 items of `total: 194`; `/products/search?q=` exists but also matches descriptions |

Gaps the request does not cover, and how each is settled:
- Match type (substring, prefix or whole word; inner spaces; special characters) → substring anywhere in the
  title, inner spaces significant, every character literal → PS-AC4, PS-AC5.
- Fuzzy matching or accent folding → Non-goal.
- Whether typing refetches products → it must not → PS-AC6.
- When the URL updates and how it affects history → on every change, replacing the current entry →
  PS-AC7, PS-AC9.
- What the URL holds for an empty box, or for text with surrounding spaces → empty box removes `q`; otherwise
  the box text exactly as typed (trimming applies to matching and to the message only) → PS-AC7, PS-AC8.
- First render with `?q=` (server-rendered page) could flash the unfiltered list → PS-AC11.
- Back/Forward between two `/products` entries with different `q` → PS-AC12.
- Text that looks like a number, boolean or JSON, typed or hand-written in a URL, and repeated `q` →
  PS-AC13, PS-AC14, PS-AC15.
- Which query the no-match message quotes → the trimmed query → PS-AC16.
- Query text from a shared link is echoed into the page → shown as plain text only → PS-AC22.
- Long query in the message on narrow screens → PS-AC23.
- Accessibility the request does not mention: accessible name, keyboard order, focus after "Clear search",
  screen-reader announcement → PS-AC1, PS-AC2, PS-AC19, PS-AC20.
- Enter in the box could submit and reload the page → PS-AC21.
- Placement of the box → above the cards → PS-AC1.
- Search scope: the page loads only 30 of 194 products → Non-goal (search covers loaded products only).
- In-app links into `/products` drop `q` → Non-goal (they open the unfiltered list).
- Visible result count → Non-goal.
- Empty-catalog look → Non-goal (unchanged).

## Inputs & provenance

| Input | Produced by | When | Trust | If missing |
|---|---|---|---|---|
| Product list (`id`, `title`, `description`, `price`) | DummyJSON public API, through the page's existing product request (`src/routes/products.tsx:18-24`) | On each navigation to `/products`: on the server for a full page load, in the browser for in-app navigation (may be preloaded on link hover, `src/router.tsx:10`) | untrusted (third party) | Request fails or is non-OK → existing error page with "Try Again", unchanged (accepted; see Edge cases) |
| Number of loaded products | DummyJSON default page size | Same as above | untrusted | Currently 30 of 194; search covers only the loaded ones (Non-goals) |
| Product `title` | DummyJSON, per product | Same as above | untrusted; displayed as text only | Declared as text by the page's existing shape (`src/routes/products.tsx:8`); missing title → accepted, see Edge cases |
| URL parameter `q` | The visitor (typed address, reload, Back/Forward) or anyone who authors a link | Page open, reload, history navigation | untrusted | Absent → empty query → every loaded product (PS-AC3) |
| Search box text | The visitor (keyboard, paste, browser autofill) | On every change | untrusted | Empty → every loaded product (PS-AC3) and `q` removed from the URL (PS-AC8) |

## Contracts (shape level)

**New — `/products` URL search parameters**

```
ProductsSearch { q?: string }
```

- `q` is the search box text exactly as typed, including any surrounding spaces. It is absent when the
  box is empty (PS-AC7, PS-AC8).
- Ordinary text is readable in the address bar, e.g. `?q=lap`, `?q=iphone%209` or `?q=iphone+9`.
  The planner may choose how to encode text that looks like a number, boolean, JSON or a quoted string,
  within PS-AC13–PS-AC15: typed text must round-trip exactly, a hand-written `?q=10` means the text
  `10`, and odd values never produce an error page.
- Derived, not stored: **query** = `q` with surrounding whitespace removed. It drives matching (PS-AC4)
  and the no-match message (PS-AC16).
- No other search parameter is introduced. Other parameters in the URL do not affect the list.

**Consumers of this contract:** the `/products` page itself. Existing links into `/products`
(`src/routes/__root.tsx:46`, `src/routes/index.tsx:31`) send no `q`, so they keep working and open the
unfiltered list. **Backward compatible:** `/products` without parameters behaves as today, plus an empty
search box.

**Unchanged — product shape consumed from the source:**
`Product { id: number, title: string, description: string, price: number }` (`src/routes/products.tsx:6-11`).
No new network contract: no new endpoint, and no request to the product source carries the query.

## Acceptance criteria

| ID | Priority | EARS criterion | Verification |
|---|---|---|---|
| PS-AC1 | P1 | WHEN a visitor opens `/products`, the system SHALL show a text search box with the accessible name "Search products" above the product cards. | UI check: box above the first card at 1280 px and 320 px viewport widths, no horizontal scroll at 320 px; accessibility tree shows the name "Search products" |
| PS-AC2 | P2 | The system SHALL place the search box before the first product card in keyboard (Tab) order. | UI check: tabbing from the header links reaches the box before any "Buy for" button |
| PS-AC3 | P1 | WHILE the query is empty (no `q`, an empty `q`, or a `q` of only spaces), the system SHALL show every loaded product in the order the source returned them. | UI check: `/products`, `/products?q=` and `/products?q=%20%20` each show the same 30 cards in the same order as before this feature |
| PS-AC4 | P1 | WHEN the query changes, the system SHALL show only the loaded products whose title contains the query (search box text without surrounding spaces) as a substring, ignoring letter case, in source order. | UI check: `phone`, `PHONE` and `  phone  ` show the same cards; every shown title contains "phone" in some letter case; no loaded product whose title contains it is hidden |
| PS-AC5 | P2 | The system SHALL match every character of the query literally, including inner spaces and characters such as `.`, `*`, `?`, `+`, `(`, `[`, `\` and `%`. | UI check: `?q=.*` shows the no-match message (not every product); `?q=(` and `?q=%5C` show the page without an error page |
| PS-AC6 | P1 | WHEN the query changes through typing or "Clear search", the system SHALL narrow or restore the already loaded products without sending any request to the product source. | UI check: browser network panel shows zero requests to `dummyjson.com` while typing 10 characters, deleting them, and using "Clear search" |
| PS-AC7 | P1 | WHEN the visitor changes the text in the search box, the system SHALL set the URL's `q` parameter to that text without reloading the page. | UI check: typing `lap` makes the address bar show `/products?q=lap`; network panel shows no new document request |
| PS-AC8 | P1 | WHEN the search box becomes empty, the system SHALL remove the `q` parameter from the URL. | UI check: after deleting all text the address bar shows `/products` with no `q` |
| PS-AC9 | P2 | WHEN the visitor changes the text in the search box, the system SHALL replace the current browser history entry instead of adding a new one. | UI check: Home → Products → type `lap` → press Back once → the Home page is shown |
| PS-AC10 | P1 | WHEN `/products` is opened with a `q` parameter (reload, typed address or shared link), the system SHALL show the search box filled with that value and the list narrowed by it. | UI check: open `/products?q=phone` in a new tab; the box shows `phone` and the cards equal those shown after typing `phone` |
| PS-AC11 | P2 | WHEN `/products` is opened with a `q` parameter, the system SHALL include the filled search box and the narrowed list in the first HTML page the server returns. | command: with `npm run dev` running, the HTML of `http://localhost:3000/products?q=phone` (e.g. via `curl -s`) contains only matching titles and the box value `phone`; UI check: no flash of the full list on a throttled reload |
| PS-AC12 | P2 | WHEN browser Back or Forward moves between two `/products` history entries with different `q` values, the system SHALL update the search box and the list to match the URL. | UI check: on `/products?q=lap` click the header link "Products" (unfiltered list), press Back; the box shows `lap` and the list is narrowed |
| PS-AC13 | P2 | WHEN the page is reloaded after the visitor typed text that looks like a number, a boolean, JSON or a quoted string (for example `10`, `true`, `[1]`, `"x"`), the system SHALL show exactly the typed text in the search box. | UI check: type each example, reload, and compare the box text character by character |
| PS-AC14 | P2 | IF a URL's `q` value looks like a number or a boolean (for example `?q=10`, `?q=true`), THEN the system SHALL show and narrow by that same text (`10`, `true`). | UI check: `/products?q=10` shows `10` in the box and narrows by `10` |
| PS-AC15 | P2 | IF the URL's `q` holds JSON-like text or appears more than once (for example `?q=[1]`, `?q={"a":1}`, `?q=a&q=b`), THEN the system SHALL show the products page, not an error page, with the list narrowed by exactly the text the search box shows. | UI check: open each example; no error page; the visible cards match the box text under PS-AC4 |
| PS-AC16 | P1 | IF the query is not empty and no loaded product title contains it, THEN the system SHALL show the text `No products match "<query>"` in place of the product cards, with `<query>` being the search box text without surrounding spaces. | UI check: typing `  zzzz  ` shows `No products match "zzzz"` and no cards |
| PS-AC17 | P1 | WHILE the no-match message is shown, the system SHALL show a button labelled "Clear search" together with it. | UI check: button visible beside or below the message; not shown while any card is visible |
| PS-AC18 | P1 | WHEN the visitor activates "Clear search", the system SHALL return the page to its unfiltered state: an empty search box, no `q` in the URL and every loaded product shown. | UI check: works with a mouse click and with keyboard Enter and Space; address bar shows `/products` |
| PS-AC19 | P2 | WHEN the visitor activates "Clear search", the system SHALL move keyboard focus to the search box. | UI check: keyboard-only, Tab to "Clear search", press Enter; the focus indicator is on the box and typed characters go into it |
| PS-AC20 | P2 | WHEN the no-match message appears, the system SHALL announce it to screen-reader users as a status message (WCAG 2.2 SC 4.1.3) without moving focus. | UI check: with VoiceOver or NVDA, typing a non-matching query reads the message aloud while focus stays in the box |
| PS-AC21 | P1 | WHEN the visitor presses Enter in the search box, the system SHALL keep the current query, list and URL without reloading the page. | UI check: press Enter after typing `lap`; no new document request, address bar and cards unchanged |
| PS-AC22 | P1 | The system SHALL display the query, wherever it appears on the page, as plain text, so markup in `q` is shown literally and never interpreted. | UI check: open `/products?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E`; the message shows the literal text `<img src=x onerror=alert(1)>`, no dialog opens and no image element is added to the page |
| PS-AC23 | P2 | The system SHALL wrap a long query inside the no-match message within the viewport, without horizontal scrolling, at viewport widths down to 320 px. | UI check: `?q=` followed by 300 characters without spaces at 320 px width; no horizontal scrollbar |

## Non-functional

| Concern | Budget (explicit unit) | Verification |
|---|---|---|
| Latency | Interaction to Next Paint ≤ 100 ms for a keystroke in the search box, with the current 30 loaded products; the same budget must hold for up to 200 loaded products (source catalog: 194) | Browser performance panel, recording a typed query on a production build (`npm run build`, `npm run start`) |
| Network / volume | 0 additional requests to the product source per keystroke or "Clear search" (PS-AC6); page loads still make exactly 1 request to the source per navigation to `/products`, as today | Browser network panel |
| Query length | No length cap; PS-AC4, PS-AC16 and PS-AC23 verified with queries up to 300 characters. A URL rejected for length by the proxy in front of the app is outside this feature | UI check |
| Cost | No paid call; no new external service | Review of the plan |
| Security | `q` and the box text are untrusted. They are shown as plain text only (PS-AC22), matched literally and never as a pattern (PS-AC5), and never sent to the product source or any third party (PS-AC6). No new logging of the query | UI check for PS-AC5, PS-AC6, PS-AC22 |
| Accessibility | Accessible name (PS-AC1), keyboard order (PS-AC2), focus after "Clear search" (PS-AC19), status announcement (PS-AC20); visible focus indicator on the box and the button; usable at 320 px width (PS-AC1, PS-AC23) | UI check, keyboard-only plus a screen reader |
| i18n | No translation layer exists in the repository (none found under `src/`). User-facing strings are English, exactly: "Search products", `No products match "<query>"`, "Clear search" | UI check |
| Build hygiene | `npm run lint` and `npm run build` (includes the typecheck) pass; the repository has no test runner (`CLAUDE.md`), so anything else is reported as not verified unless the plan adds one | command |

## Edge cases & failure modes

| Case | Expected behaviour | Covered by |
|---|---|---|
| No `q`, `q=` or `q` of only spaces | Every loaded product; box shows the URL value (spaces kept) | PS-AC3, PS-AC10 |
| Mixed case or surrounding spaces in the query | Matches as if lower-case and trimmed | PS-AC4 |
| Double spaces inside the query (`iphone  9`) | Matched literally; does not match `iPhone 9` | PS-AC5 |
| Pattern-like characters (`.*`, `(`, `[`, `\`, `+`, `?`) | Matched literally; no error page; `.*` does not show everything | PS-AC5 |
| Markup in `q` from a shared link | Shown as literal text, never interpreted | PS-AC22 |
| Number- or boolean-looking `q` in a hand-written URL | Treated as that text | PS-AC14 |
| Typed text that looks like a number, boolean, JSON or quoted string, then reload | Same text in the box | PS-AC13 |
| JSON-like or repeated `q` in a hand-written URL | Page renders; list agrees with the box text | PS-AC15 |
| Very long query (300+ characters) | Message wraps; no horizontal scroll; no lag beyond budget | PS-AC23, Non-functional |
| Enter pressed in the box | No reload, no navigation | PS-AC21 |
| Fast typing or paste | List and URL reflect the final text | PS-AC4, PS-AC7, Non-functional latency |
| Back/Forward between `/products` entries with different `q` | Box and list follow the URL | PS-AC12 |
| Header "Products" or home "View products" clicked while a query is active | Opens the unfiltered list (those links carry no `q`) | accepted: in-app links deliberately start unfiltered (Non-goals); Back restores the query (PS-AC12) |
| A product matches only in its description | Not shown | PS-AC4 (title only) |
| Searched product exists in the catalog but not among the 30 loaded | Not found; no-match message if nothing else matches | accepted: search covers loaded products only (Non-goals) |
| Accented or non-Latin titles and queries | Case-insensitive per standard Unicode case mapping; accents not folded | PS-AC4; folding is a Non-goal |
| Product source fails or returns non-OK | Existing error page with "Try Again"; URL and `q` unchanged, so a successful retry shows the narrowed list | accepted: unchanged existing behaviour (`src/components/DefaultCatchBoundary.tsx:17-25`); PS-AC10 applies after a retry |
| Product source returns zero products | Empty query: no cards and no message (as today). Non-empty query: no-match message | accepted for the empty query (Non-goals); PS-AC16 for a non-empty query |
| A product's title missing or not text | No dedicated handling | accepted: the page's existing shape declares `title` as text (`src/routes/products.tsx:8`) and DummyJSON is the only source; a violation is a source-contract failure outside this feature |
| Other parameters in the URL (e.g. `?utm_source=x`) | Do not affect the list; whether they are kept when `q` changes is not specified | accepted: the app uses no other search parameters today |
| Visitor types before the server-rendered page becomes interactive | Text typed in that window may be discarded once the page becomes interactive | accepted: short window on a small page; no handling |

## Open questions

None open. Every clarification raised while drafting was settled with the proposed default below, and the
repository owner approved these defaults with this spec (2026-12-27).

**Decisions (resolved clarifications)**
- **D1 Match type:** substring anywhere in the title, not prefix or whole word (PS-AC4).
- **D2 Normalisation:** only surrounding whitespace is trimmed and letter case ignored (standard Unicode case
  mapping). Inner spaces are significant, every character is literal, and accents are not folded (PS-AC4,
  PS-AC5, Non-goals).
- **D3 Timing:** the list narrows on every change of the box text. There is no submit button and Enter does
  nothing destructive (PS-AC4, PS-AC21).
- **D4 URL:** `q` mirrors the box text exactly as typed (untrimmed) and updates on every change without a
  reload. Each change replaces the current history entry; an empty box removes `q` (PS-AC7–PS-AC9).
- **D5 Source of truth:** the URL's `q`. Box and list always agree with it, including on reload, shared
  links and Back/Forward (PS-AC10–PS-AC12).
- **D6 First render:** a page opened with `q` arrives already narrowed from the server (PS-AC11).
- **D7 Odd `q` values:** typed text round-trips exactly, a hand-written number or boolean is text, and
  JSON-like or repeated values never show an error page (PS-AC13–PS-AC15).
- **D8 No-match state:** the message quotes the trimmed query. "Clear search" appears only in this state,
  and activating it resets everything and focuses the box (PS-AC16–PS-AC19).
- **D9 Placement and strings:** the box sits above the card grid, with the accessible name "Search
  products". Strings are English, as there is no translation layer (PS-AC1, Non-functional).
- **D10 Scope:** search covers only the products the page already loads (30 of 194 today). There is no
  server-side search, and in-app links into `/products` start unfiltered (Non-goals).
- **D11 Accessibility additions:** keyboard order, focus after "Clear search", and the no-match message as a
  status message (PS-AC2, PS-AC19, PS-AC20).
- **D12 Verification:** the repository has no test runner, so criteria are verified by UI checks plus
  `npm run lint` and `npm run build`. Adding a runner is left to the implementation planner.

## Traceability

Filled after implementation from the plan-verifier's final matrix; the live copy until then is the AC
coverage table in the plan.

| AC-ID | Plan task | Test / check | Commit |
|---|---|---|---|
| PS-AC1 | | | |
| PS-AC2 | | | |
| PS-AC3 | | | |
| PS-AC4 | | | |
| PS-AC5 | | | |
| PS-AC6 | | | |
| PS-AC7 | | | |
| PS-AC8 | | | |
| PS-AC9 | | | |
| PS-AC10 | | | |
| PS-AC11 | | | |
| PS-AC12 | | | |
| PS-AC13 | | | |
| PS-AC14 | | | |
| PS-AC15 | | | |
| PS-AC16 | | | |
| PS-AC17 | | | |
| PS-AC18 | | | |
| PS-AC19 | | | |
| PS-AC20 | | | |
| PS-AC21 | | | |
| PS-AC22 | | | |
| PS-AC23 | | | |

## Self-check
- [x] Every AC has an ID, a priority and a verification hint
- [x] Every AC is one EARS sentence with one trigger and one observable response
- [x] Every input in a criterion has a row in Inputs & provenance
- [x] Every budget has an explicit unit
- [x] Every edge case maps to an AC or is marked "accepted" with a reason
- [x] Every design gap is resolved, proposed, or a Non-goal
- [x] No implementation detail (no new paths, function names, layers, task steps, code)
- [x] Status is Approved only if no clarification marker is left and the user approved
- [x] Traceability table lists every AC-ID
