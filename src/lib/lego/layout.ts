/* layout.ts — data-driven venue definition.
 *
 * The simulation engine is venue-agnostic: it consumes a `VenueLayout`, so a
 * different floor plan (more/fewer zones, different booth areas or sizes, other
 * gates, hours, visitor mix) is just a new data object — no engine changes.
 * Add a layout to `layouts` and pass it to `SimEngine(canvas, layout)`.
 */

import {
  personas,
  type Persona,
  type ZoneTypeKey,
  type FieldKey,
} from "./personas";

export type DoorSide = "l" | "r";
export type GateKind = "entry" | "exit";

/** A grid rectangle in cell units (origin top-left). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Optional booth subdivision metadata for a zone (cols × rows of stalls). */
export interface BoothSpec {
  cols: number;
  rows: number;
}

/** A named place on the floor (an exhibition area, lecture hall, cafe, …). */
export interface ZoneDef {
  id: string;
  name: string;
  /** key into `VenueLayout.categories` — drives the plate colour. */
  category: string;
  rect: Rect;
  /** pull strength 0–10 (how strongly visitors are drawn here). */
  attraction: number;
  /** comfortable headcount before the zone reads as congested. */
  capacity: number;
  /** which edge the doorway opens on. */
  door: DoorSide;
  /** optional booth grid inside the zone (count/size flexibility). */
  booths?: BoothSpec;
  /** provisional zone type — matched against persona zone-entry vectors. */
  zoneType: ZoneTypeKey;
  /** publishing fields stocked here — matched against persona interest vectors. */
  fields: FieldKey[];
}

export interface GateDef {
  id: string;
  name: string;
  kind: GateKind;
  /** border cells the gate occupies. */
  cells: [number, number][];
}

export interface VenueLayout {
  id: string;
  name: string;
  floor: string;
  grid: { w: number; h: number };
  /** opening hours as 24h decimal (e.g. 10 and 19). */
  hours: { open: number; close: number };
  /** category → plate colour (soft pastel for the light theme). */
  categories: Record<string, { color: string }>;
  zones: ZoneDef[];
  gates: GateDef[];
  /** behaviour-based visitor personas (PA–PE). */
  visitors: Persona[];
}

/** 2025 서울국제도서전 · COEX A&B1홀 (zone-level). */
export const seoulBookFair: VenueLayout = {
  id: "sibf-2025",
  name: "서울국제도서전 2025",
  floor: "COEX A·B1홀 · 1층",
  grid: { w: 38, h: 24 },
  hours: { open: 10, close: 19 },
  categories: {
    exhibition: { color: "#C2CCF2" },
    lecture: { color: "#F0E2BE" },
    bookvillage: { color: "#E0CDEF" },
    exhibitor: { color: "#DCE2EA" },
    cafe: { color: "#CFE7D7" },
    shop: { color: "#CCE5E6" },
  },
  zones: [
    // ---- B1홀 (left cluster) ----
    {
      id: "theme",
      name: "주제전시",
      category: "exhibition",
      rect: { x: 2, y: 2, w: 6, h: 6 },
      attraction: 9.0,
      capacity: 4000,
      door: "r",
      booths: { cols: 3, rows: 3 },
      zoneType: "theme",
      fields: ["literature", "social", "art"],
    },
    {
      id: "taiwan",
      name: "주빈국 타이완",
      category: "exhibition",
      rect: { x: 10, y: 2, w: 6, h: 6 },
      attraction: 7.8,
      capacity: 2600,
      door: "l",
      booths: { cols: 3, rows: 3 },
      zoneType: "overseas",
      fields: ["literature", "art"],
    },
    {
      id: "bbk",
      name: "BBK 전시",
      category: "exhibition",
      rect: { x: 2, y: 9, w: 6, h: 5 },
      attraction: 7.2,
      capacity: 2000,
      door: "r",
      booths: { cols: 2, rows: 2 },
      zoneType: "theme",
      fields: ["social", "history", "etc"],
    },
    {
      id: "bookvillage",
      name: "책마을",
      category: "bookvillage",
      rect: { x: 10, y: 9, w: 6, h: 5 },
      attraction: 7.0,
      capacity: 2400,
      door: "l",
      booths: { cols: 3, rows: 2 },
      zoneType: "indie",
      fields: ["literature", "art", "etc"],
    },
    {
      id: "booksalon",
      name: "책마당",
      category: "lecture",
      rect: { x: 2, y: 15, w: 6, h: 6 },
      attraction: 6.5,
      capacity: 1600,
      door: "r",
      zoneType: "lecture",
      fields: ["literature"],
    },
    // ---- A홀 (right cluster) ----
    {
      id: "exhibitA",
      name: "참가사 전시",
      category: "exhibitor",
      rect: { x: 21, y: 2, w: 14, h: 6 },
      attraction: 6.8,
      capacity: 3600,
      door: "l",
      booths: { cols: 7, rows: 3 },
      zoneType: "domestic",
      fields: ["literature", "social", "philosophy", "history"],
    },
    {
      id: "readers",
      name: "책만남홀",
      category: "lecture",
      rect: { x: 21, y: 9, w: 6, h: 5 },
      attraction: 6.4,
      capacity: 1500,
      door: "r",
      zoneType: "lecture",
      fields: ["literature"],
    },
    {
      id: "cafe",
      name: "카페 테일",
      category: "cafe",
      rect: { x: 29, y: 9, w: 6, h: 4 },
      attraction: 5.2,
      capacity: 1200,
      door: "l",
      zoneType: "goods",
      fields: ["etc"],
    },
    {
      id: "illust",
      name: "일러스트 월",
      category: "exhibition",
      rect: { x: 21, y: 15, w: 6, h: 5 },
      attraction: 6.0,
      capacity: 1300,
      door: "r",
      booths: { cols: 2, rows: 2 },
      zoneType: "goods",
      fields: ["art", "children", "etc"],
    },
    {
      id: "artshop",
      name: "아트숍",
      category: "shop",
      rect: { x: 29, y: 15, w: 6, h: 5 },
      attraction: 5.6,
      capacity: 1000,
      door: "l",
      zoneType: "goods",
      fields: ["art", "etc"],
    },
  ],
  gates: [
    {
      id: "a_in",
      name: "A홀 입구",
      kind: "entry",
      cells: [
        [37, 3],
        [37, 4],
      ],
    },
    {
      id: "b_in",
      name: "B1홀 입구",
      kind: "entry",
      cells: [
        [0, 9],
        [0, 10],
      ],
    },
    {
      id: "a_out",
      name: "A홀 출구",
      kind: "exit",
      cells: [
        [37, 17],
        [37, 18],
      ],
    },
    {
      id: "b_out",
      name: "B1홀 출구",
      kind: "exit",
      cells: [
        [0, 16],
        [0, 17],
      ],
    },
  ],
  // Behaviour-based personas — the single source is `personas.ts`. Cloned so
  // runtime admin edits mutate the layout copy, not the shared module export.
  visitors: personas.map((p) => structuredClone(p)),
};

/** Registry of available venues (add more layouts here). */
export const layouts: Record<string, VenueLayout> = {
  [seoulBookFair.id]: seoulBookFair,
};

export const defaultLayout = seoulBookFair;
