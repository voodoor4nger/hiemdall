import { useState, useMemo } from 'react';
import { useScenarioStore } from '../../store';
import { UnitAssignment, RouteSegment, BattlefieldEdge } from '../../../shared/types';
import { getFriendlyTemplates, getUnitTemplate } from '../../../data/unitTemplates';
import { Plus, Trash2, Users, Route, Fuel, AlertTriangle } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

interface UnitAssignmentEditorProps {
  coaId: string;
  assignments: UnitAssignment[];
}

const ROLE_OPTIONS = [
  { value: 'main_effort', label: 'Main Effort', color: 'text-red-400' },
  { value: 'supporting', label: 'Supporting', color: 'text-blue-400' },
  { value: 'reserve', label: 'Reserve', color: 'text-yellow-400' },
  { value: 'security', label: 'Security', color: 'text-green-400' },
];

const ACTION_OPTIONS = [
  { value: 'move', label: 'Move' },
  { value: 'assault', label: 'Assault' },
  { value: 'support_by_fire', label: 'Support by Fire' },
  { value: 'occupy', label: 'Occupy' },
  { value: 'bypass', label: 'Bypass' },
];

// Map unit type to movement category for edge lookup
function getMovementCategory(unitType: string): keyof BattlefieldEdge['movementTimeByUnitType'] {
  switch (unitType) {
    case 'armor':
      return 'armor';
    case 'mechanized_infantry':
      return 'mechanized';
    case 'infantry':
    case 'airborne':
    case 'air_assault':
      return 'light';
    default:
      return 'wheeled';
  }
}

// Calculate fuel levels at each waypoint along a route
interface FuelEstimate {
  segmentIndex: number;
  fuelAtStart: number;
  fuelAtEnd: number;
  movementTime: number;
  isLow: boolean; // < 40%
  isCritical: boolean; // < 20%
  supplyPointAvailable: boolean;
}

function calculateRouteFuelEstimates(
  route: RouteSegment[],
  edges: BattlefieldEdge[],
  nodes: { id: string; type: string }[],
  unitType: string,
  fuelCapacityHours: number
): FuelEstimate[] {
  const movementCategory = getMovementCategory(unitType);
  const estimates: FuelEstimate[] = [];
  let currentFuel = 100;
  let cumulativeTime = 0;

  for (let i = 0; i < route.length; i++) {
    const segment = route[i];
    const edge = edges.find(e => e.id === segment.edgeId);
    if (!edge) continue;

    const movementTime = edge.movementTimeByUnitType[movementCategory] || 1;
    const fuelConsumed = (movementTime / fuelCapacityHours) * 100;
    const fuelAtStart = currentFuel;
    const fuelAtEnd = Math.max(0, currentFuel - fuelConsumed);

    // Check if destination node is a supply point
    const destNodeId = edge.targetNodeId; // Simplified - could be either direction
    const destNode = nodes.find(n => n.id === destNodeId);
    const supplyPointAvailable = destNode?.type === 'supply_point';

    estimates.push({
      segmentIndex: i,
      fuelAtStart,
      fuelAtEnd,
      movementTime,
      isLow: fuelAtEnd < 40,
      isCritical: fuelAtEnd < 20,
      supplyPointAvailable,
    });

    currentFuel = fuelAtEnd;
    cumulativeTime += movementTime + (segment.holdTime || 0);
  }

  return estimates;
}

