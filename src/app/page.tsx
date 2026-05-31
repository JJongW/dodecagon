'use client';

import { useEffect } from 'react';
import SimulationCanvas from '@/components/SimulationCanvas';
import ControlPanel from '@/components/ControlPanel';
import Dashboard from '@/components/Dashboard';
import TimelineControl from '@/components/TimelineControl';
import AgentInspector from '@/components/AgentInspector';
import ResultsModal from '@/components/ResultsModal';
import ZoneConfigPanel from '@/components/ZoneConfigPanel';
import { useSimulationStore } from '@/lib/store/simulationStore';
import { useUIStore } from '@/lib/store/uiStore';

export default function Home() {
  const isFinished = useSimulationStore((s) => s.isFinished);
  const setResultsModalOpen = useUIStore((s) => s.setResultsModalOpen);

  // Show results when simulation finishes
  useEffect(() => {
    if (isFinished) {
      setResultsModalOpen(true);
    }
  }, [isFinished, setResultsModalOpen]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;

      const state = useSimulationStore.getState();
      if (e.code === 'Space') {
        e.preventDefault();
        if (state.isRunning) {
          state.pauseSimulation();
        } else {
          if (!state.engine) {
            state.initSimulation(state.totalVisitors);
          }
          state.startSimulation();
        }
      } else if (e.code === 'KeyR' && !e.metaKey && !e.ctrlKey) {
        state.resetSimulation();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="h-screen flex flex-col bg-gray-950 text-white overflow-hidden">
      {/* Header */}
      <header className="h-14 flex items-center px-4 border-b border-gray-800 shrink-0">
        <ControlPanel />
      </header>

      {/* Main content */}
      <main className="flex-1 flex overflow-hidden">
        {/* Canvas area */}
        <div className="flex-1 relative">
          <SimulationCanvas />
          <TimelineControl />

          {/* Legend */}
          <div className="absolute top-3 left-3 bg-gray-900/80 backdrop-blur-sm rounded-lg p-2 space-y-1">
            <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">Legend</div>
            {[
              { label: 'Casual', color: '#94a3b8' },
              { label: 'Book Lover', color: '#3b82f6' },
              { label: 'Fandom', color: '#f43f5e' },
              { label: 'Coffee', color: '#f59e0b' },
              { label: 'Industry', color: '#10b981' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-[9px] text-gray-400">{item.label}</span>
              </div>
            ))}
            <div className="border-t border-gray-800 pt-1 mt-1">
              <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">
                Congestion
              </div>
              {[
                { label: '0-30%', color: 'rgba(59, 130, 246, 0.5)' },
                { label: '30-60%', color: 'rgba(34, 197, 94, 0.5)' },
                { label: '60-80%', color: 'rgba(234, 179, 8, 0.5)' },
                { label: '80-100%', color: 'rgba(239, 68, 68, 0.6)' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded" style={{ backgroundColor: item.color }} />
                  <span className="text-[9px] text-gray-400">{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Keyboard shortcuts hint */}
          <div className="absolute top-3 right-3 bg-gray-900/80 backdrop-blur-sm rounded-lg p-2">
            <div className="text-[9px] text-gray-500 space-y-0.5">
              <div>
                <kbd className="bg-gray-800 px-1 rounded text-gray-400">Space</kbd> Play/Pause
              </div>
              <div>
                <kbd className="bg-gray-800 px-1 rounded text-gray-400">R</kbd> Reset
              </div>
              <div>
                <kbd className="bg-gray-800 px-1 rounded text-gray-400">Scroll</kbd> Zoom
              </div>
              <div>
                <kbd className="bg-gray-800 px-1 rounded text-gray-400">Drag</kbd> Pan
              </div>
            </div>
          </div>
        </div>

        {/* Right sidebar */}
        <aside className="w-80 border-l border-gray-800 overflow-y-auto shrink-0">
          <Dashboard />
          <AgentInspector />
          <div className="p-4">
            <ZoneConfigPanel />
            {isFinished && (
              <button
                onClick={() => setResultsModalOpen(true)}
                className="mt-2 w-full px-3 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-lg text-sm font-medium transition-colors"
              >
                View Results
              </button>
            )}
          </div>
        </aside>
      </main>

      {/* Results modal */}
      <ResultsModal />
    </div>
  );
}
