import { useState } from 'react';
import { Stage, Layer, Line, Image as KonvaImage } from 'react-konva';
import useImage from 'use-image';
import { FailureHeatmapOverlay, FailureHeatmapLegend } from '../map/FailureHeatmapOverlay';
import { KonvaMilSymbol } from '../map/KonvaMilSymbol';
import { FailureLocationTable, NodeFailureDetails } from './FailureLocationTable';
import { AnalysisResults, BattlefieldNode, BattlefieldEdge } from '../../../shared/types';
import { MapPin, List, Layers } from 'lucide-react';

interface ResultsMapViewProps {
  nodes: BattlefieldNode[];
  edges: BattlefieldEdge[];
  results: AnalysisResults;
  backgroundImage?: string;
}

export function ResultsMapView({ nodes, edges, results, backgroundImage }: ResultsMapViewProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [overlayMode, setOverlayMode] = useState<'heatmap' | 'markers' | 'both'>('both');
  const [viewMode, setViewMode] = useState<'map' | 'table'>('map');

  // Load background image
  const [bgImage] = useImage(backgroundImage || '');

  const selectedNodeData = selectedNodeId
    ? results.nodeFailures.find(nf => nf.nodeId === selectedNodeId)
    : null;

  // Calculate bounds for the map view
  const padding = 50;
  const minX = Math.min(...nodes.map(n => n.position.x), 0) - padding;
  const maxX = Math.max(...nodes.map(n => n.position.x), 600) + padding;
  const minY = Math.min(...nodes.map(n => n.position.y), 0) - padding;
  const maxY = Math.max(...nodes.map(n => n.position.y), 400) + padding;

  // If we have a background image, use its dimensions
  const mapWidth = bgImage ? Math.max(bgImage.width, maxX - minX) : Math.max(600, maxX - minX);
  const mapHeight = bgImage ? Math.max(bgImage.height, maxY - minY) : Math.max(400, maxY - minY);

  // Translate node positions to fit in view
  const translatedNodes = nodes.map(node => ({
    ...node,
    position: {
      x: node.position.x - minX,
      y: node.position.y - minY,
    },
  }));

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <MapPin size={20} className="text-red-400" />
          Failure Location Analysis
        </h3>
        <div className="flex items-center gap-2">
          {/* View mode toggle */}
          <div className="flex bg-slate-700 rounded-lg p-0.5">
            <button
              onClick={() => setViewMode('map')}
              className={`px-3 py-1 text-sm rounded-md transition-colors ${
                viewMode === 'map'
                  ? 'bg-slate-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers size={16} className="inline mr-1" />
              Map
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1 text-sm rounded-md transition-colors ${
                viewMode === 'table'
                  ? 'bg-slate-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <List size={16} className="inline mr-1" />
              Table
            </button>
          </div>

          {/* Overlay mode selector (only for map view) */}
          {viewMode === 'map' && (
            <select
              value={overlayMode}
              onChange={(e) => setOverlayMode(e.target.value as 'heatmap' | 'markers' | 'both')}
              className="bg-slate-700 text-white text-sm rounded px-2 py-1 border border-slate-600"
            >
              <option value="both">Heat + Markers</option>
              <option value="heatmap">Heat Map Only</option>
              <option value="markers">Markers Only</option>
            </select>
          )}
        </div>
      </div>

      {/* Content */}
      {viewMode === 'map' ? (
        <div className="flex-1 grid grid-cols-3 gap-4 min-h-0">
          {/* Map */}
          <div className="col-span-2 bg-slate-900 rounded-lg overflow-hidden relative">
            <Stage width={mapWidth} height={mapHeight}>
              <Layer>
                {/* Background image */}
                {bgImage && (
                  <KonvaImage
                    image={bgImage}
                    x={-minX}
                    y={-minY}
                    opacity={0.6}
                    listening={false}
                  />
                )}

                {/* Render edges */}
                {edges.map(edge => {
                  const sourceNode = translatedNodes.find(n => n.id === edge.sourceNodeId);
                  const targetNode = translatedNodes.find(n => n.id === edge.targetNodeId);
                  if (!sourceNode || !targetNode) return null;

                  return (
                    <Line
                      key={edge.id}
                      points={[
                        sourceNode.position.x,
                        sourceNode.position.y,
                        targetNode.position.x,
                        targetNode.position.y,
                      ]}
                      stroke="#475569"
                      strokeWidth={2}
                      opacity={0.5}
                    />
                  );
                })}

                {/* Failure overlay (render before nodes so nodes are on top) */}
                <FailureHeatmapOverlay
                  nodes={translatedNodes}
                  nodeFailures={results.nodeFailures}
                  failureHeatmap={results.failureHeatmap}
                  totalRuns={results.iterations}
                  visible={true}
                  mode={overlayMode}
                />

                {/* Render nodes */}
                {translatedNodes.map(node => (
                  <KonvaMilSymbol
                    key={node.id}
                    x={node.position.x}
                    y={node.position.y}
                    type="control"
                    nodeType={node.type}
                    designation={node.name}
                    size={35}
                    isSelected={selectedNodeId === node.id}
                    onClick={() => setSelectedNodeId(
                      selectedNodeId === node.id ? null : node.id
                    )}
                  />
                ))}
              </Layer>
            </Stage>

            {/* Legend */}
            <FailureHeatmapLegend />
          </div>

          {/* Details Panel */}
          <div className="bg-slate-800 rounded-lg p-4 overflow-y-auto">
            {selectedNodeData ? (
              <NodeFailureDetails
                data={selectedNodeData}
                totalRuns={results.iterations}
                onClose={() => setSelectedNodeId(null)}
              />
            ) : (
              <div>
                <h4 className="font-semibold text-white mb-3">Failure Hotspots</h4>
                <p className="text-xs text-slate-400 mb-4">
                  Click a node on the map or in the table below to see detailed failure analysis.
                </p>
                <FailureLocationTable
                  nodeFailures={results.nodeFailures}
                  totalRuns={results.iterations}
                  onNodeClick={setSelectedNodeId}
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Table View */
        <div className="flex-1 grid grid-cols-3 gap-4 min-h-0">
          <div className="col-span-2 bg-slate-800 rounded-lg p-4 overflow-y-auto">
            <FailureLocationTable
              nodeFailures={results.nodeFailures}
              totalRuns={results.iterations}
              onNodeClick={setSelectedNodeId}
            />
          </div>
          <div className="bg-slate-800 rounded-lg p-4 overflow-y-auto">
            {selectedNodeData ? (
              <NodeFailureDetails
                data={selectedNodeData}
                totalRuns={results.iterations}
                onClose={() => setSelectedNodeId(null)}
              />
            ) : (
              <div className="text-slate-400 text-sm text-center py-8">
                Select a location to see detailed failure analysis
              </div>
            )}
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <div className="mt-4 grid grid-cols-4 gap-4">
        <SummaryStat
          label="Total Failure Locations"
          value={results.nodeFailures.length.toString()}
        />
        <SummaryStat
          label="Highest Failure Rate"
          value={
            results.nodeFailures.length > 0
              ? `${(results.nodeFailures[0].failureRate * 100).toFixed(1)}%`
              : 'N/A'
          }
          sublabel={results.nodeFailures[0]?.nodeName}
        />
        <SummaryStat
          label="Casualty Failures"
          value={results.nodeFailures
            .reduce((sum, n) => sum + n.byType.casualties, 0)
            .toString()}
        />
        <SummaryStat
          label="Supply Failures"
          value={(
            results.nodeFailures.reduce((sum, n) => sum + n.byType.fuel + n.byType.ammo, 0)
          ).toString()}
        />
      </div>
    </div>
  );
}

function SummaryStat({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: string;
  sublabel?: string;
}) {
  return (
    <div className="bg-slate-800 rounded-lg p-3">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-xl font-bold text-white">{value}</div>
      {sublabel && <div className="text-xs text-slate-500 truncate">{sublabel}</div>}
    </div>
  );
}
