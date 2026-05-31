import { create } from 'zustand';

interface UIState {
  selectedAgentId: number | null;
  hoveredZoneId: string | null;
  showHeatmap: boolean;
  showLabels: boolean;
  showEdges: boolean;
  inspectorOpen: boolean;
  resultsModalOpen: boolean;

  selectAgent: (id: number | null) => void;
  hoverZone: (id: string | null) => void;
  toggleHeatmap: () => void;
  toggleLabels: () => void;
  toggleEdges: () => void;
  setInspectorOpen: (open: boolean) => void;
  setResultsModalOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  selectedAgentId: null,
  hoveredZoneId: null,
  showHeatmap: true,
  showLabels: true,
  showEdges: false,
  inspectorOpen: false,
  resultsModalOpen: false,

  selectAgent: (id) => set({ selectedAgentId: id, inspectorOpen: id !== null }),
  hoverZone: (id) => set({ hoveredZoneId: id }),
  toggleHeatmap: () => set((s) => ({ showHeatmap: !s.showHeatmap })),
  toggleLabels: () => set((s) => ({ showLabels: !s.showLabels })),
  toggleEdges: () => set((s) => ({ showEdges: !s.showEdges })),
  setInspectorOpen: (open) => set({ inspectorOpen: open }),
  setResultsModalOpen: (open) => set({ resultsModalOpen: open }),
}));
