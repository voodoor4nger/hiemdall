import { useScenarioStore } from '../../store';
import { VictoryConditions } from '../../../shared/types';
import { Target, Clock, AlertTriangle, CheckCircle2, Circle } from 'lucide-react';

interface VictoryConditionsEditorProps {
  coaId: string;
  victoryConditions: VictoryConditions | undefined;
}

export function VictoryConditionsEditor({
  coaId,
  victoryConditions,
}: VictoryConditionsEditorProps) {
  const { scenario, updateCOA } = useScenarioStore();

  if (!scenario) return null;

  // Get all objective-type nodes
  const objectiveNodes = scenario.battlefield.nodes.filter(
    (n) => n.type === 'objective' || n.properties.isEndState
  );

  // Get the current COA to check which objectives have units assigned
  const currentCOA = scenario.coas.find((c) => c.id === coaId);
  const targetedObjectives = new Set<string>();

  if (currentCOA) {
    // Find the final destination of each unit's route
    currentCOA.unitAssignments.forEach((assignment) => {
      if (assignment.route.length > 0) {
        const lastSegment = assignment.route[assignment.route.length - 1];
        const edge = scenario.battlefield.edges.find((e) => e.id === lastSegment.edgeId);
        if (edge) {
          // Find the unit's current position to determine direction
          const unit = (scenario.friendlyUnits || []).find((u) => u.id === assignment.unitId);
          const startNode = unit?.currentNodeId;
          const targetNode =
            edge.sourceNodeId === startNode ? edge.targetNodeId : edge.targetNodeId;
          targetedObjectives.add(targetNode);
          targetedObjectives.add(edge.sourceNodeId);
          targetedObjectives.add(edge.targetNodeId);
        }
      }
    });
  }

  // Default victory conditions if none exist
  const conditions: VictoryConditions = victoryConditions || {
    requiredObjectives: objectiveNodes.map((n) => n.id),
    conditionType: 'all',
    timeLimit: null,
  };

  const updateVictoryConditions = (updates: Partial<VictoryConditions>) => {
    updateCOA(coaId, {
      victoryConditions: { ...conditions, ...updates },
    });
  };

  const toggleObjective = (nodeId: string) => {
    const current = conditions.requiredObjectives;
    const updated = current.includes(nodeId)
      ? current.filter((id) => id !== nodeId)
      : [...current, nodeId];

    updateVictoryConditions({ requiredObjectives: updated });
  };

  const requiredWithoutAssignment = conditions.requiredObjectives.filter(
    (nodeId) => !targetedObjectives.has(nodeId)
  );

  return (
    <div className="border border-slate-700 rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
          <Target size={16} />
          Victory Conditions
        </h4>
        {requiredWithoutAssignment.length > 0 && (
          <span className="text-xs text-yellow-400 flex items-center gap-1">
            <AlertTriangle size={12} />
            {requiredWithoutAssignment.length} objective(s) without unit assigned
          </span>
        )}
      </div>

      {/* Required Objectives Selection */}
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-2">
          Required Objectives for Mission Success:
        </label>

        {objectiveNodes.length === 0 ? (
          <div className="text-sm text-slate-500 bg-slate-800/50 rounded p-3">
            No objective nodes defined. Add nodes with type "objective" or mark nodes as "End
            State" in the battlefield editor.
          </div>
        ) : (
          <div className="space-y-2">
            {objectiveNodes.map((obj) => {
              const isRequired = conditions.requiredObjectives.includes(obj.id);
              const isTargeted = targetedObjectives.has(obj.id);

              return (
                <div
                  key={obj.id}
                  className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors ${
                    isRequired
                      ? 'bg-blue-500/20 border border-blue-500/50'
                      : 'bg-slate-700/50 border border-slate-600/50 hover:bg-slate-700'
                  }`}
                  onClick={() => toggleObjective(obj.id)}
                >
                  <label className="flex items-center gap-2 cursor-pointer">
                    {isRequired ? (
                      <CheckCircle2 size={16} className="text-blue-400" />
                    ) : (
                      <Circle size={16} className="text-slate-500" />
                    )}
                    <span className="text-sm text-white">{obj.name}</span>
                  </label>

                  <div className="flex items-center gap-2">
                    {/* Warning if required but not targeted */}
                    {isRequired && !isTargeted && (
                      <span className="text-xs text-yellow-400 flex items-center gap-1">
                        <AlertTriangle size={12} />
                        No unit assigned
                      </span>
                    )}

                    {/* Show if unit targets this */}
                    {isTargeted && (
                      <span className="text-xs text-green-400 flex items-center gap-1">
                        <CheckCircle2 size={12} />
                        Targeted
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Condition Type */}
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-2">Condition Type:</label>
        <div className="flex gap-4">
          <label
            className={`flex items-center gap-2 cursor-pointer p-2 rounded border ${
              conditions.conditionType === 'all'
                ? 'bg-blue-500/20 border-blue-500/50'
                : 'bg-slate-700/50 border-slate-600/50'
            }`}
          >
            <input
              type="radio"
              name={`conditionType-${coaId}`}
              checked={conditions.conditionType === 'all'}
              onChange={() => updateVictoryConditions({ conditionType: 'all' })}
              className="sr-only"
            />
            <span className="text-sm text-white">All Selected</span>
            <span className="text-xs text-slate-400">(capture every objective)</span>
          </label>
          <label
            className={`flex items-center gap-2 cursor-pointer p-2 rounded border ${
              conditions.conditionType === 'any'
                ? 'bg-blue-500/20 border-blue-500/50'
                : 'bg-slate-700/50 border-slate-600/50'
            }`}
          >
            <input
              type="radio"
              name={`conditionType-${coaId}`}
              checked={conditions.conditionType === 'any'}
              onChange={() => updateVictoryConditions({ conditionType: 'any' })}
              className="sr-only"
            />
            <span className="text-sm text-white">Any Selected</span>
            <span className="text-xs text-slate-400">(capture at least one)</span>
          </label>
        </div>
      </div>

      {/* Time Limit - Optional */}
      <div className="mb-4">
        <label
          className="flex items-center gap-2 cursor-pointer mb-2"
          onClick={() =>
            updateVictoryConditions({
              timeLimit: conditions.timeLimit !== null ? null : 24,
            })
          }
        >
          <div
            className={`w-4 h-4 rounded border flex items-center justify-center ${
              conditions.timeLimit !== null
                ? 'bg-blue-500 border-blue-500'
                : 'border-slate-500 bg-slate-700'
            }`}
          >
            {conditions.timeLimit !== null && (
              <CheckCircle2 size={12} className="text-white" />
            )}
          </div>
          <Clock size={12} className="text-slate-400" />
          <span className="text-sm text-white">Enable time limit</span>
        </label>

        {conditions.timeLimit !== null ? (
          <div className="ml-6 flex items-center gap-2">
            <input
              type="number"
              value={conditions.timeLimit}
              onChange={(e) =>
                updateVictoryConditions({
                  timeLimit: parseInt(e.target.value) || 24,
                })
              }
              className="w-24 bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
              min={1}
              max={500}
            />
            <span className="text-xs text-slate-500">
              hours ({(conditions.timeLimit / 24).toFixed(1)} days)
            </span>
          </div>
        ) : (
          <p className="ml-6 text-xs text-slate-500">
            Mission continues until objectives captured or force cannot continue
          </p>
        )}
      </div>

      {/* Validation Warning */}
      {conditions.requiredObjectives.length === 0 && (
        <div className="mt-4 p-2 bg-yellow-500/20 border border-yellow-500/50 rounded text-yellow-400 text-sm flex items-center gap-2">
          <AlertTriangle size={14} />
          No objectives selected - mission will succeed without capturing any objectives
        </div>
      )}

      {/* Summary */}
      <div className="mt-4 pt-3 border-t border-slate-700">
        <div className="text-xs text-slate-400">
          <span className="font-medium text-slate-300">Summary: </span>
          {conditions.requiredObjectives.length === 0 ? (
            <span className="text-yellow-400">No objectives required</span>
          ) : conditions.conditionType === 'all' ? (
            <span>
              Must capture{' '}
              <span className="text-blue-400">
                all {conditions.requiredObjectives.length} selected objective
                {conditions.requiredObjectives.length !== 1 ? 's' : ''}
              </span>
              {conditions.timeLimit !== null ? (
                <>
                  {' '}within{' '}
                  <span className="text-blue-400">{conditions.timeLimit} hours</span>
                </>
              ) : (
                <span className="text-slate-500"> (no time limit)</span>
              )}
            </span>
          ) : (
            <span>
              Must capture{' '}
              <span className="text-blue-400">
                at least 1 of {conditions.requiredObjectives.length} selected objective
                {conditions.requiredObjectives.length !== 1 ? 's' : ''}
              </span>
              {conditions.timeLimit !== null ? (
                <>
                  {' '}within{' '}
                  <span className="text-blue-400">{conditions.timeLimit} hours</span>
                </>
              ) : (
                <span className="text-slate-500"> (no time limit)</span>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