export function UnitAssignmentEditor({ coaId, assignments }: UnitAssignmentEditorProps) {
  const { scenario, updateCOA, addFriendlyUnit } = useScenarioStore();
  const [expandedAssignment, setExpandedAssignment] = useState<string | null>(null);
  const [showAddUnit, setShowAddUnit] = useState(false);

  const friendlyTemplates = getFriendlyTemplates();
  const nodes = scenario?.battlefield.nodes || [];
  const edges = scenario?.battlefield.edges || [];
  const friendlyUnits = scenario?.friendlyUnits || [];

  // Calculate fuel estimates for expanded assignment
  const fuelEstimates = useMemo(() => {
    if (!expandedAssignment) return null;

    const assignment = assignments.find(a => a.unitId === expandedAssignment);
    if (!assignment || assignment.route.length === 0) return null;

    const unit = friendlyUnits.find(u => u.id === expandedAssignment);
    if (!unit) return null;

    const template = getUnitTemplate(unit.templateId);
    if (!template) return null;

    return calculateRouteFuelEstimates(
      assignment.route,
      edges,
      nodes,
      template.type,
      template.fuelCapacityHours
    );
  }, [expandedAssignment, assignments, friendlyUnits, edges, nodes]);

  const addUnit = (templateId: string) => {
    const template = friendlyTemplates.find((t) => t.id === templateId);
    if (!template) return;

    const unitId = uuidv4();

    // Add to scenario's friendly units with the same id we'll use for assignment
    addFriendlyUnit({
      name: template.name,
      templateId,
      side: 'friendly',
      currentNodeId: nodes[0]?.id || '',
      status: 'ready',
      fuelLevel: 100,
      ammoLevel: 100,
      strength: 100,
    }, unitId);

    // Create the assignment for this COA
    const newAssignment: UnitAssignment = {
      unitId,
      role: 'supporting',
      route: [],
      startTime: 0,
    };

    updateCOA(coaId, {
      unitAssignments: [...assignments, newAssignment],
    });

    setShowAddUnit(false);
    setExpandedAssignment(unitId);
  };

  const updateAssignment = (unitId: string, updates: Partial<UnitAssignment>) => {
    updateCOA(coaId, {
      unitAssignments: assignments.map((a) =>
        a.unitId === unitId ? { ...a, ...updates } : a
      ),
    });
  };

  const deleteAssignment = (unitId: string) => {
    updateCOA(coaId, {
      unitAssignments: assignments.filter((a) => a.unitId !== unitId),
    });
  };

  const addRouteSegment = (unitId: string) => {
    const assignment = assignments.find((a) => a.unitId === unitId);
    if (!assignment || edges.length === 0) return;

    const newSegment: RouteSegment = {
      edgeId: edges[0].id,
      action: 'move',
    };

    updateAssignment(unitId, {
      route: [...assignment.route, newSegment],
    });
  };

  const updateRouteSegment = (
    unitId: string,
    segmentIndex: number,
    updates: Partial<RouteSegment>
  ) => {
    const assignment = assignments.find((a) => a.unitId === unitId);
    if (!assignment) return;

    const newRoute = assignment.route.map((seg, i) =>
      i === segmentIndex ? { ...seg, ...updates } : seg
    );
    updateAssignment(unitId, { route: newRoute });
  };

  const deleteRouteSegment = (unitId: string, segmentIndex: number) => {
    const assignment = assignments.find((a) => a.unitId === unitId);
    if (!assignment) return;

    updateAssignment(unitId, {
      route: assignment.route.filter((_, i) => i !== segmentIndex),
    });
  };

  const getEdgeLabel = (edgeId: string) => {
    const edge = edges.find((e) => e.id === edgeId);
    if (!edge) return 'Unknown';

    const source = nodes.find((n) => n.id === edge.sourceNodeId);
    const target = nodes.find((n) => n.id === edge.targetNodeId);
    return edge.name || `${source?.name || '?'} → ${target?.name || '?'}`;
  };

  const getUnitName = (unitId: string) => {
    const unit = friendlyUnits.find((u) => u.id === unitId);
    return unit?.name || `Unit ${unitId.slice(0, 6)}`;
  };

  return (
    <div className="border border-slate-700 rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
          <Users size={16} />
          Unit Assignments
        </h4>
        <button
          type="button"
          onClick={() => setShowAddUnit(true)}
          className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm"
        >
          <Plus size={14} />
          Assign Unit
        </button>
      </div>

      {/* Add Unit Modal */}
      {showAddUnit && (
        <div className="mb-4 p-3 bg-slate-700/50 rounded-lg border border-slate-600">
          <h5 className="text-xs text-slate-400 mb-2">Select Unit Type</h5>
          <div className="grid grid-cols-2 gap-2">
            {friendlyTemplates.map((template) => (
              <button
                type="button"
                key={template.id}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  addUnit(template.id);
                }}
                className="text-left p-2 bg-slate-700 hover:bg-slate-600 rounded text-sm text-white cursor-pointer"
              >
                <div className="font-medium">{template.name}</div>
                <div className="text-xs text-slate-400 capitalize">
                  {template.echelon} • {template.type.replace('_', ' ')}
                </div>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowAddUnit(false)}
            className="mt-2 text-xs text-slate-400 hover:text-white"
          >
            Cancel
          </button>
        </div>
      )}

      {assignments.length === 0 ? (
        <p className="text-sm text-slate-500">
          No units assigned. Add units to define their routes and roles.
        </p>
      ) : (
        <div className="space-y-2">
          {assignments.map((assignment, index) => (
            <div
              key={assignment.unitId}
              className="bg-slate-700/50 rounded-lg border border-slate-600"
            >
              {/* Assignment Header */}
              <div
                className="flex items-center gap-2 p-3 cursor-pointer"
                onClick={() =>
                  setExpandedAssignment(
                    expandedAssignment === assignment.unitId
                      ? null
                      : assignment.unitId
                  )
                }
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        ROLE_OPTIONS.find((r) => r.value === assignment.role)
                          ?.color || 'text-slate-400'
                      } bg-slate-600`}
                    >
                      {ROLE_OPTIONS.find((r) => r.value === assignment.role)
                        ?.label || assignment.role}
                    </span>
                    <span className="text-sm font-medium text-white">
                      {getUnitName(assignment.unitId)} (Unit {index + 1})
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {assignment.route.length} route segments • Start: H+
                    {assignment.startTime}h
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteAssignment(assignment.unitId);
                  }}
                  className="p-1 hover:bg-red-600 rounded text-slate-400 hover:text-white"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {/* Assignment Details (Expanded) */}
              {expandedAssignment === assignment.unitId && (
                <div className="border-t border-slate-600 p-3 space-y-4">
                  {/* Role Selection */}
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Role
                    </label>
                    <select
                      value={assignment.role}
                      onChange={(e) =>
                        updateAssignment(assignment.unitId, {
                          role: e.target.value as UnitAssignment['role'],
                        })
                      }
                      className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Start Time */}
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Start Time (H+hours)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={assignment.startTime}
                      onChange={(e) =>
                        updateAssignment(assignment.unitId, {
                          startTime: parseFloat(e.target.value),
                        })
                      }
                      className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm"
                    />
                  </div>

                  {/* Route Segments */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs text-slate-400 flex items-center gap-1">
                        <Route size={12} />
                        Route
                      </label>
                      <button
                        type="button"
                        onClick={() => addRouteSegment(assignment.unitId)}
                        disabled={edges.length === 0}
                        className="text-xs text-blue-400 hover:text-blue-300 disabled:text-slate-500"
                      >
                        + Add Segment
                      </button>
                    </div>

                    {/* Route Logistics Summary */}
                    {fuelEstimates && fuelEstimates.length > 0 && (
                      <div className={`mb-3 p-2 rounded text-xs ${
                        fuelEstimates.some(e => e.isCritical)
                          ? 'bg-red-900/30 border border-red-700'
                          : fuelEstimates.some(e => e.isLow)
                            ? 'bg-amber-900/30 border border-amber-700'
                            : 'bg-green-900/30 border border-green-700'
                      }`}>
                        <div className="flex items-center gap-2">
                          <Fuel size={14} className={
                            fuelEstimates.some(e => e.isCritical)
                              ? 'text-red-400'
                              : fuelEstimates.some(e => e.isLow)
                                ? 'text-amber-400'
                                : 'text-green-400'
                          } />
                          <span className="font-medium text-white">Logistics Estimate</span>
                          <span className="text-slate-400 ml-auto">
                            Total: {fuelEstimates.reduce((sum, e) => sum + e.movementTime, 0).toFixed(1)}h
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-4 text-slate-300">
                          <span>Start: 100%</span>
                          <span>→</span>
                          <span className={
                            fuelEstimates[fuelEstimates.length - 1].isCritical ? 'text-red-400' :
                            fuelEstimates[fuelEstimates.length - 1].isLow ? 'text-amber-400' : 'text-green-400'
                          }>
                            End: {fuelEstimates[fuelEstimates.length - 1].fuelAtEnd.toFixed(0)}%
                          </span>
                        </div>
                        {fuelEstimates.some(e => e.isCritical) && (
                          <div className="mt-2 text-red-300 flex items-center gap-1">
                            <AlertTriangle size={12} />
                            Unit will run critically low on fuel. Add supply point before segment {
                              fuelEstimates.findIndex(e => e.isCritical) + 1
                            }.
                          </div>
                        )}
                        {!fuelEstimates.some(e => e.isCritical) && fuelEstimates.some(e => e.isLow) && (
                          <div className="mt-2 text-amber-300">
                            Consider adding supply point before segment {
                              fuelEstimates.findIndex(e => e.isLow) + 1
                            } to maintain operational reserve.
                          </div>
                        )}
                      </div>
                    )}

                    {edges.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Create routes on the map first to define unit movement.
                      </p>
                    ) : assignment.route.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No route defined. Add segments to specify unit movement.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {assignment.route.map((segment, sIndex) => {
                          const estimate = fuelEstimates?.[sIndex];
                          return (
                            <div key={sIndex} className="bg-slate-700 rounded overflow-hidden">
                              {/* Segment Controls Row */}
                              <div className="flex items-center gap-2 p-2">
                                <span className="text-xs text-slate-500 w-6">
                                  {sIndex + 1}.
                                </span>

                                <select
                                  value={segment.edgeId}
                                  onChange={(e) =>
                                    updateRouteSegment(
                                      assignment.unitId,
                                      sIndex,
                                      { edgeId: e.target.value }
                                    )
                                  }
                                  className="flex-1 bg-slate-600 border border-slate-500 rounded px-2 py-1 text-white text-xs"
                                >
                                  {edges.map((edge) => (
                                    <option key={edge.id} value={edge.id}>
                                      {getEdgeLabel(edge.id)}
                                    </option>
                                  ))}
                                </select>

                                <select
                                  value={segment.action}
                                  onChange={(e) =>
                                    updateRouteSegment(
                                      assignment.unitId,
                                      sIndex,
                                      {
                                        action: e.target.value as RouteSegment['action'],
                                      }
                                    )
                                  }
                                  className="w-28 bg-slate-600 border border-slate-500 rounded px-2 py-1 text-white text-xs"
                                >
                                  {ACTION_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>

                                <input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={segment.holdTime || 0}
                                  onChange={(e) =>
                                    updateRouteSegment(
                                      assignment.unitId,
                                      sIndex,
                                      {
                                        holdTime:
                                          parseFloat(e.target.value) || undefined,
                                      }
                                    )
                                  }
                                  placeholder="Hold"
                                  title="Hold time (hours)"
                                  className="w-16 bg-slate-600 border border-slate-500 rounded px-2 py-1 text-white text-xs"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    deleteRouteSegment(assignment.unitId, sIndex)
                                  }
                                  className="p-1 hover:bg-red-600 rounded"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>

                              {/* Fuel Estimate Row */}
                              {estimate && (
                                <div className={`flex items-center gap-2 px-2 py-1 text-xs border-t border-slate-600 ${
                                  estimate.isCritical ? 'bg-red-900/30' : estimate.isLow ? 'bg-amber-900/30' : 'bg-slate-700/50'
                                }`}>
                                  <Fuel size={10} className={
                                    estimate.isCritical ? 'text-red-400' : estimate.isLow ? 'text-amber-400' : 'text-slate-400'
                                  } />
                                  <span className="text-slate-400">
                                    {estimate.fuelAtStart.toFixed(0)}%
                                  </span>
                                  <span className="text-slate-500">→</span>
                                  <span className={
                                    estimate.isCritical ? 'text-red-400 font-medium' :
                                    estimate.isLow ? 'text-amber-400 font-medium' : 'text-slate-300'
                                  }>
                                    {estimate.fuelAtEnd.toFixed(0)}%
                                  </span>
                                  <span className="text-slate-500 ml-1">
                                    ({estimate.movementTime.toFixed(1)}h)
                                  </span>
                                  {estimate.isCritical && (
                                    <span className="flex items-center gap-1 text-red-400 ml-auto">
                                      <AlertTriangle size={10} />
                                      Need resupply!
                                    </span>
                                  )}
                                  {estimate.isLow && !estimate.isCritical && (
                                    <span className="text-amber-400 ml-auto">
                                      Consider resupply point
                                    </span>
                                  )}
                                  {estimate.supplyPointAvailable && (
                                    <span className="text-green-400 ml-1">
                                      (SP at dest)
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
