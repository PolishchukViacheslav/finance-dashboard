# Workflow retro ledger

One row per workflow retro. Append-only: never edit or reorder rows.

| date | workflow | source | agents | tokens in / out / cache read / cache write | tool calls | wall | est. cost | top actions | module insights |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12-27 | products-search (spec → plan → run-plan, 3 sessions) | deep | 11 (2 nested), main sessions excluded | 278 / 220k / 5.6M / 673k | 144 | ~36 min | ≥$7.40 cost-state 14:25 (2 of 3 snapshots incomplete) | run-plan must follow the plan's single-agent mode (4 implementers were dispatched); find out why the plan was written twice and resume the planner rather than respawn; preload TanStack Router search/loader facts so planners stop reading node_modules | products route: TanStack Router search/loader behaviour was checked from node_modules source in both planning runs (router.ts read 7×, router.js 4×) |
