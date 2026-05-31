'use client';

import { useUIStore } from '@/lib/store/uiStore';
import { useSimulationStore } from '@/lib/store/simulationStore';
import personasData from '@/lib/data/personas.json';
import zonesData from '@/lib/data/zones.json';
import type { PersonaConfig, Zone } from '@/lib/simulation/types';

const personas = personasData as PersonaConfig[];
const zones = zonesData as Zone[];
const zoneNameMap = new Map(zones.map((z) => [z.id, z.name]));
const personaMap = new Map(personas.map((p) => [p.type, p]));

export default function AgentInspector() {
  const selectedAgentId = useUIStore((s) => s.selectedAgentId);
  const inspectorOpen = useUIStore((s) => s.inspectorOpen);
  const selectAgent = useUIStore((s) => s.selectAgent);
  const getAgentById = useSimulationStore((s) => s.getAgentById);

  if (!inspectorOpen || selectedAgentId === null) return null;

  const agent = getAgentById(selectedAgentId);
  if (!agent) {
    return (
      <div className="border-t border-gray-800 p-4">
        <div className="flex justify-between items-center mb-2">
          <h3 className="text-sm font-bold text-gray-300">Agent Inspector</h3>
          <button onClick={() => selectAgent(null)} className="text-gray-500 hover:text-white text-xs">
            Close
          </button>
        </div>
        <p className="text-xs text-gray-500">Agent not found</p>
      </div>
    );
  }

  const persona = personaMap.get(agent.persona);

  return (
    <div className="border-t border-gray-800 p-4 space-y-3">
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-bold text-gray-300">Agent Inspector</h3>
        <button
          onClick={() => selectAgent(null)}
          className="text-gray-500 hover:text-white text-xs"
        >
          Close
        </button>
      </div>

      {/* Agent header */}
      <div className="flex items-center gap-2">
        <div
          className="w-3 h-3 rounded-full"
          style={{ backgroundColor: persona?.color || '#94a3b8' }}
        />
        <span className="text-sm font-bold text-white">Agent #{agent.id}</span>
        <span className="text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-400">
          {persona?.label || agent.persona}
        </span>
      </div>

      {/* Details */}
      <div className="space-y-1.5">
        <InfoRow label="State" value={agent.state} />
        <InfoRow
          label="Current Zone"
          value={zoneNameMap.get(agent.currentZone) || agent.currentZone}
        />
        <InfoRow
          label="Target"
          value={
            agent.targetZone
              ? zoneNameMap.get(agent.targetZone) || agent.targetZone
              : 'None'
          }
        />
        <InfoRow label="Fatigue" value={agent.fatigue.toFixed(2)} />
        <InfoRow label="Redirects" value={String(agent.redirectCount)} />
      </div>

      {/* Visited zones */}
      <div>
        <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
          Visited ({agent.zonesVisited.length})
        </div>
        <div className="flex flex-wrap gap-1">
          {agent.zonesVisited.map((zId) => (
            <span
              key={zId}
              className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400"
            >
              {zoneNameMap.get(zId) || zId}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-xs">
      <span className="text-gray-500">{label}</span>
      <span className="text-gray-300 font-mono">{value}</span>
    </div>
  );
}
