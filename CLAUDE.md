# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI-Powered Exhibition Crowd Simulation Platform. Simulates up to 200K virtual visitors moving through an exhibition hall (Seoul International Book Fair) using graph-based pathfinding, weighted utility decision models, congestion scoring, and AI-driven crowd interventions. Built as a single-page interactive web app.

## Commands

- `npm run dev` — Start dev server (http://localhost:3000)
- `npm run build` — Production build (Next.js 16 + Turbopack)
- `npm start` — Serve production build

No test framework is configured.

## Architecture

### Simulation Engine (`src/lib/simulation/`)

The core runs a **tick-based simulation loop** (96 ticks = 8-hour day, 1 tick = 5 sim-minutes). The engine processes all agents every tick in pure JS, then pushes a snapshot to the Zustand store for rendering.

- **`engine.ts`** — `SimulationEngine` class: tick loop, agent spawning (arrival bell curve peaking at 2PM), zone count tracking, snapshot building. Manages zone overrides for live config changes.
- **`agents.ts`** — Weighted utility model for zone selection: `interest × attraction × congestionPenalty × proximity × novelty × fatigue`. Uses softmax over top-5 candidates to avoid deterministic herding.
- **`pathfinding.ts`** — Dijkstra on zone graph (~25 nodes, ~42 edges). `buildAdjacencyMap()` precomputes at init.
- **`congestion.ts`** — `currentOccupancy / capacity` scored as low/moderate/high/critical.
- **`ai-intervention.ts`** — When AI toggle is ON and a zone exceeds 0.8 congestion, redirects up to 30% of agents targeting it to similar-tagged, less-congested alternatives. Applies `aiDiscount` factor to discourage future decisions toward congested zones.
- **`types.ts`** — All shared interfaces: `Zone`, `Agent`, `Edge`, `PersonaConfig`, `TickSnapshot`, etc.

### State Layer (`src/lib/store/`)

- **`simulationStore.ts`** — Zustand store holding engine reference and serializable snapshots. The engine instance lives outside the store as a class instance; only `TickSnapshot` data is stored. The `startSimulation()` action runs a `setTimeout` loop that calls `engine.tick()` and updates the store each iteration.
- **`uiStore.ts`** — UI state: selected agent, hovered zone, visibility toggles, modal state.

### Rendering (`src/components/`)

- **`SimulationCanvas.tsx`** — Dynamic import wrapper (`ssr: false`) for React Konva.
- **`StageComponent.tsx`** — Konva Stage with 4 layers: background, edges, zones (colored by type), heatmap overlay, agents (colored by persona). Supports zoom/pan.
- Only **2,000 visible agents** are rendered via proportional zone sampling; the rest are processed statistically.

### Data (`src/lib/data/`)

- **`zones.json`** — 25 zones with `x, y, width, height, attractionScore, capacity, tags[]`
- **`edges.json`** — 42 bidirectional edges with `distance` and `width`
- **`personas.json`** — 5 visitor types (casual 35%, bookLover 25%, fandom 20%, coffee 10%, industry 10%) with interest weights per tag

### Agent State Machine

`entering → moving → dwelling → exiting → exited`

Exit triggers: visited enough zones (per persona `visitCount`), sim time past 5PM, or high fatigue with 50% probability.

## Key Patterns

- **React Konva + Next.js SSR**: Every file importing from `react-konva` or `konva` must be dynamically imported with `{ ssr: false }`. All Konva imports flow through `SimulationCanvas.tsx` → `StageComponent.tsx`.
- **Path alias**: `@/*` maps to `src/*`.
- **Tailwind CSS v4**: Uses `@import "tailwindcss"` syntax in globals.css, configured via `@tailwindcss/postcss` plugin.
- **Zone overrides**: Users can modify `attractionScore` and `capacity` at runtime via `engine.updateZone()`, which uses an override map merged with base zone data.
- **No database**: All data is local JSON. Architecture allows future migration to Supabase.
