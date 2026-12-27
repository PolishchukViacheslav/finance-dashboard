# Finance dashboard

[TanStack Start](https://tanstack.com/start) app: React 19, TanStack Router (file routes), Vite 8, Nitro
`node-server` preset, Tailwind CSS v4, shadcn/ui components, Biome for lint and format.

## Commands (npm)
- `npm run dev` — dev server on :3000
- `npm run build` — `vite build` + `tsc --noEmit` (this is the typecheck)
- `npm run lint` — `biome check .` · `npm run lint:fix` to apply fixes
- There is **no test runner** in this repository yet. Verify changes with `npm run lint` and `npm run build`;
  report anything else as not verified instead of inventing a test command.

## Layout
- `src/routes/` — file routes (`__root.tsx`, `index.tsx`, `products.tsx`, `about.tsx`); data loading in route `loader`s
- `src/routeTree.gen.ts` — **generated** by the router plugin; never edit by hand
- `src/components/ui/` — shadcn/ui primitives (`button`, `card`); app components in `src/components/`
- `src/lib/utils.ts` — `cn()` class helper · `src/utils/seo.ts` — head tags
- Path alias `@/` → `src/`

## Conventions
- Route search params are typed with `validateSearch` on the route; state that must survive a reload or a shared
  link lives in the URL, not in component state.
- Styling with Tailwind utility classes; reuse the `ui/` primitives before adding new ones.
- Keep Biome clean (`npm run lint`); 2-space indent, 110-column lines.
- Specs go in `specs/`, implementation plans in `docs/plans/`.

## Do not
- Push to `main`: every push to `main` builds and deploys the Docker image (`.github/workflows/deploy.yml`).
  Work on a branch and open a pull request.
- Edit `src/routeTree.gen.ts`, `package-lock.json` by hand, or commit `.env*` files.
