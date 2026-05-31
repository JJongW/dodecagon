import type { SimulationStats, Intervention } from '../simulation/types';

interface ExportData {
  stats: SimulationStats;
  interventions: Intervention[];
  totalVisitors: number;
  aiEnabled: boolean;
}

export function exportToJSON(data: ExportData): string {
  return JSON.stringify(data, null, 2);
}

export function exportToCSV(data: ExportData): string {
  const lines: string[] = [];

  // Summary
  lines.push('Simulation Summary');
  lines.push(`Total Visitors,${data.totalVisitors}`);
  lines.push(`AI Enabled,${data.aiEnabled}`);
  lines.push(`Peak Occupancy,${data.stats.peakOccupancy}`);
  lines.push(`Peak Congestion Zone,${data.stats.peakCongestionZone}`);
  lines.push(`Peak Congestion Score,${data.stats.peakCongestionScore.toFixed(3)}`);
  lines.push(`Average Congestion,${data.stats.avgCongestion.toFixed(3)}`);
  lines.push(`Total AI Redirects,${data.stats.totalRedirects}`);
  lines.push('');

  // Zone visits
  lines.push('Zone Visit Counts');
  lines.push('Zone,Count');
  for (const [zone, count] of Object.entries(data.stats.zoneVisitCounts)) {
    lines.push(`${zone},${count}`);
  }
  lines.push('');

  // Hourly congestion
  lines.push('Hourly Congestion');
  lines.push('Tick,Avg Congestion,Max Congestion');
  for (const entry of data.stats.hourlyCongestion) {
    lines.push(`${entry.tick},${entry.avgCongestion.toFixed(3)},${entry.maxCongestion.toFixed(3)}`);
  }

  return lines.join('\n');
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
