/* ============================================================
   engine.js — isometric voxel crowd-flow simulation
   World gen · A* pathfinding · agents w/ crowd steering ·
   density field · iso renderer (plates, studs, voxels, agents)
   Exposes: SimEngine(canvas) -> api
   Ported verbatim from the Dodecagon design handoff prototype.
   ============================================================ */
"use strict";

// ---- grid + cell types ----
const VOID = 0,
  FLOOR = 1,
  ZONE = 2,
  WALL = 3,
  ENTRY = 4,
  EXIT = 5;

// ---- direction render configs ----
const RENDER = {
  // light fleet-ops aesthetic: white blocks, light floor, thin grid, soft shadows
  light: {
    bg: "#EEF0F3",
    floorTop: "#E4E8EE",
    floorL: "#D6DCE4",
    floorR: "#CBD2DB",
    wallTop: "#FFFFFF",
    wallL: "#EEF1F5",
    wallR: "#DEE3EA",
    stud: true,
    studBevel: 0.1,
    plateOutline: "rgba(16,24,40,.06)",
    voxelSoft: true,
    grid: true,
    gridColor: "rgba(16,24,40,.05)",
    agentGloss: 0.25,
    doorTop: "#D6DCE4",
  },
};
const CONG = [
  { t: 0.0, c: "#2f3742" }, // empty (under low) -> neutral, handled separately
  { t: 0.001, c: "#3FB950", n: "low" },
  { t: 0.45, c: "#E3B341", n: "med" },
  { t: 0.7, c: "#F0883E", n: "high" },
  { t: 0.9, c: "#F85149", n: "crit" },
];
function congColor(v) {
  if (v < 0.001) return null;
  let c = CONG[1].c;
  for (const s of CONG) if (s.n && v >= s.t) c = s.c;
  return c;
}

// ---- iso geometry ----
const PLATE = 0.5,
  WALLH = 1.5;
const TILE_W = 30; // fixed diamond width
// camera tilt: t=0 → low/side angle (flat diamonds, tall heights),
//              t=1 → near-overhead (square-ish diamonds, short heights).
const TILT = {
  side: { TH: 8, ZH: 15 },
  top: { TH: 27, ZH: 5 },
};
const lerp = (a, b, t) => a + (b - a) * t;

