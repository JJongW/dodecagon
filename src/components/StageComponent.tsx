'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { Stage, Layer, Rect, Text, Line, Circle, Group } from 'react-konva';
import { useSimulationStore } from '@/lib/store/simulationStore';
import { useUIStore } from '@/lib/store/uiStore';
import zonesData from '@/lib/data/zones.json';
import edgesData from '@/lib/data/edges.json';
import personasData from '@/lib/data/personas.json';
import { getCongestionColor } from '@/lib/simulation/congestion';
import type { Zone, Edge, PersonaConfig } from '@/lib/simulation/types';

const zones = zonesData as Zone[];
const edges = edgesData as Edge[];
const personas = personasData as PersonaConfig[];

const CANVAS_W = 1200;
const CANVAS_H = 800;

const ZONE_COLORS: Record<string, string> = {
  entrance: '#22c55e',
  exit: '#ef4444',
  booth: '#3b82f6',
  hall: '#6366f1',
  lounge: '#a78bfa',
  food_court: '#f59e0b',
  restroom: '#6b7280',
  stage: '#ec4899',
  corridor: '#374151',
};

export default function StageComponent() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: CANVAS_W, height: CANVAS_H });
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  const visibleAgents = useSimulationStore((s) => s.visibleAgents);
  const zoneCongestion = useSimulationStore((s) => s.zoneCongestion);
  const showHeatmap = useUIStore((s) => s.showHeatmap);
  const showLabels = useUIStore((s) => s.showLabels);
  const showEdges = useUIStore((s) => s.showEdges);
  const hoveredZoneId = useUIStore((s) => s.hoveredZoneId);
  const hoverZone = useUIStore((s) => s.hoverZone);
  const selectAgent = useUIStore((s) => s.selectAgent);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        setDimensions({ width, height });
        setScale(Math.min(width / CANVAS_W, height / CANVAS_H));
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleWheel = useCallback(
    (e: any) => {
      e.evt.preventDefault();
      const scaleBy = 1.05;
      const stage = e.target.getStage();
      const pointer = stage?.getPointerPosition();
      if (!pointer) return;

      const newScale = e.evt.deltaY > 0 ? scale / scaleBy : scale * scaleBy;
      const clampedScale = Math.max(0.3, Math.min(3, newScale));

      const mousePointTo = {
        x: (pointer.x - position.x) / scale,
        y: (pointer.y - position.y) / scale,
      };

      setScale(clampedScale);
      setPosition({
        x: pointer.x - mousePointTo.x * clampedScale,
        y: pointer.y - mousePointTo.y * clampedScale,
      });
    },
    [scale, position]
  );

  const personaColorMap = new Map(personas.map((p) => [p.type, p.color]));
  const zoneMap = new Map(zones.map((z) => [z.id, z]));

  return (
    <div ref={containerRef} className="w-full h-full bg-gray-950">
      <Stage
        width={dimensions.width}
        height={dimensions.height}
        scaleX={scale}
        scaleY={scale}
        x={position.x}
        y={position.y}
        draggable
        onWheel={handleWheel}
        onDragEnd={(e) => {
          setPosition({ x: e.target.x(), y: e.target.y() });
        }}
      >
        {/* Background */}
        <Layer>
          <Rect x={0} y={0} width={CANVAS_W} height={CANVAS_H} fill="#0f172a" />
        </Layer>

        {/* Edges */}
        {showEdges && (
          <Layer>
            {edges.map((edge) => {
              const from = zoneMap.get(edge.fromZoneId);
              const to = zoneMap.get(edge.toZoneId);
              if (!from || !to) return null;
              return (
                <Line
                  key={edge.id}
                  points={[
                    from.x + from.width / 2,
                    from.y + from.height / 2,
                    to.x + to.width / 2,
                    to.y + to.height / 2,
                  ]}
                  stroke="#334155"
                  strokeWidth={1}
                  dash={[4, 4]}
                />
              );
            })}
          </Layer>
        )}

        {/* Zones */}
        <Layer>
          {zones.map((zone) => {
            const isHovered = hoveredZoneId === zone.id;
            const baseColor = ZONE_COLORS[zone.type] || '#475569';
            return (
              <Group key={zone.id}>
                <Rect
                  x={zone.x}
                  y={zone.y}
                  width={zone.width}
                  height={zone.height}
                  fill={baseColor}
                  opacity={isHovered ? 0.9 : 0.6}
                  cornerRadius={4}
                  stroke={isHovered ? '#fff' : '#1e293b'}
                  strokeWidth={isHovered ? 2 : 1}
                  onMouseEnter={() => hoverZone(zone.id)}
                  onMouseLeave={() => hoverZone(null)}
                />
                {showLabels && (
                  <Text
                    x={zone.x + 4}
                    y={zone.y + 4}
                    text={zone.name}
                    fontSize={10}
                    fill="#e2e8f0"
                    width={zone.width - 8}
                    wrap="word"
                    listening={false}
                  />
                )}
              </Group>
            );
          })}
        </Layer>

        {/* Heatmap overlay */}
        {showHeatmap && (
          <Layer>
            {zones.map((zone) => {
              const congestion = zoneCongestion[zone.id];
              if (!congestion || congestion.score < 0.1) return null;
              return (
                <Rect
                  key={`heat-${zone.id}`}
                  x={zone.x}
                  y={zone.y}
                  width={zone.width}
                  height={zone.height}
                  fill={getCongestionColor(congestion.score)}
                  cornerRadius={4}
                  listening={false}
                />
              );
            })}
          </Layer>
        )}

        {/* Agents */}
        <Layer>
          {visibleAgents.map((agent) => (
            <Circle
              key={agent.id}
              x={agent.x}
              y={agent.y}
              radius={2.5}
              fill={personaColorMap.get(agent.persona) || '#94a3b8'}
              opacity={0.8}
              onClick={() => selectAgent(agent.id)}
              onTap={() => selectAgent(agent.id)}
            />
          ))}
        </Layer>
      </Stage>
    </div>
  );
}
