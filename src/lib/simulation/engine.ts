import type {
  Agent,
  CongestionData,
  Intervention,
  PersonaConfig,
  SimConfig,
  SimulationStats,
  TickSnapshot,
  VisibleAgent,
  Zone,
  Edge,
} from './types';
import { buildAdjacencyMap, findShortestPath, findNearestZoneByType } from './pathfinding';
import type { AdjacencyMap } from './pathfinding';
import { calculateCongestion } from './congestion';
import { applyAIIntervention } from './ai-intervention';
import { createAgent, pickNextZone } from './agents';
import { tickToTime, getArrivalRate, TOTAL_TICKS } from '../utils/time';

import zonesData from '../data/zones.json';
import edgesData from '../data/edges.json';
import personasData from '../data/personas.json';

export class SimulationEngine {
  zones: Zone[];
  edges: Edge[];
  personas: PersonaConfig[];
  adjacencyMap: AdjacencyMap;
  agents: Agent[] = [];
  activeAgents: Agent[] = [];
  currentTick = 0;
  totalTicks = TOTAL_TICKS;
  isRunning = false;
  aiEnabled = false;
  totalVisitors = 100000;
  speedMultiplier = 1;
  nextAgentId = 0;

  // Zone overrides (user modifications)
  zoneOverrides: Record<string, Partial<Zone>> = {};

  // Per-tick state
  zoneCounts: Record<string, number> = {};
  congestionMap: Record<string, CongestionData> = {};
  aiDiscounts: Record<string, number> = {};
  tickInterventions: Intervention[] = [];

  // Stats
  stats: SimulationStats = this.createEmptyStats();
  allInterventions: Intervention[] = [];

  // Entrance zone IDs
  entranceIds: string[];

  constructor() {
    this.zones = zonesData as Zone[];
    this.edges = edgesData as Edge[];
    this.personas = personasData as PersonaConfig[];
    this.adjacencyMap = buildAdjacencyMap(this.edges);
    this.entranceIds = this.zones.filter((z) => z.type === 'entrance').map((z) => z.id);
  }

  private createEmptyStats(): SimulationStats {
    return {
      totalRedirects: 0,
      totalVisitorsProcessed: 0,
      peakOccupancy: 0,
      peakCongestionZone: '',
      peakCongestionScore: 0,
      avgCongestion: 0,
      zoneVisitCounts: {},
      hourlyCongestion: [],
    };
  }

  init(config: SimConfig): void {
    this.totalVisitors = config.totalVisitors;
    this.aiEnabled = config.aiEnabled;
    this.speedMultiplier = config.speedMultiplier;
    this.currentTick = 0;
    this.agents = [];
    this.activeAgents = [];
    this.nextAgentId = 0;
    this.zoneCounts = {};
    this.congestionMap = {};
    this.aiDiscounts = {};
    this.tickInterventions = [];
    this.allInterventions = [];
    this.stats = this.createEmptyStats();
    this.zoneOverrides = {};
  }

  getEffectiveZone(zone: Zone): Zone {
    const overrides = this.zoneOverrides[zone.id];
    if (!overrides) return zone;
    return { ...zone, ...overrides };
  }

  getEffectiveZones(): Zone[] {
    return this.zones.map((z) => this.getEffectiveZone(z));
  }

  updateZone(zoneId: string, updates: Partial<Zone>): void {
    this.zoneOverrides[zoneId] = { ...this.zoneOverrides[zoneId], ...updates };
  }

  tick(): TickSnapshot {
    const effectiveZones = this.getEffectiveZones();

    // 1. Spawn new agents
    const arrivals = getArrivalRate(this.currentTick, this.totalVisitors);
    this.spawnAgents(arrivals, effectiveZones);

    // 2. Process each active agent
    this.processAgents(effectiveZones);

    // 3. Calculate zone counts
    this.updateZoneCounts();

    // 4. Calculate congestion
    this.congestionMap = calculateCongestion(this.zoneCounts, effectiveZones);

    // 5. AI intervention
    this.tickInterventions = [];
    this.aiDiscounts = {};
    if (this.aiEnabled) {
      const result = applyAIIntervention(
        this.activeAgents,
        this.congestionMap,
        this.adjacencyMap,
        effectiveZones,
        this.currentTick
      );
      this.tickInterventions = result.interventions;
      this.aiDiscounts = result.aiDiscounts;
      this.allInterventions.push(...result.interventions);
      this.stats.totalRedirects += result.interventions.length;
    }

    // 6. Update stats
    this.updateStats(effectiveZones);

    // 7. Build snapshot
    const snapshot = this.buildSnapshot(effectiveZones);

    this.currentTick++;
    return snapshot;
  }

