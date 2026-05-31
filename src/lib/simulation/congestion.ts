import type { CongestionData, Zone } from './types';

export function calculateCongestion(
  zoneCounts: Record<string, number>,
  zones: Zone[]
): Record<string, CongestionData> {
  const result: Record<string, CongestionData> = {};

  for (const zone of zones) {
    const occupancy = zoneCounts[zone.id] || 0;
    const score = Math.min(occupancy / zone.capacity, 1.5); // can exceed 1.0
    const clampedScore = Math.min(score, 1.0);

    let level: CongestionData['level'];
    if (clampedScore < 0.3) level = 'low';
    else if (clampedScore < 0.6) level = 'moderate';
    else if (clampedScore < 0.8) level = 'high';
    else level = 'critical';

    result[zone.id] = {
      zoneId: zone.id,
      occupancy,
      capacity: zone.capacity,
      score: clampedScore,
      level,
    };
  }

  return result;
}

export function getCongestionColor(score: number): string {
  if (score < 0.3) return 'rgba(59, 130, 246, 0.3)'; // blue
  if (score < 0.6) return 'rgba(34, 197, 94, 0.4)'; // green
  if (score < 0.8) return 'rgba(234, 179, 8, 0.5)'; // yellow
  return 'rgba(239, 68, 68, 0.6)'; // red
}

export function getCongestionHexColor(score: number): string {
  if (score < 0.3) return '#3b82f6';
  if (score < 0.6) return '#22c55e';
  if (score < 0.8) return '#eab308';
  return '#ef4444';
}
