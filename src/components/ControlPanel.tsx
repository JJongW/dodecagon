'use client';

import { useSimulationStore } from '@/lib/store/simulationStore';
import { useUIStore } from '@/lib/store/uiStore';

const VISITOR_OPTIONS = [10000, 50000, 100000, 200000];
const SPEED_OPTIONS = [1, 2, 5, 10];

export default function ControlPanel() {
  const isRunning = useSimulationStore((s) => s.isRunning);
  const isFinished = useSimulationStore((s) => s.isFinished);
  const simTime = useSimulationStore((s) => s.simTime);
  const activeAgents = useSimulationStore((s) => s.activeAgents);
  const totalVisitors = useSimulationStore((s) => s.totalVisitors);
  const aiEnabled = useSimulationStore((s) => s.aiEnabled);
  const speedMultiplier = useSimulationStore((s) => s.speedMultiplier);

  const startSimulation = useSimulationStore((s) => s.startSimulation);
  const pauseSimulation = useSimulationStore((s) => s.pauseSimulation);
  const resetSimulation = useSimulationStore((s) => s.resetSimulation);
  const initSimulation = useSimulationStore((s) => s.initSimulation);
  const setSpeed = useSimulationStore((s) => s.setSpeed);
  const toggleAI = useSimulationStore((s) => s.toggleAI);
  const setTotalVisitors = useSimulationStore((s) => s.setTotalVisitors);

  const showHeatmap = useUIStore((s) => s.showHeatmap);
  const showLabels = useUIStore((s) => s.showLabels);
  const showEdges = useUIStore((s) => s.showEdges);
  const toggleHeatmap = useUIStore((s) => s.toggleHeatmap);
  const toggleLabels = useUIStore((s) => s.toggleLabels);
  const toggleEdges = useUIStore((s) => s.toggleEdges);

  const handleStart = () => {
    if (!useSimulationStore.getState().engine) {
      initSimulation(totalVisitors);
    }
    startSimulation();
  };

  const handleVisitorChange = (count: number) => {
    setTotalVisitors(count);
    initSimulation(count);
  };

  return (
    <div className="flex items-center gap-3 w-full text-sm">
      {/* Simulation time */}
      <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 rounded-lg">
        <span className="text-gray-400 text-xs">TIME</span>
        <span className="font-mono font-bold text-white">{simTime}</span>
      </div>

      {/* Active visitors */}
      <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 rounded-lg">
        <span className="text-gray-400 text-xs">ACTIVE</span>
        <span className="font-mono font-bold text-emerald-400">
          {activeAgents.toLocaleString()}
        </span>
      </div>

      {/* Playback controls */}
      <div className="flex items-center gap-1">
        {!isRunning ? (
          <button
            onClick={handleStart}
            disabled={isFinished}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg font-medium transition-colors"
          >
            {isFinished ? 'Done' : 'Start'}
          </button>
        ) : (
          <button
            onClick={pauseSimulation}
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-medium transition-colors"
          >
            Pause
          </button>
        )}
        <button
          onClick={resetSimulation}
          className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors"
        >
          Reset
        </button>
      </div>

      {/* Speed */}
      <div className="flex items-center gap-1 px-2 py-1 bg-gray-800 rounded-lg">
        {SPEED_OPTIONS.map((speed) => (
          <button
            key={speed}
            onClick={() => setSpeed(speed)}
            className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
              speedMultiplier === speed
                ? 'bg-blue-600 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            {speed}x
          </button>
        ))}
      </div>

      {/* Visitors */}
      <select
        value={totalVisitors}
        onChange={(e) => handleVisitorChange(Number(e.target.value))}
        disabled={isRunning}
        className="px-2 py-1.5 bg-gray-800 border border-gray-700 text-white rounded-lg text-xs disabled:opacity-50"
      >
        {VISITOR_OPTIONS.map((v) => (
          <option key={v} value={v}>
            {(v / 1000).toFixed(0)}K visitors
          </option>
        ))}
      </select>

      {/* AI Toggle */}
      <button
        onClick={toggleAI}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-medium text-xs transition-colors ${
          aiEnabled
            ? 'bg-violet-600 text-white'
            : 'bg-gray-800 text-gray-400 border border-gray-700'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${aiEnabled ? 'bg-green-400' : 'bg-gray-600'}`}
        />
        AI {aiEnabled ? 'ON' : 'OFF'}
      </button>

      {/* View toggles */}
      <div className="flex items-center gap-1 ml-auto">
        <button
          onClick={toggleHeatmap}
          className={`px-2 py-1 rounded text-xs transition-colors ${
            showHeatmap ? 'bg-orange-600/30 text-orange-400' : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          Heatmap
        </button>
        <button
          onClick={toggleLabels}
          className={`px-2 py-1 rounded text-xs transition-colors ${
            showLabels ? 'bg-blue-600/30 text-blue-400' : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          Labels
        </button>
        <button
          onClick={toggleEdges}
          className={`px-2 py-1 rounded text-xs transition-colors ${
            showEdges ? 'bg-purple-600/30 text-purple-400' : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          Edges
        </button>
      </div>
    </div>
  );
}