  private spawnAgents(count: number, effectiveZones: Zone[]): void {
    const remaining = this.totalVisitors - this.nextAgentId;
    const toSpawn = Math.min(count, remaining);

    for (let i = 0; i < toSpawn; i++) {
      // Pick random persona based on proportions
      const persona = this.pickPersona();
      // Pick random entrance
      const entrance = this.entranceIds[Math.floor(Math.random() * this.entranceIds.length)];
      const agent = createAgent(this.nextAgentId++, persona, entrance, this.currentTick);
      this.agents.push(agent);
      this.activeAgents.push(agent);
    }
  }

  private pickPersona(): PersonaConfig {
    const r = Math.random();
    let cumulative = 0;
    for (const persona of this.personas) {
      cumulative += persona.proportion;
      if (r <= cumulative) return persona;
    }
    return this.personas[0];
  }

  private processAgents(effectiveZones: Zone[]): void {
    const toRemove: number[] = [];

    for (let i = 0; i < this.activeAgents.length; i++) {
      const agent = this.activeAgents[i];

      if (agent.state === 'exited') {
        toRemove.push(i);
        continue;
      }

      // Increase fatigue
      agent.fatigue = Math.min(1, agent.fatigue + 0.01);

      if (agent.dwellRemaining > 0) {
        agent.dwellRemaining--;
        continue;
      }

      // Agent has finished dwelling
      if (agent.state === 'exiting') {
        // Move along exit path
        if (agent.path.length > 0) {
          agent.currentZone = agent.path.shift()!;
          agent.dwellRemaining = 1;
        } else {
          agent.state = 'exited';
          agent.exitTick = this.currentTick;
          toRemove.push(i);
        }
        continue;
      }

      // Moving along path
      if (agent.path.length > 0) {
        agent.currentZone = agent.path.shift()!;
        if (!agent.zonesVisited.includes(agent.currentZone)) {
          agent.zonesVisited.push(agent.currentZone);
        }

        if (agent.path.length === 0 && agent.currentZone === agent.targetZone) {
          // Arrived at target
          const zone = effectiveZones.find((z) => z.id === agent.currentZone);
          const persona = this.personas.find((p) => p.type === agent.persona)!;
          agent.dwellRemaining = Math.round(persona.avgDwell / 5 * (0.5 + Math.random()));
          agent.state = 'dwelling';
          // Rest zones reduce fatigue
          if (zone && (zone.tags.includes('rest') || zone.tags.includes('food') || zone.tags.includes('coffee'))) {
            agent.fatigue = Math.max(0, agent.fatigue - 0.3);
          }
        } else {
          agent.dwellRemaining = 1; // transit time
        }
        continue;
      }

      // Need to decide next zone
      const persona = this.personas.find((p) => p.type === agent.persona)!;

      // Check if agent should exit
      const shouldExit =
        agent.zonesVisited.length >= persona.visitCount + 1 || // +1 for entrance
        this.currentTick > 84 || // after 5 PM
        (agent.fatigue > 0.8 && Math.random() < 0.5);

      if (shouldExit) {
        // Find nearest exit
        const exit = findNearestZoneByType(agent.currentZone, 'exit', effectiveZones, this.adjacencyMap);
        if (exit) {
          const path = findShortestPath(agent.currentZone, exit, this.adjacencyMap);
          agent.targetZone = exit;
          agent.path = path.slice(1);
          agent.state = 'exiting';
        } else {
          agent.state = 'exited';
          agent.exitTick = this.currentTick;
          toRemove.push(i);
        }
        continue;
      }

      // Pick next zone
      const nextZone = pickNextZone(
        agent,
        persona,
        effectiveZones,
        this.congestionMap,
        this.adjacencyMap,
        this.aiDiscounts
      );

      if (nextZone) {
        const path = findShortestPath(agent.currentZone, nextZone, this.adjacencyMap);
        if (path.length > 1) {
          agent.targetZone = nextZone;
          agent.path = path.slice(1);
          agent.state = 'moving';
        }
      }
    }

    // Remove exited agents from active list (reverse order)
    for (let i = toRemove.length - 1; i >= 0; i--) {
      this.activeAgents.splice(toRemove[i], 1);
    }
  }