export function SimEngine(canvas, layout) {
  const ctx = canvas.getContext("2d");
  let cssW = 0,
    cssH = 0,
    dpr = 1;

  // ---- venue, derived from the data-driven layout ----
  const W = layout.grid.w,
    H = layout.grid.h;
  const OPEN_S = layout.hours.open * 3600,
    CLOSE_S = layout.hours.close * 3600,
    SPAN_S = CLOSE_S - OPEN_S;
  const ZONES = layout.zones.map((z) => ({
    id: z.id,
    name: z.name,
    plate: (layout.categories[z.category] || {}).color || "#DCE2EA",
    attraction: z.attraction,
    capacity: z.capacity,
    door: z.door,
    booths: z.booths || null,
    zoneType: z.zoneType,
    fields: z.fields || [],
  }));
  const ZRECT = Object.fromEntries(layout.zones.map((z) => [z.id, z.rect]));
  const GATES = layout.gates.map((g) => ({
    id: g.id,
    name: g.name,
    kind: g.kind === "entry" ? ENTRY : EXIT,
    cells: g.cells,
  }));
  const VTYPES = layout.visitors;

  // world grid
  const cell = new Uint8Array(W * H);
  const zoneOf = new Int8Array(W * H).fill(-1);
  const idx = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
  const walkable = (x, y) => {
    if (!inb(x, y)) return false;
    const t = cell[idx(x, y)];
    return t === FLOOR || t === ZONE || t === ENTRY || t === EXIT;
  };

  function genWorld() {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        cell[idx(x, y)] =
          x === 0 || y === 0 || x === W - 1 || y === H - 1
            ? WALL
            : x >= 1 && y >= 1 && x <= W - 2 && y <= H - 2
              ? FLOOR
              : VOID;
      }
    // zones
    ZONES.forEach((z) => {
      const r = ZRECT[z.id],
        zi = ZONES.indexOf(z);
      for (let y = r.y; y < r.y + r.h; y++)
        for (let x = r.x; x < r.x + r.w; x++) {
          if (!inb(x, y)) continue;
          const edge =
            x === r.x ||
            x === r.x + r.w - 1 ||
            y === r.y ||
            y === r.y + r.h - 1;
          cell[idx(x, y)] = edge ? WALL : ZONE;
          if (!edge) zoneOf[idx(x, y)] = zi;
        }
      // doorway: 2 cells, centered vertically, on left or right edge
      const dy = r.y + ((r.h / 2) | 0);
      const dx = z.door === "r" ? r.x + r.w - 1 : r.x;
      [
        [dx, dy - 1],
        [dx, dy],
      ].forEach(([cx, cy]) => {
        if (inb(cx, cy)) {
          cell[idx(cx, cy)] = FLOOR;
        }
      });
    });
    // gates
    GATES.forEach((g) =>
      g.cells.forEach(([x, y]) => {
        if (inb(x, y)) cell[idx(x, y)] = g.kind;
      }),
    );
  }
  genWorld();

  // zone interior cells (for targeting), door anchor cell
  const zoneCells = ZONES.map(() => []);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const z = zoneOf[idx(x, y)];
      if (z >= 0) zoneCells[z].push([x, y]);
    }
  const entryCells = [],
    exitCells = [];
  GATES.forEach((g) =>
    g.cells.forEach((c) => (g.kind === ENTRY ? entryCells : exitCells).push(c)),
  );

  // ---- density fields ----
  const count = new Float32Array(W * H);
  const dens = new Float32Array(W * H); // smoothed, normalized

  // ---- params ----
  const P = {
    visitors: 100000,
    speed: 1,
    threshold: 0.8,
    ai: true,
    attraction: Object.fromEntries(ZONES.map((z) => [z.id, z.attraction])),
    layers: { visitors: true, heatmap: true, paths: false, labels: true },
    densityMode: "voxel",
    direction: "light",
  };
  let stats = { total: 0, avg: 0, max: 0, interventions: 0 };
  let selectedZone = null;
  let playing = true;
  let clockSec = OPEN_S; // pre-roll fills the day, then live plays from open
  let scrub = (clockSec - OPEN_S) / SPAN_S;
  const densityHistory = new Array(96).fill(0);

  // ---- analytics: per-zone time-of-day occupancy (accumulated across days) ----
  const NB = 20; // time buckets over the 09:00–19:00 window (30-min each)
  const bucketHour = (b) => layout.hours.open + b * (SPAN_S / 3600 / NB);
  let day = 1,
    daysCompleted = 0,
    dayComplete = false;
  const zoneOccSum = ZONES.map(() => new Float64Array(NB)); // Σ estimated head-count
  const zoneCongSum = ZONES.map(() => new Float64Array(NB)); // Σ congestion 0..1
  const bucketSamples = new Float64Array(NB); // samples per bucket
  const zonePeak = ZONES.map(() => ({ value: 0, bucket: 0 })); // peak head-count
  function clearAnalytics() {
    zoneOccSum.forEach((a) => a.fill(0));
    zoneCongSum.forEach((a) => a.fill(0));
    bucketSamples.fill(0);
    zonePeak.forEach((p) => {
      p.value = 0;
      p.bucket = 0;
    });
    day = 1;
    daysCompleted = 0;
    dayComplete = false;
  }
  function sampleOccupancy() {
    const b = Math.min(NB - 1, Math.max(0, Math.floor(scrub * NB)));
    const denom = Math.max(1, agents.length);
    for (let i = 0; i < ZONES.length; i++) {
      let occ = 0,
        dsum = 0;
      const cells = zoneCells[i];
      for (const c of cells) {
        const ci = idx(c[0], c[1]);
        occ += count[ci];
        dsum += dens[ci];
      }
      const est = (occ / denom) * stats.total; // estimated people in zone right now
      zoneOccSum[i][b] += est;
      zoneCongSum[i][b] += cells.length ? dsum / cells.length : 0;
      if (est > zonePeak[i].value) {
        zonePeak[i].value = est;
        zonePeak[i].bucket = b;
      }
    }
    bucketSamples[b] += 1;
  }

  // ---- agents ----
  const agents = [];
  function targetCount() {
    return Math.max(36, Math.min(340, Math.round(P.visitors / 620)));
  }
  function pickType() {
    // share-weighted (editable shares need not sum to 100 — normalize live)
    let total = 0;
    for (const t of VTYPES) total += Math.max(0, t.share || 0);
    if (total <= 0) return VTYPES[0];
    let r = Math.random() * total,
      a = 0;
    for (const t of VTYPES) {
      a += Math.max(0, t.share || 0);
      if (r <= a) return t;
    }
    return VTYPES[0];
  }
  // Σ persona interest over a zone's publishing fields (the "stop" filter).
  function interestMatch(interest, fields) {
    if (!interest || !fields || !fields.length) return 0;
    let s = 0;
    for (const f of fields) s += interest[f] || 0;
    return s;
  }
  function pickZone(type) {
    // Persona movement = zone-entry vector (where they walk in) × interest
    // vector (whether a field makes them stop) × attraction × capacity, with
    // congestion discounted in proportion to the persona's avoidance.
    const b = type.behavior || {};
    const avoid = b.congestionAvoid ?? 0.5;
    const disc = b.discovery ?? 0.5;
    let best = [],
      wsum = 0;
    ZONES.forEach((z, i) => {
      const occ = zoneCells[i].reduce((s, c) => s + count[idx(c[0], c[1])], 0);
      const cap = Math.max(0.15, 1 - occ / (zoneCells[i].length * 0.9));
      // zone-entry preference for this zone's type (0..~0.55) → 0.12..~1
      const zonePref = (type.zonePref && type.zonePref[z.zoneType]) || 0;
      const entry = 0.12 + zonePref * 1.6;
      // interest match over the zone's fields → 0.15..~1.2
      const match = 0.15 + interestMatch(type.interest, z.fields) * 1.2;
      // discovery opens low-attraction / indie zones; low-discovery sticks to pull
      const novelty =
        z.zoneType === "indie"
          ? 1 + (disc - 0.5) * 0.8
          : 1 + (disc - 0.5) * 0.15;
      // live density discourages congestion-averse personas
      const d = densAtZoneIdx(i);
      const congestion = Math.max(0.1, 1 - avoid * d * 1.1);
      const w =
        Math.pow(P.attraction[z.id], 1.4) *
        entry *
        match *
        Math.max(0.3, novelty) *
        cap *
        congestion;
      wsum += w;
      best.push(w);
    });
    let r = Math.random() * wsum,
      a = 0;
    for (let i = 0; i < ZONES.length; i++) {
      a += best[i];
      if (r <= a) return i;
    }
    return 0;
  }
  // mean smoothed density across a zone's interior cells (0..1)
  function densAtZoneIdx(i) {
    const cells = zoneCells[i];
    if (!cells.length) return 0;
    let s = 0;
    for (const c of cells) s += dens[idx(c[0], c[1])];
    return s / cells.length;
  }
  function spawnAgent(atEntry) {
    const e = atEntry || entryCells[(Math.random() * entryCells.length) | 0];
    const type = pickType();
    const ag = {
      x: e[0] + 0.5 + (Math.random() - 0.5) * 0.4,
      y: e[1] + 0.5 + (Math.random() - 0.5) * 0.4,
      type,
      color: type.color,
      path: null,
      pi: 0,
      state: "transit",
      dwell: 0,
      targetZone: -1,
      lane: (Math.random() - 0.5) * 0.5,
      sp: speedFromType(type),
      bob: Math.random() * 6.28,
      replan: 0,
      visits: 0, // booths cleared so far (drives baggage slowdown for PD/PE)
    };
    retarget(ag, true);
    agents.push(ag);
  }
  // map a persona's walk speed (km/h) to the engine's per-agent step scalar.
  // 3.5 km/h ≈ baseline 0.5; everything else scales proportionally + jitter.
  function speedFromType(type) {
    const kmh = (type.behavior && type.behavior.walkSpeed) || 3.5;
    return Math.max(0.18, (kmh / 3.5) * 0.5) * (0.88 + Math.random() * 0.24);
  }
  function retarget(ag, toZone) {
    let goal;
    if (toZone === undefined) toZone = Math.random() < 0.62;
    if (toZone) {
      const zi = pickZone(ag.type);
      ag.targetZone = zi;
      const cells = zoneCells[zi];
      goal = cells[(Math.random() * cells.length) | 0];
      ag.state = "transit";
    } else {
      ag.targetZone = -1;
      goal = exitCells[(Math.random() * exitCells.length) | 0];
      ag.state = "leaving";
    }
    const path = aStar(Math.floor(ag.x), Math.floor(ag.y), goal[0], goal[1]);
    ag.path = path;
    ag.pi = 0;
    ag.replan = 40 + ((Math.random() * 40) | 0);
  }

  // ---- A* (4-dir, congestion-weighted when AI on) ----
  const _g = new Float32Array(W * H),
    _f = new Float32Array(W * H),
    _from = new Int32Array(W * H),
    _open = new Uint8Array(W * H),
    _closed = new Uint8Array(W * H);
  function aStar(sx, sy, gx, gy) {
    if (!walkable(sx, sy)) {
      const n = nearestWalk(sx, sy);
      if (!n) return null;
      sx = n[0];
      sy = n[1];
    }
    if (!walkable(gx, gy)) {
      const n = nearestWalk(gx, gy);
      if (!n) return null;
      gx = n[0];
      gy = n[1];
    }
    _g.fill(Infinity);
    _open.fill(0);
    _closed.fill(0);
    const s = idx(sx, sy),
      g = idx(gx, gy);
    _g[s] = 0;
    _f[s] = 0;
    _from[s] = -1;
    _open[s] = 1;
    const heap = [s];
    const Hf = (a) => _f[a];
    const aiPen = P.ai ? 6.5 : 0;
    let guard = 0;
    while (heap.length && guard++ < 6000) {
      // pop min f
      let bi = 0;
      for (let i = 1; i < heap.length; i++)
        if (Hf(heap[i]) < Hf(heap[bi])) bi = i;
      const cur = heap.splice(bi, 1)[0];
      if (cur === g) return rebuild(cur);
      _open[cur] = 0;
      _closed[cur] = 1;
      const cx = cur % W,
        cy = (cur / W) | 0;
      const nb = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ];
      for (const [nx, ny] of nb) {
        if (!walkable(nx, ny)) continue;
        const ni = idx(nx, ny);
        if (_closed[ni]) continue;
        const d = dens[ni];
        const pen = aiPen * Math.max(0, d - P.threshold * 0.7) * 4;
        const t = _g[cur] + 1 + pen + d * 0.6;
        if (t < _g[ni]) {
          _from[ni] = cur;
          _g[ni] = t;
          _f[ni] = t + Math.abs(nx - gx) + Math.abs(ny - gy);
          if (!_open[ni]) {
            _open[ni] = 1;
            heap.push(ni);
          }
        }
      }
    }
    return rebuild(g);
    function rebuild(end) {
      if (_from[end] === undefined && end !== s && _g[end] === Infinity)
        return null;
      const p = [];
      let c = end,
        gd = 0;
      while (c !== -1 && gd++ < 400) {
        p.push([c % W, (c / W) | 0]);
        c = _from[c];
        if (c === s) {
          p.push([sx, sy]);
          break;
        }
      }
      p.reverse();
      return p.length ? p : null;
    }
  }
  function nearestWalk(x, y) {
    for (let r = 1; r < 6; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const nx = x + dx,
            ny = y + dy;
          if (walkable(nx, ny)) return [nx, ny];
        }
    return null;
  }

  // ---- simulation step ----
  function simStep() {
    // maintain population
    const tc = targetCount();
    const spawnRate = 0.35 + flowFactor() * 0.9;
    if (agents.length < tc && Math.random() < spawnRate) spawnAgent();
    while (agents.length > tc + 6) agents.pop();

    // density: count then smooth
    count.fill(0);
    for (const a of agents) {
      const ci = idx(Math.floor(a.x), Math.floor(a.y));
      if (ci >= 0 && ci < count.length) count[ci] += 1;
    }
    // box blur into dens + normalize by local capacity
    const DCAP = 1.85; // neighborhood agents/cell treated as critical
    let mx = 0,
      sumv = 0,
      ncells = 0;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = idx(x, y);
        if (!walkable(x, y)) {
          dens[i] = 0;
          continue;
        }
        let s = 0,
          w = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx,
              ny = y + dy;
            if (walkable(nx, ny)) {
              const wt = dx === 0 && dy === 0 ? 2.4 : 0.7;
              s += count[idx(nx, ny)] * wt;
              w += wt;
            }
          }
        const v = Math.min(1, s / Math.max(1, w) / DCAP);
        dens[i] = dens[i] + (v - dens[i]) * 0.22; // temporal smoothing
        if (dens[i] > mx) mx = dens[i];
        sumv += dens[i];
        ncells++;
      }
    stats.max = Math.min(1, mx);
    stats.avg = Math.min(0.99, (sumv / Math.max(1, ncells)) * 2.7);
    // visitors "on floor" right now ≈ a fraction of the daily total simultaneously present
    stats.total = Math.round(
      P.visitors *
        0.14 *
        (0.55 + flowFactor() * 0.4) *
        (0.96 + Math.sin(clockSec / 900) * 0.04),
    );

    // move agents
    let interventionsThisStep = 0;
    for (const a of agents) {
      a.bob += 0.18;
      const beh = a.type.behavior || {};
      if (--a.replan <= 0 && a.state !== "dwell") {
        // AI reroute around congestion — but only personas who accept guidance
        // actually follow it (목적형 PD largely ignores nudges).
        if (
          P.ai &&
          pathCongested(a) &&
          Math.random() < (beh.interventionAccept ?? 0.6)
        ) {
          const goal =
            a.path && a.path.length ? a.path[a.path.length - 1] : null;
          if (goal) {
            const np = aStar(
              Math.floor(a.x),
              Math.floor(a.y),
              goal[0],
              goal[1],
            );
            if (np) {
              a.path = np;
              a.pi = 0;
              interventionsThisStep++;
            }
          }
        }
        a.replan = 40 + ((Math.random() * 50) | 0);
      }
      if (a.state === "dwell") {
        a.dwell--;
        // mill inside zone — high zone-wander personas (PC 발견형) roam more
        const millEvery = Math.max(
          12,
          Math.round(40 - (beh.zoneWander ?? 0.5) * 26),
        );
        if (a.dwell % millEvery === 0 && a.targetZone >= 0) {
          const cells = zoneCells[a.targetZone];
          const t = cells[(Math.random() * cells.length) | 0];
          const np = aStar(Math.floor(a.x), Math.floor(a.y), t[0], t[1]);
          if (np) {
            a.path = np;
            a.pi = 0;
          }
        }
        if (a.dwell <= 0) retarget(a);
      }
      followPath(a);
      // arrival
      if (a.path && a.pi >= a.path.length) {
        if (a.state === "leaving") {
          respawn(a);
        } else if (a.state === "transit") {
          a.state = "dwell";
          a.visits++;
          // dwell = persona base × (interest-match bonus) + a little for pull
          const z = ZONES[a.targetZone];
          const matched = interestMatch(a.type.interest, z.fields) >= 0.25;
          const mult = matched ? beh.matchDwellMult || 1 : 1;
          const baseMin = beh.dwell || 3;
          a.dwell = Math.min(
            620,
            Math.round(baseMin * 6 * mult) +
              Math.round(P.attraction[z.id] * 3) +
              ((Math.random() * 30) | 0),
          );
        }
      }
    }
    if (P.ai) stats.interventions += interventionsThisStep;

    // clock advance
    const adv = 7.5 * P.speed; // sec per sim step
    clockSec += adv;
    if (clockSec >= CLOSE_S) {
      clockSec = CLOSE_S; // hold at close; the day is over (no auto-loop)
      if (!dayComplete) {
        dayComplete = true;
        daysCompleted++;
        playing = false;
      }
    }
    if (clockSec < OPEN_S) clockSec = OPEN_S;
    scrub = (clockSec - OPEN_S) / SPAN_S;
    // history
    const hb = Math.floor(scrub * (densityHistory.length - 1));
    densityHistory[hb] = stats.avg;
    // per-zone time-of-day occupancy sample
    sampleOccupancy();
  }
  function flowFactor() {
    // attendance curve over the day, peaks ~ midday & late afternoon
    const h = clockSec / 3600;
    const a = Math.exp(-Math.pow((h - 11.5) / 2.4, 2));
    const b = Math.exp(-Math.pow((h - 15.5) / 2.0, 2)) * 0.95;
    return Math.min(1, 0.25 + a * 0.7 + b * 0.7);
  }
  function pathCongested(a) {
    if (!a.path) return false;
    for (let i = a.pi; i < Math.min(a.path.length, a.pi + 6); i++) {
      const c = a.path[i];
      if (dens[idx(c[0], c[1])] > P.threshold) return true;
    }
    return false;
  }
  function respawn(a) {
    const e = entryCells[(Math.random() * entryCells.length) | 0];
    a.x = e[0] + 0.5;
    a.y = e[1] + 0.5;
    a.type = pickType();
    a.color = a.type.color;
    a.sp = speedFromType(a.type);
    a.visits = 0;
    retarget(a, true);
  }
  function followPath(a) {
    if (!a.path || a.pi >= a.path.length) return;
    const beh = a.type.behavior || {};
    const node = a.path[Math.min(a.pi, a.path.length - 1)];
    let tx = node[0] + 0.5,
      ty = node[1] + 0.5;
    // crowd steering: descend density gradient + lane offset
    const ci = idx(Math.floor(a.x), Math.floor(a.y));
    const d = ci >= 0 ? dens[ci] : 0;
    const slow = Math.max(0.32, 1 - d * 0.85);
    let dx = tx - a.x,
      dy = ty - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    dx /= dist;
    dy /= dist;
    // density gradient avoidance — scaled by the persona's congestion aversion
    // (PE 가족형 0.9 swerves hard; PD 목적형 0.3 plows through).
    const cx = Math.floor(a.x),
      cy = Math.floor(a.y);
    let gx = 0,
      gy = 0;
    if (inb(cx + 1, cy)) gx += dens[idx(cx + 1, cy)] - d;
    if (inb(cx - 1, cy)) gx -= dens[idx(cx - 1, cy)] - d;
    if (inb(cx, cy + 1)) gy += dens[idx(cx, cy + 1)] - d;
    if (inb(cx, cy - 1)) gy -= dens[idx(cx, cy - 1)] - d;
    const avoidK = 0.2 + (beh.congestionAvoid ?? 0.5) * 0.8;
    dx -= gx * avoidK;
    dy -= gy * avoidK;
    // wander: high-헤맴 personas drift off the ideal line
    const wander = beh.wander ?? 0.4;
    if (wander > 0) {
      dx += (Math.random() - 0.5) * wander * 0.5;
      dy += (Math.random() - 0.5) * wander * 0.5;
    }
    const m = Math.hypot(dx, dy) || 1;
    dx /= m;
    dy /= m;
    // baggage: PD/PE slow down as they accumulate purchases over the visit
    const bag = 1 - (beh.baggage ?? 0.4) * Math.min(1, a.visits / 5) * 0.3;
    const step = a.sp * slow * bag * 0.085 * (0.6 + P.speed * 0.5);
    let nx = a.x + dx * step,
      ny = a.y + dy * step;
    if (walkable(Math.floor(nx), Math.floor(ny))) {
      a.x = nx;
      a.y = ny;
    } else if (walkable(Math.floor(nx), Math.floor(a.y))) {
      a.x = nx;
    } else if (walkable(Math.floor(a.x), Math.floor(ny))) {
      a.y = ny;
    }
    if (Math.hypot(tx - a.x, ty - a.y) < 0.42) a.pi++;
  }

  // =================================================== RENDER
  let zoom = 1,
    panX = 0,
    panY = 0;
  // camera tilt (0 = low/side angle, 1 = near-overhead); start at a 3/4 view
  let tilt = 0.6;
  const cam = { TH: 0, ZH: 0 };
  function applyTilt(t) {
    tilt = Math.max(0, Math.min(1, t));
    cam.TH = lerp(TILT.side.TH, TILT.top.TH, tilt);
    cam.ZH = lerp(TILT.side.ZH, TILT.top.ZH, tilt);
  }
  applyTilt(tilt);
  // isometric projection — pitch controlled by cam.TH (diamond height) and cam.ZH (block height)
  const project = (gx, gy, gz) => ({
    x: (gx - gy) * TILE_W * 0.5 * zoom,
    y: (gx + gy) * cam.TH * 0.5 * zoom - gz * cam.ZH * zoom,
  });

  // base layer (static plates + walls), re-baked on zoom/direction change
  let base = document.createElement("canvas"),
    bctx = base.getContext("2d");
  let baseOX = 0,
    baseOY = 0;
  const SS = 2;
  function worldBBox() {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    const test = (gx, gy, gz) => {
      const p = project(gx, gy, gz);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    };
    test(0, 0, 0);
    test(W, 0, 0);
    test(0, H, 0);
    test(W, H, 0);
    test(0, 0, WALLH);
    test(W, 0, WALLH);
    for (let i = 0; i <= W; i += W)
      for (let j = 0; j <= H; j += H) test(i, j, WALLH);
    return { minX, minY, maxX, maxY };
  }
  // isometric box: left + right + top faces.
  function faces(cx, cy, z0, z1, topC, lC, rC, outline) {
    const A = project(cx, cy, z1),
      B = project(cx + 1, cy, z1),
      C = project(cx + 1, cy + 1, z1),
      D = project(cx, cy + 1, z1);
    const C0 = project(cx + 1, cy + 1, z0),
      D0 = project(cx, cy + 1, z0),
      B0 = project(cx + 1, cy, z0);
    // left (front-left) face D-C-C0-D0
    bctx.fillStyle = lC;
    bctx.beginPath();
    bctx.moveTo(D.x, D.y);
    bctx.lineTo(C.x, C.y);
    bctx.lineTo(C0.x, C0.y);
    bctx.lineTo(D0.x, D0.y);
    bctx.closePath();
    bctx.fill();
    // right (front-right) face B-C-C0-B0
    bctx.fillStyle = rC;
    bctx.beginPath();
    bctx.moveTo(B.x, B.y);
    bctx.lineTo(C.x, C.y);
    bctx.lineTo(C0.x, C0.y);
    bctx.lineTo(B0.x, B0.y);
    bctx.closePath();
    bctx.fill();
    // top face
    bctx.fillStyle = topC;
    bctx.beginPath();
    bctx.moveTo(A.x, A.y);
    bctx.lineTo(B.x, B.y);
    bctx.lineTo(C.x, C.y);
    bctx.lineTo(D.x, D.y);
    bctx.closePath();
    bctx.fill();
    if (outline) {
      bctx.strokeStyle = outline;
      bctx.lineWidth = 1;
      bctx.stroke();
    }
  }
  function studs(cx, cy, z1, baseC, bevel) {
    const r = 2.0 * zoom;
    const pts = [
      [0.3, 0.3],
      [0.7, 0.3],
      [0.3, 0.7],
      [0.7, 0.7],
    ];
    for (const [ox, oy] of pts) {
      const p = project(cx + ox, cy + oy, z1);
      bctx.beginPath();
      bctx.ellipse(p.x, p.y, r * 1.3, r * 0.78, 0, 0, 6.2832);
      bctx.fillStyle = shade(baseC, 1 + bevel * 0.5);
      bctx.fill();
      bctx.beginPath();
      bctx.ellipse(p.x, p.y - r * 0.32, r * 1.1, r * 0.62, 0, 0, 6.2832);
      bctx.fillStyle = shade(baseC, 1 + bevel);
      bctx.fill();
    }
  }
  function bakeBase() {
    const b = worldBBox();
    const PAD = 36 * zoom;
    baseOX = b.minX - PAD;
    baseOY = b.minY - PAD;
    const bw = b.maxX - b.minX + PAD * 2,
      bh = b.maxY - b.minY + PAD * 2;
    base.width = Math.max(2, Math.ceil(bw * SS));
    base.height = Math.max(2, Math.ceil(bh * SS));
    bctx.setTransform(SS, 0, 0, SS, -baseOX * SS, -baseOY * SS);
    bctx.clearRect(baseOX, baseOY, bw, bh);
    const cfg = RENDER[P.direction];
    // draw cells back-to-front
    const order = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (cell[idx(x, y)] !== VOID) order.push([x, y]);
      }
    // isometric: paint back-to-front by (x + y)
    order.sort((a, b2) => a[0] + a[1] - (b2[0] + b2[1]));
    for (const [x, y] of order) {
      const t = cell[idx(x, y)];
      if (t === WALL) {
        faces(
          x,
          y,
          0,
          WALLH,
          cfg.wallTop,
          cfg.wallL,
          cfg.wallR,
          cfg.plateOutline,
        );
        if (cfg.stud) studs(x, y, WALLH, cfg.wallTop, cfg.studBevel);
      } else {
        let top = cfg.floorTop,
          l = cfg.floorL,
          r = cfg.floorR;
        const z = zoneOf[idx(x, y)];
        if (z >= 0) {
          const pc = ZONES[z].plate;
          top = pc;
          l = shade(pc, 0.78);
          r = shade(pc, 0.64);
        } else if (t === ENTRY || t === EXIT) {
          top = shade(cfg.floorTop, 1.16);
        }
        faces(
          x,
          y,
          0,
          PLATE,
          top,
          l,
          r,
          cfg.grid ? cfg.gridColor : cfg.plateOutline,
        );
        if (cfg.stud) studs(x, y, PLATE, top, cfg.studBevel * 0.8);
      }
    }
    bctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255,
      g = (n >> 8) & 255,
      b = n & 255;
    r = Math.min(255, r * f) | 0;
    g = Math.min(255, g * f) | 0;
    b = Math.min(255, b * f) | 0;
    return `rgb(${r},${g},${b})`;
  }

  function drawDynamic() {
    const cfg = RENDER[P.direction];
    const items = [];
    // congestion voxels / heatmap
    if (P.layers.heatmap) {
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const i = idx(x, y);
          if (!walkable(x, y)) continue;
          const d = dens[i];
          if (d < 0.14) continue;
          items.push({ k: x + y + 0.4, kind: "vox", x, y, d });
        }
    }
    // agents
    if (P.layers.visitors)
      for (const a of agents) items.push({ k: a.x + a.y + 0.5, kind: "ag", a });
    // isometric: back-to-front by (x + y)
    items.sort((p, q) => p.k - q.k);

    for (const it of items) {
      if (it.kind === "vox") drawVoxel(it.x, it.y, it.d, cfg);
      else drawAgent(it.a, cfg);
    }
    if (P.layers.paths) drawPaths();
  }
  function drawVoxel(x, y, d, cfg) {
    const cc = congColor(Math.min(1, d / 1.0));
    if (!cc) return;
    if (P.densityMode === "heatmap") {
      const A = project(x, y, PLATE + 0.02),
        B = project(x + 1, y, PLATE + 0.02),
        C = project(x + 1, y + 1, PLATE + 0.02),
        D = project(x, y + 1, PLATE + 0.02);
      ctx.globalAlpha = Math.min(0.82, 0.25 + d * 0.7);
      ctx.fillStyle = cc;
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(B.x, B.y);
      ctx.lineTo(C.x, C.y);
      ctx.lineTo(D.x, D.y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }
    // voxel column — isometric (left + right + top faces)
    const h = PLATE + Math.min(5.4, d * 4.6);
    const inset = 0.12;
    const z0 = PLATE,
      z1 = h;
    const A = project(x + inset, y + inset, z1),
      B = project(x + 1 - inset, y + inset, z1),
      C = project(x + 1 - inset, y + 1 - inset, z1),
      D = project(x + inset, y + 1 - inset, z1);
    const C0 = project(x + 1 - inset, y + 1 - inset, z0),
      D0 = project(x + inset, y + 1 - inset, z0),
      B0 = project(x + 1 - inset, y + inset, z0);
    const soft = cfg.voxelSoft;
    ctx.globalAlpha = soft ? 0.96 : 0.8;
    ctx.fillStyle = shade2(cc, 0.66);
    ctx.beginPath();
    ctx.moveTo(D.x, D.y);
    ctx.lineTo(C.x, C.y);
    ctx.lineTo(C0.x, C0.y);
    ctx.lineTo(D0.x, D0.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade2(cc, 0.5);
    ctx.beginPath();
    ctx.moveTo(B.x, B.y);
    ctx.lineTo(C.x, C.y);
    ctx.lineTo(C0.x, C0.y);
    ctx.lineTo(B0.x, B0.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = cc;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.lineTo(C.x, C.y);
    ctx.lineTo(D.x, D.y);
    ctx.closePath();
    ctx.fill();
    if (soft) {
      ctx.strokeStyle = shade2(cc, 1.25);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function shade2(rgbOrHex, f) {
    let r, g, b;
    if (rgbOrHex[0] === "#") {
      const n = parseInt(rgbOrHex.slice(1), 16);
      r = (n >> 16) & 255;
      g = (n >> 8) & 255;
      b = n & 255;
    } else {
      const m = rgbOrHex.match(/\d+/g);
      r = +m[0];
      g = +m[1];
      b = +m[2];
    }
    return `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`;
  }
  function drawAgent(a, cfg) {
    const z = PLATE + 0.02;
    const foot = project(a.x, a.y, z);
    const bob = Math.sin(a.bob) * 0.4 * zoom;
    // shadow
    ctx.fillStyle = "rgba(16,24,40,.16)";
    ctx.beginPath();
    ctx.ellipse(foot.x, foot.y, 3.4 * zoom, 1.7 * zoom, 0, 0, 6.2832);
    ctx.fill();
    // body block
    const bw = 3.0 * zoom;
    const top = project(a.x, a.y, z + 0.62);
    ctx.fillStyle = a.color;
    roundRect(
      ctx,
      foot.x - bw,
      top.y - bob,
      bw * 2,
      foot.y - top.y + bob,
      1.4 * zoom,
    );
    ctx.fill();
    // head stud
    ctx.fillStyle = shade2(a.color, 1.18 + cfg.agentGloss * 0.25);
    ctx.beginPath();
    ctx.ellipse(
      top.x,
      top.y - bob - 1.2 * zoom,
      1.9 * zoom,
      1.5 * zoom,
      0,
      0,
      6.2832,
    );
    ctx.fill();
  }
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function drawPaths() {
    ctx.lineWidth = 1.4 * zoom;
    let n = 0;
    for (const a of agents) {
      if (!a.path || a.pi >= a.path.length) continue;
      if (n++ % 4 !== 0) continue;
      ctx.strokeStyle = "rgba(59,91,219,.42)";
      ctx.beginPath();
      let first = true;
      for (let i = a.pi; i < a.path.length; i++) {
        const p = project(a.path[i][0] + 0.5, a.path[i][1] + 0.5, PLATE + 0.05);
        if (first) {
          ctx.moveTo(p.x, p.y);
          first = false;
        } else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.save();
    ctx.translate(panX, panY);
    const bw = base.width / SS,
      bh = base.height / SS;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(base, baseOX, baseOY, bw, bh);
    drawDynamic();
    ctx.restore();
  }

  // ---- camera ----
  function fit() {
    const b = worldBBox();
    const wcx = (b.minX + b.maxX) / 2,
      wcy = (b.minY + b.maxY) / 2;
    panX = cssW / 2 - wcx;
    panY = cssH / 2 - wcy - 10;
  }
  function setZoom(z) {
    const old = zoom;
    zoom = Math.max(0.55, Math.min(2.6, z));
    const k = zoom / old;
    panX = cssW / 2 - (cssW / 2 - panX) * k;
    panY = cssH / 2 - (cssH / 2 - panY) * k;
    bakeBase();
  }

  // ---- resize ----
  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cssW = rect.width;
    cssH = rect.height;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    if (!panX && !panY) {
      fit();
    }
  }

  // ---- loop ----
  let raf = 0;
  function loop() {
    if (playing) {
      const steps =
        P.speed >= 100 ? 8 : P.speed >= 10 ? 4 : P.speed >= 5 ? 2 : 1;
      for (let i = 0; i < steps; i++) simStep();
    }
    render();
    if (onTickCb) onTickCb();
    raf = requestAnimationFrame(loop);
  }

  // Simulate a full day quickly (no render) so the time-of-day analytics
  // shows a complete per-zone trend immediately, then rewind to opening.
  function preroll() {
    clockSec = OPEN_S;
    scrub = 0;
    let guard = 0;
    while (clockSec < CLOSE_S - 30 && guard++ < 6000) simStep();
    clockSec = OPEN_S;
    scrub = 0;
    dayComplete = false;
    playing = true;
    stats.interventions = 0; // live counter starts fresh; occupancy history kept
  }

  // ---- public ----
  let onTickCb = null;
  resize();
  bakeBase();
  for (let i = 0; i < Math.min(140, targetCount()); i++) {
    spawnAgent();
    for (const a of agents) followPath(a);
  }
  preroll();
  render();
  raf = requestAnimationFrame(loop);

  const onResize = () => {
    resize();
  };

  const api = {
    setParam(k, v) {
      if (k in P) P[k] = v;
    },
    setAttraction(id, v) {
      P.attraction[id] = v;
    },
    // ---- persona admin overrides (live; affect new decisions immediately) ----
    setPersonaShare(id, pct) {
      const t = VTYPES.find((p) => p.id === id);
      if (t) t.share = Math.max(0, pct);
    },
    setPersonaParam(id, key, v) {
      const t = VTYPES.find((p) => p.id === id);
      if (t && t.behavior && key in t.behavior) t.behavior[key] = v;
    },
    setLayer(n, v) {
      P.layers[n] = v;
    },
    setDensityMode(m) {
      P.densityMode = m;
    },
    setDirection(d) {
      if (RENDER[d]) {
        P.direction = d;
        bakeBase();
        render();
      }
    },
    // camera tilt: 0 = side elevation, 1 = top-down
    setTilt(t) {
      applyTilt(t);
      bakeBase();
      fit();
      render();
    },
    getTilt() {
      return tilt;
    },
    play() {
      playing = true;
    },
    pause() {
      playing = false;
    },
    toggle() {
      playing = !playing;
      return playing;
    },
    isPlaying() {
      return playing;
    },
    step() {
      simStep();
      render();
    },
    reset() {
      agents.length = 0;
      stats.interventions = 0;
      densityHistory.fill(0);
      clearAnalytics();
      playing = true;
      for (let i = 0; i < Math.min(140, targetCount()); i++) {
        spawnAgent();
      }
      preroll();
    },
    // ---- day cycle + analytics ----
    isDayComplete() {
      return dayComplete;
    },
    getDay() {
      return day;
    },
    nextDay() {
      if (!dayComplete) return;
      day += 1;
      dayComplete = false;
      agents.length = 0;
      clockSec = OPEN_S;
      scrub = 0;
      for (let i = 0; i < Math.min(140, targetCount()); i++) {
        spawnAgent();
      }
      for (let i = 0; i < 24; i++) simStep();
      playing = true;
    },
    // lightweight per-agent introspection (debugging / headless inspection)
    getAgents() {
      return agents.map((a) => ({
        id: a.type.id,
        state: a.state,
        targetZone: a.targetZone,
        zoneType: a.targetZone >= 0 ? ZONES[a.targetZone].zoneType : null,
        sp: a.sp,
        dwell: a.dwell,
        visits: a.visits,
        x: a.x,
        y: a.y,
      }));
    },
    getAnalytics() {
      const buckets = [];
      for (let b = 0; b < NB; b++) buckets.push(bucketHour(b));
      const zones = ZONES.map((z, i) => {
        const occ = [],
          cong = [];
        for (let b = 0; b < NB; b++) {
          const n = bucketSamples[b];
          occ.push(n ? zoneOccSum[i][b] / n : 0);
          cong.push(n ? zoneCongSum[i][b] / n : 0);
        }
        const filled = occ.filter((_, b) => bucketSamples[b] > 0);
        const avg = filled.length
          ? filled.reduce((s, v) => s + v, 0) / filled.length
          : 0;
        return {
          id: z.id,
          name: z.name,
          plate: z.plate,
          capacity: z.capacity,
          occ,
          cong,
          avg,
          peak: zonePeak[i].value,
          peakHour: bucketHour(zonePeak[i].bucket),
          peakCong: Math.max(0, ...cong),
        };
      });
      const total = [];
      for (let b = 0; b < NB; b++) {
        let s = 0;
        zones.forEach((z) => {
          s += z.occ[b];
        });
        total.push(s);
      }
      const maxOcc = Math.max(1, ...zones.flatMap((z) => z.occ));
      return { day, daysCompleted, NB, buckets, zones, total, maxOcc };
    },
    zoomIn() {
      setZoom(zoom * 1.2);
    },
    zoomOut() {
      setZoom(zoom / 1.2);
    },
    recenter() {
      fit();
    },
    setZoomWheel(d) {
      setZoom(zoom * (d < 0 ? 1.1 : 0.9));
    },
    pan(dx, dy) {
      panX += dx;
      panY += dy;
    },
    selectZone(id) {
      selectedZone = id;
    },
    getSelected() {
      return selectedZone;
    },
    zones: ZONES,
    gates: GATES,
    vtypes: VTYPES,
    params: P,
    getStats() {
      return Object.assign({}, stats);
    },
    getClock() {
      const h = (clockSec / 3600) | 0,
        m = ((clockSec % 3600) / 60) | 0,
        s = (clockSec % 60) | 0;
      const p = (n) => String(n).padStart(2, "0");
      return { hh: p(h), mm: p(m), ss: p(s), scrub };
    },
    setScrub(t) {
      clockSec = OPEN_S + t * SPAN_S;
      scrub = t;
    },
    history() {
      return densityHistory;
    },
    // map a grid coord to canvas CSS px (for HTML labels)
    labelPos(gx, gy, gz) {
      const p = project(gx, gy, gz || 0);
      return { x: p.x + panX, y: p.y + panY };
    },
    zoneCenter(id) {
      const r = ZRECT[id];
      return [r.x + r.w / 2, r.y + r.h / 2];
    },
    gateCenter(g) {
      const cs = g.cells;
      const ax = cs.reduce((s, c) => s + c[0], 0) / cs.length,
        ay = cs.reduce((s, c) => s + c[1], 0) / cs.length;
      return [ax + 0.5, ay + 0.5];
    },
    densityAtZone(id) {
      const i = ZONES.findIndex((z) => z.id === id);
      let s = 0,
        n = 0;
      zoneCells[i].forEach((c) => {
        s += dens[idx(c[0], c[1])];
        n++;
      });
      return n ? s / n : 0;
    },
    onTick(cb) {
      onTickCb = cb;
    },
    resize,
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    },
  };
  window.addEventListener("resize", onResize);
  return api;
}
