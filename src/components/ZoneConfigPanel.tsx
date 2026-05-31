'use client';

import { useState } from 'react';
import { useSimulationStore } from '@/lib/store/simulationStore';
import zonesData from '@/lib/data/zones.json';
import type { Zone } from '@/lib/simulation/types';

const zones = zonesData as Zone[];
const configurableZones = zones.filter(
  (z) => z.type !== 'entrance' && z.type !== 'exit' && z.type !== 'corridor'
);

export default function ZoneConfigPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const updateZone = useSimulationStore((s) => s.updateZone);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="text-[10px] text-gray-500 hover:text-gray-300 px-2 py-1 border border-gray-800 rounded transition-colors"
      >
        Zone Config
      </button>
    );
  }

  return (
    <div className="border-t border-gray-800 p-4 space-y-3">
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-bold text-gray-300">Zone Configuration</h3>
        <button
          onClick={() => setIsOpen(false)}
          className="text-gray-500 hover:text-white text-xs"
        >
          Close
        </button>
      </div>

      <div className="space-y-2 max-h-60 overflow-y-auto">
        {configurableZones.map((zone) => (
          <ZoneRow key={zone.id} zone={zone} onUpdate={updateZone} />
        ))}
      </div>
    </div>
  );
}

function ZoneRow({
  zone,
  onUpdate,
}: {
  zone: Zone;
  onUpdate: (id: string, updates: Partial<Zone>) => void;
}) {
  const [attraction, setAttraction] = useState(zone.attractionScore);
  const [capacity, setCapacity] = useState(zone.capacity);

  const handleAttractionChange = (value: number) => {
    setAttraction(value);
    onUpdate(zone.id, { attractionScore: value });
  };

  const handleCapacityChange = (value: number) => {
    setCapacity(value);
    onUpdate(zone.id, { capacity: value });
  };

  return (
    <div className="bg-gray-800/30 rounded p-2">
      <div className="text-xs text-gray-300 font-medium mb-1 truncate">{zone.name}</div>
      <div className="flex gap-3">
        <div className="flex-1">
          <label className="text-[9px] text-gray-500 uppercase">Attraction</label>
          <input
            type="range"
            min={0}
            max={10}
            step={0.5}
            value={attraction}
            onChange={(e) => handleAttractionChange(Number(e.target.value))}
            className="w-full h-1 accent-blue-500"
          />
          <span className="text-[10px] text-gray-400 font-mono">{attraction.toFixed(1)}</span>
        </div>
        <div className="flex-1">
          <label className="text-[9px] text-gray-500 uppercase">Capacity</label>
          <input
            type="number"
            value={capacity}
            onChange={(e) => handleCapacityChange(Number(e.target.value))}
            className="w-full bg-gray-900 border border-gray-700 rounded px-1 py-0.5 text-[10px] text-gray-300"
          />
        </div>
      </div>
    </div>
  );
}
