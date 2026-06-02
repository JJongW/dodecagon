# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI-Powered Exhibition Crowd Simulation Platform ("Dodecagon — Crowd Flow Studio"). Simulates up to 200K virtual visitors moving through an exhibition hall (Seoul International Book Fair) using a grid-based world, A* pathfinding, behaviour-based visitor personas, a congestion density field, and AI-driven crowd rerouting. Rendered as an **isometric voxel ("LEGO-like") scene on a 2D canvas**. Built as a single-page interactive web app (Next.js 16, App Router).

## Commands

- `npm run dev` — Start dev server (http://localhost:3000)
- `npm run build` — Production build (Next.js 16 + Turbopack); also runs TypeScript checking
- `npm start` — Serve production build

No test framework is configured. Verify changes via `npm run build` (type-checks) and the running dev server.

## Architecture

Everything lives under `src/lib/lego/` (engine + data + wiring) and `src/components/lego/` (the React shell). There is **no Zustand store and no React Konva** — the simulation is an imperative canvas engine driven by DOM-id wiring. `src/app/page.tsx` renders `<CrowdFlowStudio/>`.

### Simulation Engine (`src/lib/lego/engine.js`)

`SimEngine(canvas, layout)` returns an imperative `api` object. It is **venue-agnostic** — it consumes a `VenueLayout` data object, so a different floor plan is just new data, no engine changes.

- **World grid** — cell types `VOID/FLOOR/ZONE/WALL/ENTRY/EXIT` on a `W×H` grid (`genWorld()`). Zones become bordered rooms with a 2-cell doorway; gates mark entry/exit cells.
- **A\*** — 4-directional, congestion-weighted when AI is on (density adds path cost). `nearestWalk()` snaps off-grid start/goal onto walkable cells.
- **Agents** — `transit → dwell → leaving`/respawn. `pickType()` chooses a persona by share; `pickZone(persona)` picks a target zone; `followPath()` does crowd steering (descend the density gradient + lane offset). Only the simulated agents (`targetCount()`, ~36–340 by visitor count) move; `stats.total` is the *estimated* on-floor headcount derived from `P.visitors` × the day's flow curve.
- **Density field** — per-cell `count` → box-blur → temporally-smoothed normalized `dens` (0–1), scored low/med/high/crit via `CONG`.
- **AI rerouting** — when AI is on and an agent's path crosses cells above the congestion threshold, it re-plans around them — but only if the persona's `interventionAccept` roll passes (so 목적형 PD largely ignores nudges).
- **Renderer** — isometric projection (`project()`) with camera tilt (side ↔ top-down), zoom, pan. Static plates/walls/studs are baked once into an offscreen canvas (`bakeBase()`); agents + congestion voxels/heatmap are drawn back-to-front each frame. Loop in `loop()` via `requestAnimationFrame`.
- **Time + day cycle** — day runs `hours.open`–`hours.close` (decimal 24h, default 10–19); `clockSec` advances `7.5 × speed` sec per sim step. `preroll()` fast-simulates a full day so analytics is populated immediately, then rewinds. At close the day auto-pauses and the analytics view opens; `nextDay()` continues. Per-zone time-of-day occupancy/congestion is accumulated into `NB`-bucket arrays (`getAnalytics()`).

### Personas (`src/lib/lego/personas.ts`)

Single source of truth for the five **behaviour-based** visitor personas (PA–PE). Each persona carries:

- `interest` — weight per publishing field (the "should I stop here" filter).
- `zonePref` — entry preference per zone *type* (the movement skeleton).
- `behavior` — `walkSpeed`, `dwell`, `matchDwellMult`, `fatigue`, `wander`, `zoneWander`, `congestionAvoid`, `interventionAccept`, `discovery`, `curationAccept`, `fixedNodes`, `openRunTargets`, `baggage`. Ranges in the design doc are collapsed to representative scalars here; the engine samples ±jitter per agent.
- `share` (%) and `demographics`.

`ADMIN_PARAMS` lists the runtime-editable core params; `interestMatch()` sums interest over a zone's fields. The full design rationale lives in `.claude/docs/personas/` (one folder per persona) and `.claude/docs/Dodecagon_페르소나_시뮬설계_보고용.md`.

**Zone-selection weight** (in `pickZone`): `attraction^1.4 × zonePref[zoneType] × interestMatch(zone.fields) × novelty(discovery) × capacity × (1 − congestionAvoid·density)`. Walk speed, dwell, wander, baggage slowdown and congestion-avoidance steering are applied per agent — these are *why* each persona traces a different path on the same floor.

### Venue Layout (`src/lib/lego/layout.ts`)

`VenueLayout` data + TypeScript types. `seoulBookFair` is the default (`defaultLayout`); add more to the `layouts` registry.

- `grid`, `hours`, `categories` (zone-type → plate colour).
- `zones[]` — `rect`, `attraction` (0–10), `capacity`, `door` side, optional `booths`, plus **`zoneType`** (one of 7 provisional zone types) and **`fields`** (publishing-field tags). The latter two are what persona `zonePref`/`interest` vectors match against.
- `gates[]` — entry/exit border cells.
- `visitors` — the personas, cloned from `personas.ts` (`structuredClone`) so runtime admin edits mutate the layout copy, not the shared module.

### React Shell + Wiring

- **`src/components/lego/CrowdFlowStudio.tsx`** — `"use client"` component. Renders a **static JSX shell whose element ids are the contract** (mirrors the design handoff's `index.html`), then `useEffect` calls `mountStudio()` and returns its `cleanup()`.
- **`src/lib/lego/studio-wiring.js`** — `mountStudio(layout) → cleanup()`. Queries the shell by id, constructs `SimEngine`, and wires every control: visitor-count log slider, composition donut, attraction rows, the **페르소나 관리 (persona admin)** rows, AI toggle + congestion threshold, camera tilt, visualization layers, transport/speed, timeline scrub + sparkline, label overlay, the time-of-day analytics dashboard, and the congestion-alerts panel. Per-frame UI sync runs via `SIM.onTick(...)`.
- **`src/lib/lego/icons.ts`** — `ICON(name)` returns inline SVG markup; wiring injects it into `[data-i]` elements.

## Key Patterns

- **Imperative engine + DOM-id wiring (no store)**: the React shell is static markup with fixed ids; `studio-wiring.js` queries those ids and drives the engine. **To add a control**: add markup with an `id` in `CrowdFlowStudio.tsx`, then query + wire it in `studio-wiring.js`. Re-mounts (React StrictMode) are kept clean by `mountStudio`'s returned `cleanup()`.
- **Canvas 2D isometric renderer**: no React Konva, no SSR dynamic-import constraint — the only client boundary is `CrowdFlowStudio.tsx` (`"use client"`).
- **Venue-agnostic engine**: a new floor plan = a new `VenueLayout` object passed to `SimEngine`. No engine edits needed.
- **Personas are the source of truth**: edit behaviour/shares in `personas.ts`; `layout.ts` clones them. Per-persona docs in `.claude/docs/personas/` should stay in sync with the data module.
- **Live overrides**: `api.setAttraction(id, v)`, `api.setPersonaShare(id, pct)`, `api.setPersonaParam(id, key, v)` mutate the live persona/zone objects so the next decision reflects them immediately.
- **Path alias**: `@/*` maps to `src/*`.
- **Tailwind CSS v4**: `@import "tailwindcss"` in `globals.css`, via the `@tailwindcss/postcss` plugin. Most studio styling is hand-written CSS in `globals.css` keyed off the shell's class names.
- **No database**: all data is local TypeScript/JSON-like modules. Architecture allows future migration to Supabase.

## Data Caveat

All persona numbers are qualitative estimates from press/government surveys/field reports, not official statistics. The simulation demonstrates a *mechanism* (personalization changes flow), not predictive accuracy. config values are starting points and expect 1–2 tuning passes for distinctness/realism. See `.claude/docs/personas/README.md` for the data-grade legend.
