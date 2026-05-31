import type { Agent, CongestionData, Intervention, Zone } from './types';
import type { AdjacencyMap } from './pathfinding';
import { findShortestPath } from './pathfinding';

export function applyAIIntervention(
  agents: Agent[],
  congestionMap: Record<string, CongestionData>,
  adjacencyMap: AdjacencyMap,
  zones: Zone[],
  tick: number
): { interventions: Intervention[]; aiDiscounts: Record<string, number> } {
  const interventions: Intervention[] = [];
  const aiDiscounts: Record<string, number> = {};

  // Identify congested zones
  const congestedZones = Object.values(congestionMap).filter(
    (c) => c.level === 'critical' || c.score > 0.8
  );

  // Apply discount to congested zones for future decisions
  for (const cz of congestedZones) {
    aiDiscounts[cz.zoneId] = 0.3;
  }

  // Find agents targeting congested zones and redirect some
  for (const cz of congestedZones) {
    const targetingAgents = agents.filter(
      (a) =>
        a.state === 'moving' &&
        a.targetZone === cz.zoneId &&
        a.redirectCount < 2 // don't redirect too many times
    );

    // Only redirect up to 30% of affected agents
    const maxRedirects = Math.ceil(targetingAgents.length * 0.3);
    let redirected = 0;

    const congestedZone = zones.find((z) => z.id === cz.zoneId);
    if (!congestedZone) continue;

    // Find alternative zones with similar tags
    const alternatives = zones.filter((z) => {
      if (z.id === cz.zoneId) return false;
      if (z.type === 'entrance' || z.type === 'exit' || z.type === 'corridor') return false;
      const congestion = congestionMap[z.id];
      if (!congestion || congestion.score > 0.6) return false;
      // Check tag overlap
      const overlap = z.tags.filter((t) => congestedZone.tags.includes(t)).length;
      return overlap > 0;
    });

    if (alternatives.length === 0) continue;

    for (const agent of targetingAgents) {
      if (redirected >= maxRedirects) break;

      // Pick best alternative (lowest congestion)
      const bestAlt = alternatives.reduce((best, alt) => {
        const altScore = congestionMap[alt.id]?.score ?? 0;
        const bestScore = congestionMap[best.id]?.score ?? 0;
        return altScore < bestScore ? alt : best;
      });

      // Re-route agent
      const newPath = findShortestPath(agent.currentZone, bestAlt.id, adjacencyMap);
      if (newPath.length > 1) {
        const oldTarget = agent.targetZone!;
        agent.targetZone = bestAlt.id;
        agent.path = newPath.slice(1);
        agent.redirectCount++;
        redirected++;

        interventions.push({
          tick,
          agentId: agent.id,
          fromZone: oldTarget,
          toZone: bestAlt.id,
          reason: `${congestedZone.name} is crowded. Redirected to ${bestAlt.name}.`,
        });
      }
    }
  }

  return { interventions, aiDiscounts };
}
