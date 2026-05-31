import { create } from 'zustand';
import type {
  CongestionData,
  Intervention,
  SimulationStats,
  TickSnapshot,
  VisibleAgent,
  Zone,
  Agent,
} from '../simulation/types';
import { SimulationEngine } from '../simulation/engine';
import { TOTAL_TICKS } from '../utils/time';

interface SimulationState {
  // Engine reference
  engine: SimulationEngine | null;
  timerId: ReturnType<typeof setTimeout> | null;

  // Simulation state
  isRunning: boolean;
  isFinished: boolean;
  currentTick: number;
  simTime: string;
  totalVisitors: number;
  activeAgents: number;
  totalProcessed: number;
  aiEnabled: boolean;
  speedMultiplier: number;

  // Per-tick data
  zoneCongestion: Record<string, CongestionData>;
  zoneOccupancy: Record<string, number>;
  visibleAgents: VisibleAgent[];
  recentInterventions: Intervention[];
  allInterventions: Intervention[];

  // Stats
  stats: SimulationStats;

  // Actions
  initSimulation: (totalVisitors: number) => void;
  startSimulation: () => void;
  pauseSimulation: () => void;
  resetSimulation: () => void;
  setSpeed: (multiplier: number) => void;
  toggleAI: () => void;
  setTotalVisitors: (count: number) => void;
  updateZone: (zoneId: string, updates: Partial<Zone>) => void;
  getAgentById: (id: number) => Agent | undefined;
}

export const useSimulationStore = create<SimulationState>((set, get) => ({
  engine: null,
  timerId: null,
  isRunning: false,
  isFinished: false,
  currentTick: 0,
  simTime: '10:00 AM',
  totalVisitors: 100000,
  activeAgents: 0,
  totalProcessed: 0,
  aiEnabled: false,
  speedMultiplier: 1,
  zoneCongestion: {},
  zoneOccupancy: {},
  visibleAgents: [],
  recentInterventions: [],
  allInterventions: [],
  stats: {
    totalRedirects: 0,
    totalVisitorsProcessed: 0,
    peakOccupancy: 0,
    peakCongestionZone: '',
    peakCongestionScore: 0,
    avgCongestion: 0,
    zoneVisitCounts: {},
    hourlyCongestion: [],
  },

  initSimulation: (totalVisitors: number) => {
    const engine = new SimulationEngine();
    engine.init({
      totalVisitors,
      aiEnabled: get().aiEnabled,
      speedMultiplier: get().speedMultiplier,
    });
    set({
      engine,
      totalVisitors,
      isFinished: false,
      currentTick: 0,
      simTime: '10:00 AM',
      activeAgents: 0,
      totalProcessed: 0,
      zoneCongestion: {},
      zoneOccupancy: {},
      visibleAgents: [],
      recentInterventions: [],
      allInterventions: [],
      stats: engine.stats,
    });
  },

  startSimulation: () => {
    const state = get();
    if (state.isRunning) return;

    let engine = state.engine;
    if (!engine) {
      engine = new SimulationEngine();
      engine.init({
        totalVisitors: state.totalVisitors,
        aiEnabled: state.aiEnabled,
        speedMultiplier: state.speedMultiplier,
      });
      set({ engine });
    }

    engine.isRunning = true;
    engine.aiEnabled = state.aiEnabled;
    set({ isRunning: true });

    const runLoop = () => {
      const currentState = get();
      if (!currentState.isRunning || !currentState.engine) return;

      const eng = currentState.engine;
      if (eng.currentTick >= TOTAL_TICKS) {
        set({ isRunning: false, isFinished: true });
        return;
      }

      const snapshot = eng.tick();
      applySnapshot(snapshot, set, get);

      const interval = 1000 / currentState.speedMultiplier;
      const tid = setTimeout(runLoop, interval);
      set({ timerId: tid });
    };

    runLoop();
  },

  pauseSimulation: () => {
    const state = get();
    if (state.timerId) clearTimeout(state.timerId);
    if (state.engine) state.engine.isRunning = false;
    set({ isRunning: false, timerId: null });
  },

  resetSimulation: () => {
    const state = get();
    if (state.timerId) clearTimeout(state.timerId);
    const engine = new SimulationEngine();
    engine.init({
      totalVisitors: state.totalVisitors,
      aiEnabled: state.aiEnabled,
      speedMultiplier: state.speedMultiplier,
    });
    set({
      engine,
      isRunning: false,
      isFinished: false,
      currentTick: 0,
      simTime: '10:00 AM',
      activeAgents: 0,
      totalProcessed: 0,
      timerId: null,
      zoneCongestion: {},
      zoneOccupancy: {},
      visibleAgents: [],
      recentInterventions: [],
      allInterventions: [],
      stats: engine.stats,
    });
  },

  setSpeed: (multiplier: number) => {
    const state = get();
    set({ speedMultiplier: multiplier });
    if (state.engine) state.engine.speedMultiplier = multiplier;
    // Restart loop if running
    if (state.isRunning) {
      state.pauseSimulation();
      setTimeout(() => get().startSimulation(), 50);
    }
  },

  toggleAI: () => {
    const state = get();
    const newValue = !state.aiEnabled;
    set({ aiEnabled: newValue });
    if (state.engine) state.engine.aiEnabled = newValue;
  },

  setTotalVisitors: (count: number) => {
    set({ totalVisitors: count });
  },

  updateZone: (zoneId: string, updates: Partial<Zone>) => {
    const state = get();
    if (state.engine) {
      state.engine.updateZone(zoneId, updates);
    }
  },

  getAgentById: (id: number) => {
    const state = get();
    return state.engine?.getAgentById(id);
  },
}));

function applySnapshot(
  snapshot: TickSnapshot,
  set: (partial: Partial<SimulationState>) => void,
  get: () => SimulationState
) {
  const existing = get().allInterventions;
  set({
    currentTick: snapshot.tick,
    simTime: snapshot.simTime,
    activeAgents: snapshot.activeAgents,
    totalProcessed: snapshot.totalProcessed,
    zoneCongestion: snapshot.zoneCongestion,
    zoneOccupancy: snapshot.zoneOccupancy,
    visibleAgents: snapshot.visibleAgents,
    recentInterventions: snapshot.interventions,
    allInterventions: [...existing, ...snapshot.interventions],
    stats: snapshot.stats,
  });
}
