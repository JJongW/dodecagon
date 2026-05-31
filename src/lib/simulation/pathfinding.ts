import type { Edge, Zone } from './types';

export type AdjacencyMap = Map<string, { to: string; weight: number }[]>;

export function buildAdjacencyMap(edges: Edge[]): AdjacencyMap {
  const map: AdjacencyMap = new Map();

  for (const edge of edges) {
    if (!map.has(edge.fromZoneId)) map.set(edge.fromZoneId, []);
    if (!map.has(edge.toZoneId)) map.set(edge.toZoneId, []);
    map.get(edge.fromZoneId)!.push({ to: edge.toZoneId, weight: edge.distance });
    map.get(edge.toZoneId)!.push({ to: edge.fromZoneId, weight: edge.distance });
  }

  return map;
}

export function findShortestPath(
  from: string,
  to: string,
  adjacencyMap: AdjacencyMap
): string[] {
  if (from === to) return [from];

  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const visited = new Set<string>();
  const queue: { id: string; dist: number }[] = [];

  for (const key of adjacencyMap.keys()) {
    dist[key] = Infinity;
    prev[key] = null;
  }

  dist[from] = 0;
  queue.push({ id: from, dist: 0 });

  while (queue.length > 0) {
    // Simple priority queue (fine for ~25 nodes)
    queue.sort((a, b) => a.dist - b.dist);
    const current = queue.shift()!;

    if (visited.has(current.id)) continue;
    visited.add(current.id);

    if (current.id === to) break;

    const neighbors = adjacencyMap.get(current.id) || [];
    for (const neighbor of neighbors) {
      if (visited.has(neighbor.to)) continue;
      const newDist = dist[current.id] + neighbor.weight;
      if (newDist < dist[neighbor.to]) {
        dist[neighbor.to] = newDist;
        prev[neighbor.to] = current.id;
        queue.push({ id: neighbor.to, dist: newDist });
      }
    }
  }

  // Reconstruct path
  const path: string[] = [];
  let node: string | null = to;
  while (node !== null) {
    path.unshift(node);
    node = prev[node];
  }

  return path[0] === from ? path : [];
}

export function findNearestZoneByType(
  from: string,
  type: string,
  zones: Zone[],
  adjacencyMap: AdjacencyMap
): string | null {
  const targets = zones.filter((z) => z.type === type);
  let bestZone: string | null = null;
  let bestDist = Infinity;

  for (const target of targets) {
    const path = findShortestPath(from, target.id, adjacencyMap);
    if (path.length > 0) {
      const dist = path.length;
      if (dist < bestDist) {
        bestDist = dist;
        bestZone = target.id;
      }
    }
  }

  return bestZone;
}
