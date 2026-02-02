import { Circle, Group, Text, Rect } from 'react-konva';
import { NodeFailureData } from '../../../shared/types';

interface FailureHeatmapOverlayProps {
  nodes: Array<{ id: string; position: { x: number; y: number }; name: string }>;
  nodeFailures: NodeFailureData[];
  failureHeatmap: Record<string, number>;
  totalRuns: number;
  visible: boolean;
  mode: 'heatmap' | 'markers' | 'both';
}

export function FailureHeatmapOverlay({
  nodes,
  nodeFailures,
  failureHeatmap,
  totalRuns,
  visible,
  mode,
}: FailureHeatmapOverlayProps) {
  if (!visible) return null;

  // Create lookup for failure data
  const failureByNode = new Map(nodeFailures.map(nf => [nf.nodeId, nf]));

  return (
    <Group>
      {nodes.map(node => {
        const failureRate = failureHeatmap[node.id] || 0;
        const failureData = failureByNode.get(node.id);

        if (failureRate === 0) return null;

        return (
          <Group key={`failure-${node.id}`}>
            {/* Heat map circle (background glow) */}
            {(mode === 'heatmap' || mode === 'both') && (
              <HeatmapGlow
                x={node.position.x}
                y={node.position.y}
                intensity={failureRate}
              />
            )}

            {/* Failure markers */}
            {(mode === 'markers' || mode === 'both') && failureData && (
              <FailureMarkers
                x={node.position.x}
                y={node.position.y}
                data={failureData}
                totalRuns={totalRuns}
              />
            )}
          </Group>
        );
      })}
    </Group>
  );
}

/**
 * Radial glow indicating failure intensity
 */
function HeatmapGlow({ x, y, intensity }: { x: number; y: number; intensity: number }) {
  // Color from yellow (low) to red (high)
  const red = Math.min(255, Math.floor(200 + intensity * 55));
  const green = Math.max(0, Math.floor(200 - intensity * 200));
  const alpha = 0.3 + intensity * 0.4;

  const radius = 30 + intensity * 50; // Larger radius for more failures

  return (
    <Circle
      x={x}
      y={y}
      radius={radius}
      fillRadialGradientStartPoint={{ x: 0, y: 0 }}
      fillRadialGradientStartRadius={0}
      fillRadialGradientEndPoint={{ x: 0, y: 0 }}
      fillRadialGradientEndRadius={radius}
      fillRadialGradientColorStops={[
        0, `rgba(${red}, ${green}, 0, ${alpha})`,
        1, `rgba(${red}, ${green}, 0, 0)`,
      ]}
      listening={false}
    />
  );
}

/**
 * Markers showing failure count and types at a node
 */
function FailureMarkers({
  x,
  y,
  data,
  totalRuns: _totalRuns,
}: {
  x: number;
  y: number;
  data: NodeFailureData;
  totalRuns: number;
}) {
  // _totalRuns is available for future use (e.g., displaying "X of Y runs")
  const { byType, totalFailures, failureRate } = data;

  // Determine badge color based on failure rate
  const badgeColor = failureRate > 0.3 ? '#dc2626' : failureRate > 0.1 ? '#f97316' : '#eab308';

  // Build type indicators
  const typeIndicators: Array<{ label: string; count: number; color: string }> = [];

  if (byType.casualties > 0) {
    typeIndicators.push({ label: 'CAS', count: byType.casualties, color: '#ef4444' });
  }
  if (byType.fuel > 0) {
    typeIndicators.push({ label: 'FUEL', count: byType.fuel, color: '#f97316' });
  }
  if (byType.ammo > 0) {
    typeIndicators.push({ label: 'AMMO', count: byType.ammo, color: '#eab308' });
  }
  if (byType.time > 0) {
    typeIndicators.push({ label: 'TIME', count: byType.time, color: '#8b5cf6' });
  }
  if (byType.blocked > 0) {
    typeIndicators.push({ label: 'BLK', count: byType.blocked, color: '#6b7280' });
  }

  return (
    <Group>
      {/* Total failure badge */}
      <Group x={x + 25} y={y - 30}>
        <Circle
          radius={16}
          fill={badgeColor}
          stroke="#1e293b"
          strokeWidth={2}
        />
        <Text
          text={totalFailures.toString()}
          fontSize={12}
          fontStyle="bold"
          fill="white"
          align="center"
          verticalAlign="middle"
          width={32}
          height={32}
          offsetX={16}
          offsetY={16}
        />
      </Group>

      {/* Failure rate label */}
      <Group x={x - 35} y={y - 45}>
        <Rect
          width={40}
          height={18}
          fill="rgba(0, 0, 0, 0.75)"
          cornerRadius={3}
        />
        <Text
          x={4}
          y={3}
          text={`${(failureRate * 100).toFixed(0)}%`}
          fontSize={11}
          fill="#f87171"
          fontStyle="bold"
        />
      </Group>

      {/* Type breakdown (show top 2) */}
      {typeIndicators.slice(0, 2).map((indicator, i) => {
        const countStr = indicator.count.toString();
        const boxWidth = 20 + countStr.length * 7; // Dynamic width based on digit count
        return (
          <Group key={indicator.label} x={x + 35 + i * 50} y={y - 5}>
            <Rect
              width={boxWidth}
              height={16}
              fill="rgba(0, 0, 0, 0.75)"
              cornerRadius={2}
            />
            <Text
              x={3}
              y={2}
              text={countStr}
              fontSize={10}
              fill={indicator.color}
              fontStyle="bold"
            />
            <Text
              x={3 + countStr.length * 7}
              y={3}
              text={indicator.label.slice(0, 2)}
              fontSize={8}
              fill="#94a3b8"
            />
          </Group>
        );
      })}
    </Group>
  );
}

/**
 * Legend component for the heatmap overlay
 */
export function FailureHeatmapLegend() {
  return (
    <div className="absolute bottom-4 left-4 bg-slate-800/90 rounded-lg p-3 text-xs border border-slate-700">
      <div className="font-semibold text-white mb-2">Failure Types</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-slate-300">
        <span className="text-red-400">CAS - Casualties</span>
        <span className="text-orange-400">FUEL - Fuel Exhaustion</span>
        <span className="text-yellow-400">AMMO - Ammo Depletion</span>
        <span className="text-purple-400">TIME - Time Exceeded</span>
        <span className="text-gray-400">BLK - Route Blocked</span>
      </div>
      <div className="mt-2 pt-2 border-t border-slate-700 text-slate-400">
        Circle size = failure intensity
      </div>
    </div>
  );
}
