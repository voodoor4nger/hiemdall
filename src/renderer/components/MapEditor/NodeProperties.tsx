import { useScenarioStore } from '../../store';
import { TerrainType, RouteType } from '../../../shared/types';
import { formatMovementTime } from '../../utils/movement';

const TERRAIN_OPTIONS: { value: TerrainType; label: string }[] = [
  { value: 'unrestricted', label: 'Unrestricted' },
  { value: 'restricted', label: 'Restricted' },
  { value: 'severely_restricted', label: 'Severely Restricted' },
  { value: 'impassable', label: 'Impassable' },
];

const CONTROL_OPTIONS = [
  { value: 'friendly', label: 'Friendly' },
  { value: 'enemy', label: 'Enemy' },
  { value: 'neutral', label: 'Neutral' },
];

const ROUTE_OPTIONS: { value: RouteType; label: string }[] = [
  { value: 'highway', label: 'Highway' },
  { value: 'improved_road', label: 'Improved Road' },
  { value: 'unimproved_road', label: 'Unimproved Road' },
  { value: 'trail', label: 'Trail' },
  { value: 'cross_country', label: 'Cross Country' },
];

export function NodeProperties() {
  const {
    scenario,
    selectedNodeId,
    selectedEdgeId,
    updateNode,
    updateEdge,
    deleteNode,
    deleteEdge,
  } = useScenarioStore();

  const selectedNode = scenario?.battlefield.nodes.find(
    (n) => n.id === selectedNodeId
  );
  const selectedEdge = scenario?.battlefield.edges.find(
    (e) => e.id === selectedEdgeId
  );

  if (!selectedNode && !selectedEdge) {
    return (
      <div className="text-slate-500 text-sm">
        <h3 className="text-slate-300 font-semibold mb-2">Properties</h3>
        <p>Select a node or edge to view and edit its properties.</p>
      </div>
    );
  }

  if (selectedNode) {
    return (
      <div className="space-y-4">
        <h3 className="text-slate-300 font-semibold">Node Properties</h3>

        {/* Name */}
        <div>
          <label className="block text-xs text-slate-400 mb-1">Name</label>
          <input
            type="text"
            value={selectedNode.name}
            onChange={(e) => updateNode(selectedNode.id, { name: e.target.value })}
            className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
          />
        </div>

        {/* Type (read-only) */}
        <div>
          <label className="block text-xs text-slate-400 mb-1">Type</label>
          <div className="px-3 py-2 bg-slate-700/50 rounded text-sm text-slate-300 capitalize">
            {selectedNode.type.replace('_', ' ')}
          </div>
        </div>

        {/* Terrain */}
        <div>
          <label className="block text-xs text-slate-400 mb-1">Terrain</label>
          <select
            value={selectedNode.terrainType}
            onChange={(e) =>
              updateNode(selectedNode.id, {
                terrainType: e.target.value as TerrainType,
              })
            }
            className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
          >
            {TERRAIN_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Control */}
        <div>
          <label className="block text-xs text-slate-400 mb-1">Controlled By</label>
          <select
            value={selectedNode.controlledBy}
            onChange={(e) =>
              updateNode(selectedNode.id, {
                controlledBy: e.target.value as 'friendly' | 'enemy' | 'neutral',
              })
            }
            className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
          >
            {CONTROL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Type-specific properties */}
        {selectedNode.type === 'crossing_site' && (
          <>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Crossing Type
              </label>
              <select
                value={selectedNode.properties.crossingType || 'bridge'}
                onChange={(e) =>
                  updateNode(selectedNode.id, {
                    properties: {
                      ...selectedNode.properties,
                      crossingType: e.target.value as 'bridge' | 'ford' | 'assault_crossing',
                    },
                  })
                }
                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
              >
                <option value="bridge">Bridge</option>
                <option value="ford">Ford</option>
                <option value="assault_crossing">Assault Crossing</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="destructible"
                checked={selectedNode.properties.destructible || false}
                onChange={(e) =>
                  updateNode(selectedNode.id, {
                    properties: {
                      ...selectedNode.properties,
                      destructible: e.target.checked,
                    },
                  })
                }
                className="rounded border-slate-600 bg-slate-700 text-blue-500"
              />
              <label htmlFor="destructible" className="text-sm text-slate-300">
                Destructible
              </label>
            </div>

            {selectedNode.properties.destructible && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Intact Probability (0-1)
                </label>
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.1"
                  value={selectedNode.properties.intactProbability ?? 0.8}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      properties: {
                        ...selectedNode.properties,
                        intactProbability: parseFloat(e.target.value),
                      },
                    })
                  }
                  className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
            )}
          </>
        )}

        {selectedNode.type === 'objective' && (
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="endState"
              checked={selectedNode.properties.isEndState || false}
              onChange={(e) =>
                updateNode(selectedNode.id, {
                  properties: {
                    ...selectedNode.properties,
                    isEndState: e.target.checked,
                  },
                })
              }
              className="rounded border-slate-600 bg-slate-700 text-blue-500"
            />
            <label htmlFor="endState" className="text-sm text-slate-300">
              Is End State (mission success)
            </label>
          </div>
        )}

        {/* Defensive Modifier */}
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Defensive Modifier
          </label>
          <input
            type="number"
            min="1"
            max="3"
            step="0.1"
            value={selectedNode.properties.defensiveModifier ?? 1.0}
            onChange={(e) =>
              updateNode(selectedNode.id, {
                properties: {
                  ...selectedNode.properties,
                  defensiveModifier: parseFloat(e.target.value),
                },
              })
            }
            className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
          />
          <p className="text-xs text-slate-500 mt-1">
            1.0 = none, 1.5 = +50% defense
          </p>
        </div>

        {/* Delete button */}
        <button
          onClick={() => deleteNode(selectedNode.id)}
          className="w-full mt-4 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded text-sm transition-colors"
        >
          Delete Node
        </button>
      </div>
    );
  }

  if (selectedEdge) {
    const sourceNode = scenario?.battlefield.nodes.find(
      (n) => n.id === selectedEdge.sourceNodeId
    );
    const targetNode = scenario?.battlefield.nodes.find(
      (n) => n.id === selectedEdge.targetNodeId
    );

    return (
      <div className="space-y-4">
        <h3 className="text-slate-300 font-semibold">Route Properties</h3>

        {/* Connection info */}
        <div className="px-3 py-2 bg-slate-700/50 rounded text-sm text-slate-300">
          {sourceNode?.name} → {targetNode?.name}
        </div>

        {/* Route Name */}
        <div>
          <label className="block text-xs text-slate-400 mb-1">Route Name</label>
          <input
            type="text"
            value={selectedEdge.name || ''}
            onChange={(e) => updateEdge(selectedEdge.id, { name: e.target.value })}
            placeholder="e.g., ROUTE BLUE"
            className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
          />
        </div>

        {/* Distance */}
        <div>
          <label className="block text-xs text-slate-400 mb-1">Distance (km)</label>
          <input
            type="number"
            min="0"
            step="1"
            value={selectedEdge.distance}
            onChange={(e) =>
              updateEdge(selectedEdge.id, { distance: parseFloat(e.target.value) })
            }
            className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
          />
        </div>

        {/* Route Type */}
        <div>
          <label className="block text-xs text-slate-400 mb-1">Route Type</label>
          <select
            value={selectedEdge.routeType}
            onChange={(e) =>
              updateEdge(selectedEdge.id, {
                routeType: e.target.value as RouteType,
              })
            }
            className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
          >
            {ROUTE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Movement Times (auto-calculated) */}
        <div>
          <label className="block text-xs text-slate-400 mb-2">
            Estimated Movement Times
          </label>
          <div className="bg-slate-700/50 rounded-lg p-3 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-300">Armor</span>
              <span className="text-sm font-mono text-blue-400">
                {formatMovementTime(selectedEdge.movementTimeByUnitType.armor)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-300">Mechanized</span>
              <span className="text-sm font-mono text-blue-400">
                {formatMovementTime(selectedEdge.movementTimeByUnitType.mechanized)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-300">Light Infantry</span>
              <span className="text-sm font-mono text-blue-400">
                {formatMovementTime(selectedEdge.movementTimeByUnitType.light)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-300">Wheeled</span>
              <span className="text-sm font-mono text-blue-400">
                {formatMovementTime(selectedEdge.movementTimeByUnitType.wheeled)}
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Based on FM 5-0 planning factors
          </p>
        </div>

        {/* Delete button */}
        <button
          onClick={() => deleteEdge(selectedEdge.id)}
          className="w-full mt-4 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded text-sm transition-colors"
        >
          Delete Route
        </button>
      </div>
    );
  }

  return null;
}