  private updateZoneCounts(): void {
    this.zoneCounts = {};
    for (const agent of this.activeAgents) {
      this.zoneCounts[agent.currentZone] = (this.zoneCounts[agent.currentZone] || 0) + 1;
    }
  }

  private updateStats(effectiveZones: Zone[]): void {
    this.stats.totalVisitorsProcessed = this.nextAgentId;

    const totalActive = this.activeAgents.length;
    if (totalActive > this.stats.peakOccupancy) {
      this.stats.peakOccupancy = totalActive;
    }

    // Track zone visit counts
    for (const agent of this.activeAgents) {
      this.stats.zoneVisitCounts[agent.currentZone] =
        (this.stats.zoneVisitCounts[agent.currentZone] || 0) + 1;
    }

    // Track congestion stats
    let maxCongestion = 0;
    let maxCongestionZone = '';
    let totalCongestion = 0;
    let zoneCount = 0;

    for (const [zoneId, data] of Object.entries(this.congestionMap)) {
      if (data.score > maxCongestion) {
        maxCongestion = data.score;
        maxCongestionZone = zoneId;
      }
      totalCongestion += data.score;
      zoneCount++;
    }

    if (maxCongestion > this.stats.peakCongestionScore) {
      this.stats.peakCongestionScore = maxCongestion;
      this.stats.peakCongestionZone = maxCongestionZone;
    }

    this.stats.avgCongestion = zoneCount > 0 ? totalCongestion / zoneCount : 0;

    // Hourly congestion snapshot
    if (this.currentTick % 12 === 0) {
      this.stats.hourlyCongestion.push({
        tick: this.currentTick,
        avgCongestion: this.stats.avgCongestion,
        maxCongestion,
      });
    }
  }

  private buildSnapshot(effectiveZones: Zone[]): TickSnapshot {
    return {
      tick: this.currentTick,
      simTime: tickToTime(this.currentTick),
      activeAgents: this.activeAgents.length,
      totalProcessed: this.nextAgentId,
      zoneCongestion: { ...this.congestionMap },
      zoneOccupancy: { ...this.zoneCounts },
      visibleAgents: this.sampleVisibleAgents(effectiveZones),
      interventions: [...this.tickInterventions],
      stats: { ...this.stats },
    };
  }

  private sampleVisibleAgents(effectiveZones: Zone[]): VisibleAgent[] {
    const maxVisible = 2000;
    const totalActive = this.activeAgents.length;
    if (totalActive === 0) return [];

    const zoneMap = new Map(effectiveZones.map((z) => [z.id, z]));
    const result: VisibleAgent[] = [];

    // Group agents by zone
    const agentsByZone: Record<string, Agent[]> = {};
    for (const agent of this.activeAgents) {
      if (!agentsByZone[agent.currentZone]) agentsByZone[agent.currentZone] = [];
      agentsByZone[agent.currentZone].push(agent);
    }

    for (const [zoneId, agents] of Object.entries(agentsByZone)) {
      const zone = zoneMap.get(zoneId);
      if (!zone) continue;

      // Proportional sampling
      const sampleSize = Math.min(
        agents.length,
        Math.max(1, Math.ceil(maxVisible * (agents.length / totalActive)))
      );

      // Sample agents
      const step = Math.max(1, Math.floor(agents.length / sampleSize));
      for (let i = 0; i < agents.length && result.length < maxVisible; i += step) {
        const agent = agents[i];
        // Jitter position within zone bounds
        const x = zone.x + Math.random() * zone.width;
        const y = zone.y + Math.random() * zone.height;

        result.push({
          id: agent.id,
          persona: agent.persona,
          x,
          y,
          state: agent.state,
          currentZone: agent.currentZone,
          targetZone: agent.targetZone,
        });
      }
    }

    return result;
  }

  getAgentById(id: number): Agent | undefined {
    return this.agents.find((a) => a.id === id);
  }
}
