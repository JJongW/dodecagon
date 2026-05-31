'use client';

import { useSimulationStore } from '@/lib/store/simulationStore';
import { TOTAL_TICKS, tickToTime } from '@/lib/utils/time';

export default function TimelineControl() {
  const currentTick = useSimulationStore((s) => s.currentTick);
  const progress = (currentTick / TOTAL_TICKS) * 100;

  // Hour markers
  const hourMarkers = [];
  for (let tick = 0; tick <= TOTAL_TICKS; tick += 12) {
    hourMarkers.push({
      tick,
      label: tickToTime(tick),
      position: (tick / TOTAL_TICKS) * 100,
    });
  }

  return (
    <div className="absolute bottom-0 left-0 right-0 bg-gray-900/90 backdrop-blur-sm border-t border-gray-800 px-4 py-3">
      <div className="relative">
        {/* Progress bar */}
        <div className="w-full bg-gray-800 rounded-full h-2">
          <div
            className="h-2 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Hour markers */}
        <div className="relative mt-1">
          {hourMarkers.map((marker) => (
            <div
              key={marker.tick}
              className="absolute transform -translate-x-1/2"
              style={{ left: `${marker.position}%` }}
            >
              <div className="w-px h-2 bg-gray-600 mx-auto" />
              <span className="text-[9px] text-gray-500 whitespace-nowrap">{marker.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
