'use client';

import { useUIStore } from '@/lib/store/uiStore';
import { useSimulationStore } from '@/lib/store/simulationStore';
import { exportToCSV, exportToJSON, downloadFile } from '@/lib/utils/export';
import { getCongestionHexColor } from '@/lib/simulation/congestion';
import { tickToTime } from '@/lib/utils/time';
import zonesData from '@/lib/data/zones.json';
import type { Zone } from '@/lib/simulation/types';

const zones = zonesData as Zone[];
const zoneNameMap = new Map(zones.map((z) => [z.id, z.name]));

export default function ResultsModal() {
  const isOpen = useUIStore((s) => s.resultsModalOpen);
  const setOpen = useUIStore((s) => s.setResultsModalOpen);
  const stats = useSimulationStore((s) => s.stats);
  const totalVisitors = useSimulationStore((s) => s.totalVisitors);
  const aiEnabled = useSimulationStore((s) => s.aiEnabled);
  const allInterventions = useSimulationStore((s) => s.allInterventions);

  if (!isOpen) return null;

  const handleExportCSV = () => {
    const csv = exportToCSV({ stats, interventions: allInterventions, totalVisitors, aiEnabled });
    downloadFile(csv, 'simulation-results.csv', 'text/csv');
  };

  const handleExportJSON = () => {
    const json = exportToJSON({
      stats,
      interventions: allInterventions,
      totalVisitors,
      aiEnabled,
    });
    downloadFile(json, 'simulation-results.json', 'application/json');
  };

  // Top visited zones
  const topZones = Object.entries(stats.zoneVisitCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
        <div className="p-6 space-y-5">
          {/* Header */}
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold text-white">Simulation Results</h2>
            <button
              onClick={() => setOpen(false)}
              className="text-gray-400 hover:text-white transition-colors"
            >
              Close
            </button>
          </div>

          {/* Summary stats */}
          <div className="grid grid-cols-3 gap-3">
            <ResultStat label="Total Visitors" value={totalVisitors.toLocaleString()} />
            <ResultStat label="Peak Occupancy" value={stats.peakOccupancy.toLocaleString()} />
            <ResultStat label="AI Redirects" value={stats.totalRedirects.toLocaleString()} />
            <ResultStat
              label="Peak Congestion"
              value={`${(stats.peakCongestionScore * 100).toFixed(0)}%`}
            />
            <ResultStat
              label="Peak Zone"
              value={zoneNameMap.get(stats.peakCongestionZone) || stats.peakCongestionZone || 'N/A'}
            />
            <ResultStat
              label="AI Mode"
              value={aiEnabled ? 'ON' : 'OFF'}
            />
          </div>

          {/* Top visited zones */}
          <div>
            <h3 className="text-sm font-semibold text-gray-400 mb-2">Top Visited Zones</h3>
            <div className="space-y-1.5">
              {topZones.map(([zoneId, count], i) => (
                <div key={zoneId} className="flex items-center gap-2 text-xs">
                  <span className="text-gray-500 w-5">{i + 1}.</span>
                  <span className="text-gray-300 flex-1">
                    {zoneNameMap.get(zoneId) || zoneId}
                  </span>
                  <span className="text-gray-400 font-mono">{count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Hourly congestion */}
          {stats.hourlyCongestion.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-gray-400 mb-2">Hourly Congestion</h3>
              <div className="space-y-1">
                {stats.hourlyCongestion.map((entry) => (
                  <div key={entry.tick} className="flex items-center gap-2 text-xs">
                    <span className="text-gray-500 w-16 font-mono">{tickToTime(entry.tick)}</span>
                    <div className="flex-1 bg-gray-800 rounded-full h-2">
                      <div
                        className="h-2 rounded-full"
                        style={{
                          width: `${Math.min(entry.maxCongestion * 100, 100)}%`,
                          backgroundColor: getCongestionHexColor(entry.maxCongestion),
                        }}
                      />
                    </div>
                    <span className="text-gray-400 font-mono w-10">
                      {(entry.maxCongestion * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Export buttons */}
          <div className="flex gap-2 pt-2 border-t border-gray-800">
            <button
              onClick={handleExportCSV}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors"
            >
              Export CSV
            </button>
            <button
              onClick={handleExportJSON}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors"
            >
              Export JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-gray-800/50 rounded-lg p-3">
      <div className="text-[10px] text-gray-500 uppercase tracking-wider">{label}</div>
      <div className="text-sm font-bold text-white mt-0.5">{value}</div>
    </div>
  );
}
