'use client';

import { useSimulationStore } from '@/lib/store/simulationStore';
import { getCongestionHexColor } from '@/lib/simulation/congestion';
import zonesData from '@/lib/data/zones.json';
import type { Zone } from '@/lib/simulation/types';

const zones = zonesData as Zone[];
const zoneNameMap = new Map(zones.map((z) => [z.id, z.name]));

export default function Dashboard() {
  const activeAgents = useSimulationStore((s) => s.activeAgents);
  const totalProcessed = useSimulationStore((s) => s.totalProcessed);
  const totalVisitors = useSimulationStore((s) => s.totalVisitors);
  const stats = useSimulationStore((s) => s.stats);
  const zoneCongestion = useSimulationStore((s) => s.zoneCongestion);
  const aiEnabled = useSimulationStore((s) => s.aiEnabled);
  const recentInterventions = useSimulationStore((s) => s.recentInterventions);

  // Top 5 crowded zones
  const sortedZones = Object.values(zoneCongestion)
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // Average congestion
  const congestionValues = Object.values(zoneCongestion);
  const avgCongestion =
    congestionValues.length > 0
      ? congestionValues.reduce((s, c) => s + c.score, 0) / congestionValues.length
      : 0;

  const maxCongestion =
    congestionValues.length > 0 ? Math.max(...congestionValues.map((c) => c.score)) : 0;

  return (
    <div className="p-4 space-y-4">
      <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wider">Dashboard</h2>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-2">
        <StatCard label="Active" value={activeAgents.toLocaleString()} color="text-emerald-400" />
        <StatCard
          label="Processed"
          value={`${totalProcessed.toLocaleString()} / ${(totalVisitors / 1000).toFixed(0)}K`}
          color="text-blue-400"
        />
        <StatCard label="Avg Congestion" value={avgCongestion.toFixed(2)} color={congestionTextColor(avgCongestion)} />
        <StatCard label="Max Congestion" value={maxCongestion.toFixed(2)} color={congestionTextColor(maxCongestion)} />
        <StatCard label="Peak Occupancy" value={stats.peakOccupancy.toLocaleString()} color="text-purple-400" />
        <StatCard label="AI Redirects" value={stats.totalRedirects.toLocaleString()} color="text-violet-400" />
      </div>

      {/* Top crowded zones */}
      <div>
        <h3 className="text-xs font-semibold text-gray-400 mb-2 uppercase">Top Crowded Zones</h3>
        <div className="space-y-1.5">
          {sortedZones.map((c, i) => (
            <div key={c.zoneId} className="flex items-center gap-2">
              <span className="text-xs text-gray-500 w-4">{i + 1}</span>
              <div className="flex-1 flex items-center gap-2">
                <div className="flex-1">
                  <div className="text-xs text-gray-300 truncate">
                    {zoneNameMap.get(c.zoneId) || c.zoneId}
                  </div>
                  <div className="w-full bg-gray-800 rounded-full h-1.5 mt-0.5">
                    <div
                      className="h-1.5 rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(c.score * 100, 100)}%`,
                        backgroundColor: getCongestionHexColor(c.score),
                      }}
                    />
                  </div>
                </div>
                <span className="text-xs font-mono" style={{ color: getCongestionHexColor(c.score) }}>
                  {(c.score * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          ))}
          {sortedZones.length === 0 && (
            <p className="text-xs text-gray-600 italic">No congestion data yet</p>
          )}
        </div>
      </div>

      {/* AI Interventions */}
      {aiEnabled && (
        <div>
          <h3 className="text-xs font-semibold text-gray-400 mb-2 uppercase">
            Recent AI Interventions
          </h3>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {recentInterventions.slice(-5).map((iv, i) => (
              <div key={i} className="text-xs text-gray-400 bg-gray-800/50 px-2 py-1 rounded">
                {iv.reason}
              </div>
            ))}
            {recentInterventions.length === 0 && (
              <p className="text-xs text-gray-600 italic">No interventions yet</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-gray-800/50 rounded-lg p-2.5">
      <div className="text-[10px] text-gray-500 uppercase tracking-wider">{label}</div>
      <div className={`text-lg font-bold font-mono ${color}`}>{value}</div>
    </div>
  );
}

function congestionTextColor(score: number): string {
  if (score < 0.3) return 'text-blue-400';
  if (score < 0.6) return 'text-green-400';
  if (score < 0.8) return 'text-yellow-400';
  return 'text-red-400';
}
