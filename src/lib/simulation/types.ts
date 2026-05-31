export type ZoneType =
  | 'entrance'
  | 'exit'
  | 'booth'
  | 'hall'
  | 'lounge'
  | 'food_court'
  | 'restroom'
  | 'stage'
  | 'corridor';

export interface Zone {
  id: string;
  name: string;
  type: ZoneType;
  x: number;
  y: number;
  width: number;
  height: number;
  attractionScore: number;
  capacity: number;
  tags: string[];
}

export interface Edge {
  id: string;
  fromZoneId: string;
  toZoneId: string;
  distance: number;
  width: number;
}

export type PersonaType = 'casual' | 'bookLover' | 'fandom' | 'coffee' | 'industry';

export interface PersonaConfig {
  type: PersonaType;
  label: string;
  color: string;
  interests: Record<string, number>;
  crowdTolerance: number;
  avgDwell: number; // sim-minutes
  visitCount: number;
  proportion: number; // fraction of total visitors
}

export type AgentState = 'entering' | 'moving' | 'dwelling' | 'exiting' | 'exited';

export interface Agent {
  id: number;
  persona: PersonaType;
  currentZone: string;
  targetZone: string | null;
  path: string[];
  dwellRemaining: number;
  fatigue: number;
  zonesVisited: string[];
  entryTick: number;
  exitTick: number | null;
  redirectCount: number;
  state: AgentState;
}

export interface VisibleAgent {
  id: number;
  persona: PersonaType;
  x: number;
  y: number;
  state: AgentState;
  currentZone: string;
  targetZone: string | null;
}

export interface CongestionData {
  zoneId: string;
  occupancy: number;
  capacity: number;
  score: number;
  level: 'low' | 'moderate' | 'high' | 'critical';
}

export interface Intervention {
  tick: number;
  agentId: number;
  fromZone: string;
  toZone: string;
  reason: string;
}

export interface SimulationStats {
  totalRedirects: number;
  totalVisitorsProcessed: number;
  peakOccupancy: number;
  peakCongestionZone: string;
  peakCongestionScore: number;
  avgCongestion: number;
  zoneVisitCounts: Record<string, number>;
  hourlyCongestion: { tick: number; avgCongestion: number; maxCongestion: number }[];
}

export interface TickSnapshot {
  tick: number;
  simTime: string;
  activeAgents: number;
  totalProcessed: number;
  zoneCongestion: Record<string, CongestionData>;
  zoneOccupancy: Record<string, number>;
  visibleAgents: VisibleAgent[];
  interventions: Intervention[];
  stats: SimulationStats;
}

export interface SimConfig {
  totalVisitors: number;
  aiEnabled: boolean;
  speedMultiplier: number;
}
