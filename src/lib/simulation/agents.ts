import type { Agent, PersonaConfig, Zone, CongestionData } from './types';
import type { AdjacencyMap } from './pathfinding';

export function computeZoneUtility(
  zone: Zone,
  agent: Agent,
  persona: PersonaConfig,
  congestion: CongestionData | undefined,
  distance: number,
  aiDiscount: number
): number {
  if (zone.type === 'entrance' || zone.type === 'exit' || zone.type === 'corridor') return 0;

  // Interest weight: average of persona's interest in zone's tags
  let interestWeight = 0;
  let tagCount = 0;
  for (const tag of zone.tags) {
    if (persona.interests[tag] !== undefined) {
      interestWeight += persona.interests[tag];
      tagCount++;
    }
  }
  interestWeight = tagCount > 0 ? interestWeight / tagCount : 0.1;

  // Attraction bonus
  const attractionBonus = zone.attractionScore / 10;

  // Congestion penalty
  const congestionScore = congestion?.score ?? 0;
  const congestionPenalty = 1 - congestionScore * (1 - persona.crowdTolerance);

  // Proximity bonus (inverse of distance)
  const proximityBonus = 1 / (1 + distance * 0.1);

  // Novelty: visited zones are less attractive
  const novelty = agent.zonesVisited.includes(zone.id) ? 0.15 : 1.0;

  // Fatigue: tired agents prefer rest/food zones
  let fatigueBonus = 1.0;
  if (agent.fatigue > 0.6) {
    const isRestZone = zone.tags.includes('rest') || zone.tags.includes('food') || zone.tags.includes('coffee');
    fatigueBonus = isRestZone ? 1.5 : 0.6;
  }

  return (
    interestWeight *
    attractionBonus *
    congestionPenalty *
    proximityBonus *
    novelty *
    fatigueBonus *
    aiDiscount
  );
}

export function pickNextZone(
  agent: Agent,
  persona: PersonaConfig,
  zones: Zone[],
  congestionMap: Record<string, CongestionData>,
  adjacencyMap: AdjacencyMap,
  aiDiscounts: Record<string, number>
): string | null {
  const candidates: { zoneId: string; utility: number }[] = [];

  for (const zone of zones) {
    if (zone.id === agent.currentZone) continue;

    // Calculate rough distance via adjacency
    const neighbors = adjacencyMap.get(agent.currentZone);
    if (!neighbors) continue;

    // Use direct distance if adjacent, otherwise estimate
    const directEdge = neighbors.find((n) => n.to === zone.id);
    const distance = directEdge ? directEdge.weight : 50; // default for non-adjacent

    const aiDiscount = aiDiscounts[zone.id] ?? 1.0;

    const utility = computeZoneUtility(
      zone,
      agent,
      persona,
      congestionMap[zone.id],
      distance,
      aiDiscount
    );

    if (utility > 0) {
      candidates.push({ zoneId: zone.id, utility });
    }
  }

  if (candidates.length === 0) return null;

  // Softmax selection from top candidates
  candidates.sort((a, b) => b.utility - a.utility);
  const top = candidates.slice(0, Math.min(5, candidates.length));

  // Temperature-based selection
  const temperature = 0.5;
  const weights = top.map((c) => Math.exp(c.utility / temperature));
  const totalWeight = weights.reduce((s, w) => s + w, 0);
  let r = Math.random() * totalWeight;

  for (let i = 0; i < top.length; i++) {
    r -= weights[i];
    if (r <= 0) return top[i].zoneId;
  }

  return top[0].zoneId;
}

export function createAgent(
  id: number,
  persona: PersonaConfig,
  entranceId: string,
  tick: number
): Agent {
  return {
    id,
    persona: persona.type,
    currentZone: entranceId,
    targetZone: null,
    path: [],
    dwellRemaining: 2, // brief dwell at entrance
    fatigue: 0,
    zonesVisited: [entranceId],
    entryTick: tick,
    exitTick: null,
    redirectCount: 0,
    state: 'entering',
  };
}
