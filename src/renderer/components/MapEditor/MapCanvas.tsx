import { useState, useRef, useCallback, useEffect } from 'react';
import { Stage, Layer, Circle, Line, Text, Group, Image as KonvaImage, Rect } from 'react-konva';
import { useScenarioStore, useSimulationStore } from '../../store';
import { NodeType, RouteType } from '../../../shared/types';
import { NodePalette } from './NodePalette';
import { NodeProperties } from './NodeProperties';
import { ZoomIn, ZoomOut, Move, ImagePlus, X, Ruler, Flame } from 'lucide-react';
import useImage from 'use-image';
import { KonvaMilSymbol } from '../map/KonvaMilSymbol';
import { FailureHeatmapOverlay, FailureHeatmapLegend } from '../map/FailureHeatmapOverlay';

// Calibration point type
interface CalibrationPoint {
  x: number;
  y: number;
}

// Route type colors and styles
const ROUTE_STYLES: Record<RouteType, { color: string; dash?: number[] }> = {
  highway: { color: '#f59e0b' },
  improved_road: { color: '#6b7280' },
  unimproved_road: { color: '#6b7280', dash: [10, 5] },
  trail: { color: '#4b5563', dash: [5, 5] },
  cross_country: { color: '#374151', dash: [3, 6] },
};

// NODE_RADIUS still used for edge creation indicator
const NODE_RADIUS = 25;

// Background image component
function BackgroundImage({ src }: { src?: string }) {
  const [image] = useImage(src || '');
  if (!src || !image) return null;
  // listening={false} allows clicks to pass through to the stage for node placement
  return <KonvaImage image={image} opacity={0.7} listening={false} />;
}

export function MapEditor() {
  const stageRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 });
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [selectedTool, setSelectedTool] = useState<NodeType | 'select' | 'edge'>(
    'select'
  );
  const [edgeStart, setEdgeStart] = useState<string | null>(null);

  // Calibration state
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibrationPoints, setCalibrationPoints] = useState<CalibrationPoint[]>([]);
  const [showCalibrationDialog, setShowCalibrationDialog] = useState(false);
  const [calibrationDistance, setCalibrationDistance] = useState('');

  // Failure overlay state
  const [showFailureOverlay, setShowFailureOverlay] = useState(false);
  const { results } = useSimulationStore();

  // Get first COA results for the overlay (if available)
  const firstCoaResults = results.size > 0 ? Array.from(results.values())[0] : null;

  const {
    scenario,
    selectedNodeId,
    selectedEdgeId,
    createNewScenario,
    addNode,
    updateNode,
    selectNode,
    addEdge,
    selectEdge,
    deleteNode,
    deleteEdge,
    setBackgroundImage,
    setMapScale,
  } = useScenarioStore();

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setBackgroundImage(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Create new scenario if none exists
  useEffect(() => {
    if (!scenario) {
      createNewScenario('New Scenario');
    }
  }, [scenario, createNewScenario]);

  // Handle window resize
  useEffect(() => {
    const updateSize = () => {
      const container = document.getElementById('canvas-container');
      if (container) {
        setStageSize({
          width: container.clientWidth,
          height: container.clientHeight,
        });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const handleStageClick = useCallback(
    (e: any) => {
      // If clicking on empty space
      if (e.target === e.target.getStage()) {
        // Handle calibration mode
        if (isCalibrating) {
          const pos = e.target.getStage().getPointerPosition();
          const adjustedPos = {
            x: (pos.x - position.x) / scale,
            y: (pos.y - position.y) / scale,
          };

          if (calibrationPoints.length === 0) {
            // First point
            setCalibrationPoints([adjustedPos]);
          } else if (calibrationPoints.length === 1) {
            // Second point - show dialog
            setCalibrationPoints([...calibrationPoints, adjustedPos]);
            setShowCalibrationDialog(true);
          }
          return;
        }

        if (selectedTool !== 'select' && selectedTool !== 'edge') {
          const pos = e.target.getStage().getPointerPosition();
          const adjustedPos = {
            x: (pos.x - position.x) / scale,
            y: (pos.y - position.y) / scale,
          };
          addNode(selectedTool, adjustedPos);
          setSelectedTool('select');
        } else {
          selectNode(null);
          selectEdge(null);
          setEdgeStart(null);
        }
      }
    },
    [selectedTool, position, scale, addNode, selectNode, selectEdge, isCalibrating, calibrationPoints]
  );

  // Handle calibration confirmation
  const handleCalibrationConfirm = useCallback(() => {
    if (calibrationPoints.length !== 2 || !calibrationDistance) return;

    const [p1, p2] = calibrationPoints;
    const pixelDistance = Math.sqrt(
      Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2)
    );
    const realDistance = parseFloat(calibrationDistance);

    if (realDistance > 0 && pixelDistance > 0) {
      const pixelsPerKm = pixelDistance / realDistance;
      setMapScale(pixelsPerKm);
    }

    // Reset calibration state
    setIsCalibrating(false);
    setCalibrationPoints([]);
    setShowCalibrationDialog(false);
    setCalibrationDistance('');
  }, [calibrationPoints, calibrationDistance, setMapScale]);

  // Cancel calibration
  const handleCalibrationCancel = useCallback(() => {
    setIsCalibrating(false);
    setCalibrationPoints([]);
    setShowCalibrationDialog(false);
    setCalibrationDistance('');
  }, []);

  const handleNodeClick = useCallback(
    (nodeId: string) => {
      if (selectedTool === 'edge') {
        if (!edgeStart) {
          setEdgeStart(nodeId);
        } else if (edgeStart !== nodeId) {
          addEdge(edgeStart, nodeId);
          setEdgeStart(null);
          setSelectedTool('select');
        }
      } else {
        selectNode(nodeId);
      }
    },
    [selectedTool, edgeStart, addEdge, selectNode]
  );

  const handleNodeDrag = useCallback(
    (nodeId: string, newPos: { x: number; y: number }) => {
      updateNode(nodeId, { position: newPos });
    },
    [updateNode]
  );

  const handleWheel = useCallback((e: any) => {
    e.evt.preventDefault();
    const scaleBy = 1.1;
    const stage = e.target.getStage();
    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    const newScale = e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
    const clampedScale = Math.max(0.3, Math.min(3, newScale));

    setScale(clampedScale);
    setPosition({
      x: pointer.x - mousePointTo.x * clampedScale,
      y: pointer.y - mousePointTo.y * clampedScale,
    });
  }, []);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeId) {
          deleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          deleteEdge(selectedEdgeId);
        }
      }
      if (e.key === 'Escape') {
        setSelectedTool('select');
        setEdgeStart(null);
        selectNode(null);
        selectEdge(null);
        // Cancel calibration if active
        if (isCalibrating) {
          handleCalibrationCancel();
        }
      }
    },
    [selectedNodeId, selectedEdgeId, deleteNode, deleteEdge, selectNode, selectEdge, isCalibrating, handleCalibrationCancel]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const nodes = scenario?.battlefield.nodes || [];
  const edges = scenario?.battlefield.edges || [];

  const getNodeById = (id: string) => nodes.find((n) => n.id === id);

  return (
    <div className="flex h-full">
      {/* Left Sidebar - Node Palette */}
      <div className="w-64 bg-slate-800 border-r border-slate-700 p-4 overflow-y-auto">
        <NodePalette
          selectedTool={selectedTool}
          onSelectTool={setSelectedTool}
          edgeStart={edgeStart}
        />
      </div>

      {/* Canvas Container */}
      <div
        id="canvas-container"
        className="flex-1 bg-slate-950 relative overflow-hidden"
      >
        {/* Hidden file input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleImageUpload}
          accept="image/*"
          className="hidden"
        />

        {/* Toolbar */}
        <div className="absolute top-4 left-4 z-10 flex gap-2">
          <button
            onClick={() => setScale((s) => Math.min(3, s * 1.2))}
            className="p-2 bg-slate-700 hover:bg-slate-600 rounded text-white"
            title="Zoom In"
          >
            <ZoomIn size={18} />
          </button>
          <button
            onClick={() => setScale((s) => Math.max(0.3, s / 1.2))}
            className="p-2 bg-slate-700 hover:bg-slate-600 rounded text-white"
            title="Zoom Out"
          >
            <ZoomOut size={18} />
          </button>
          <button
            onClick={() => {
              setScale(1);
              setPosition({ x: 0, y: 0 });
            }}
            className="p-2 bg-slate-700 hover:bg-slate-600 rounded text-white"
            title="Reset View"
          >
            <Move size={18} />
          </button>
          <div className="w-px bg-slate-600" />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 bg-slate-700 hover:bg-slate-600 rounded text-white"
            title="Upload Background Map"
          >
            <ImagePlus size={18} />
          </button>
          {scenario?.battlefield.backgroundImage && (
            <button
              onClick={() => setBackgroundImage(undefined)}
              className="p-2 bg-red-600 hover:bg-red-700 rounded text-white"
              title="Remove Background"
            >
              <X size={18} />
            </button>
          )}
          <div className="w-px bg-slate-600" />
          <button
            onClick={() => {
              setIsCalibrating(true);
              setCalibrationPoints([]);
              setSelectedTool('select');
            }}
            className={`p-2 rounded text-white ${
              isCalibrating
                ? 'bg-blue-600 hover:bg-blue-700'
                : 'bg-slate-700 hover:bg-slate-600'
            }`}
            title="Calibrate Map Scale (click two points and enter real distance)"
          >
            <Ruler size={18} />
          </button>
          {scenario?.battlefield.mapScale && (
            <span className="px-2 py-1 bg-slate-700 rounded text-xs text-slate-300">
              Scale: {scenario.battlefield.mapScale.pixelsPerKm.toFixed(1)} px/km
            </span>
          )}
          {/* Failure overlay toggle (only show if results exist) */}
          {firstCoaResults && (
            <>
              <div className="w-px bg-slate-600" />
              <button
                onClick={() => setShowFailureOverlay(!showFailureOverlay)}
                className={`p-2 rounded text-white ${
                  showFailureOverlay
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-slate-700 hover:bg-slate-600'
                }`}
                title="Toggle Failure Heatmap Overlay"
              >
                <Flame size={18} />
              </button>
            </>
          )}
        </div>

        {/* Status Bar */}
        <div className="absolute bottom-4 left-4 z-10 bg-slate-800/90 px-3 py-1 rounded text-sm text-slate-300">
          Nodes: {nodes.length} | Edges: {edges.length} | Zoom: {Math.round(scale * 100)}%
          {edgeStart && ' | Click target node to complete edge'}
          {isCalibrating && calibrationPoints.length === 0 && ' | Click first calibration point'}
          {isCalibrating && calibrationPoints.length === 1 && ' | Click second calibration point'}
        </div>

        {/* Calibration Dialog */}
        {showCalibrationDialog && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-20">
            <div className="bg-slate-800 rounded-lg p-6 shadow-xl max-w-sm">
              <h3 className="text-lg font-semibold text-white mb-4">Set Map Scale</h3>
              <p className="text-slate-300 text-sm mb-4">
                Enter the real-world distance (in km) between the two points you selected.
              </p>
              <div className="flex items-center gap-2 mb-4">
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={calibrationDistance}
                  onChange={(e) => setCalibrationDistance(e.target.value)}
                  placeholder="Distance"
                  className="flex-1 bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white"
                  autoFocus
                />
                <span className="text-slate-400">km</span>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={handleCalibrationCancel}
                  className="px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCalibrationConfirm}
                  disabled={!calibrationDistance || parseFloat(calibrationDistance) <= 0}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Set Scale
                </button>
              </div>
            </div>
          </div>
        )}

        <Stage
          ref={stageRef}
          width={stageSize.width}
          height={stageSize.height}
          onClick={handleStageClick}
          onWheel={handleWheel}
          scaleX={scale}
          scaleY={scale}
          x={position.x}
          y={position.y}
          draggable={selectedTool === 'select'}
          onDragEnd={(e) => {
            setPosition({ x: e.target.x(), y: e.target.y() });
          }}
        >
          <Layer>
            {/* Background Image */}
            <BackgroundImage src={scenario?.battlefield.backgroundImage} />

            {/* Render Edges */}
            {edges.map((edge) => {
              const source = getNodeById(edge.sourceNodeId);
              const target = getNodeById(edge.targetNodeId);
              if (!source || !target) return null;

              const routeStyle = ROUTE_STYLES[edge.routeType];
              const midX = (source.position.x + target.position.x) / 2;
              const midY = (source.position.y + target.position.y) / 2;
              const isSelected = selectedEdgeId === edge.id;
              const label = edge.name || `${edge.distance}km`;

              return (
                <Group key={edge.id}>
                  <Line
                    points={[
                      source.position.x,
                      source.position.y,
                      target.position.x,
                      target.position.y,
                    ]}
                    stroke={isSelected ? '#60a5fa' : routeStyle.color}
                    strokeWidth={isSelected ? 4 : 3}
                    dash={routeStyle.dash}
                    onClick={() => selectEdge(edge.id)}
                    onTap={() => selectEdge(edge.id)}
                    hitStrokeWidth={15}
                  />
                  {/* Route label background */}
                  <Circle
                    x={midX}
                    y={midY}
                    radius={edge.name ? 28 : 18}
                    fill="#1e293b"
                    opacity={0.9}
                  />
                  {/* Route label */}
                  <Text
                    x={midX}
                    y={midY - 6}
                    text={label}
                    fontSize={10}
                    fill={isSelected ? '#60a5fa' : '#e2e8f0'}
                    align="center"
                    offsetX={label.length * 2.5}
                  />
                  {/* Distance below name if name exists */}
                  {edge.name && (
                    <Text
                      x={midX}
                      y={midY + 5}
                      text={`${edge.distance}km`}
                      fontSize={9}
                      fill="#94a3b8"
                      align="center"
                      offsetX={`${edge.distance}km`.length * 2}
                    />
                  )}
                </Group>
              );
            })}

            {/* Failure Heatmap Overlay */}
            {showFailureOverlay && firstCoaResults && (
              <FailureHeatmapOverlay
                nodes={nodes.map(n => ({ id: n.id, position: n.position, name: n.name }))}
                nodeFailures={firstCoaResults.nodeFailures}
                failureHeatmap={firstCoaResults.failureHeatmap}
                totalRuns={firstCoaResults.iterations}
                visible={showFailureOverlay}
                mode="both"
              />
            )}

            {/* Render edge being created */}
            {edgeStart && (
              <Circle
                x={getNodeById(edgeStart)?.position.x || 0}
                y={getNodeById(edgeStart)?.position.y || 0}
                radius={NODE_RADIUS + 5}
                stroke="#60a5fa"
                strokeWidth={3}
                dash={[5, 5]}
              />
            )}

            {/* Calibration points and line */}
            {isCalibrating && calibrationPoints.length > 0 && (
              <>
                {/* First calibration point */}
                <Circle
                  x={calibrationPoints[0].x}
                  y={calibrationPoints[0].y}
                  radius={8}
                  fill="#3b82f6"
                  stroke="#1e40af"
                  strokeWidth={2}
                />
                <Text
                  x={calibrationPoints[0].x + 12}
                  y={calibrationPoints[0].y - 6}
                  text="A"
                  fontSize={14}
                  fill="#3b82f6"
                  fontStyle="bold"
                />

                {/* Second calibration point and line */}
                {calibrationPoints.length === 2 && (
                  <>
                    <Line
                      points={[
                        calibrationPoints[0].x,
                        calibrationPoints[0].y,
                        calibrationPoints[1].x,
                        calibrationPoints[1].y,
                      ]}
                      stroke="#3b82f6"
                      strokeWidth={3}
                      dash={[10, 5]}
                    />
                    <Circle
                      x={calibrationPoints[1].x}
                      y={calibrationPoints[1].y}
                      radius={8}
                      fill="#3b82f6"
                      stroke="#1e40af"
                      strokeWidth={2}
                    />
                    <Text
                      x={calibrationPoints[1].x + 12}
                      y={calibrationPoints[1].y - 6}
                      text="B"
                      fontSize={14}
                      fill="#3b82f6"
                      fontStyle="bold"
                    />
                  </>
                )}
              </>
            )}

            {/* Render Nodes using Military Symbols */}
            {nodes.map((node) => (
              <Group key={node.id}>
                {/* Military symbol for the node */}
                <KonvaMilSymbol
                  x={node.position.x}
                  y={node.position.y}
                  type="control"
                  nodeType={node.type}
                  designation={node.name}
                  size={40}
                  isSelected={selectedNodeId === node.id}
                  draggable
                  onClick={() => handleNodeClick(node.id)}
                  onDragStart={(e) => {
                    e.cancelBubble = true;
                  }}
                  onDragEnd={(x, y, e) => {
                    e.cancelBubble = true;
                    handleNodeDrag(node.id, { x, y });
                  }}
                />
                {/* Node label below the symbol with background */}
                <Group x={node.position.x} y={node.position.y + 28}>
                  <Rect
                    x={-node.name.length * 3.5 - 6}
                    y={-3}
                    width={node.name.length * 7 + 12}
                    height={17}
                    fill="rgba(15, 23, 42, 0.9)"
                    cornerRadius={3}
                  />
                  <Text
                    text={node.name}
                    fontSize={11}
                    fill="#e2e8f0"
                    align="center"
                    offsetX={node.name.length * 3.5}
                  />
                </Group>
                {/* Control indicator */}
                {node.controlledBy !== 'neutral' && (
                  <Circle
                    radius={6}
                    x={node.position.x + 20}
                    y={node.position.y - 20}
                    fill={node.controlledBy === 'friendly' ? '#22c55e' : '#ef4444'}
                    stroke="#1e293b"
                    strokeWidth={1}
                  />
                )}
              </Group>
            ))}
          </Layer>
        </Stage>

        {/* Failure Heatmap Legend */}
        {showFailureOverlay && firstCoaResults && <FailureHeatmapLegend />}
      </div>

      {/* Right Sidebar - Properties */}
      <div className="w-72 bg-slate-800 border-l border-slate-700 p-4 overflow-y-auto">
        <NodeProperties />
      </div>
    </div>
  );
}
