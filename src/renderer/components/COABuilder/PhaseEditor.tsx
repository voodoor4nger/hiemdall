import { useState } from 'react';
import { useScenarioStore } from '../../store';
import { Phase, PhaseCriteria } from '../../../shared/types';
import { Plus, Trash2, ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

interface PhaseEditorProps {
  coaId: string;
  phases: Phase[];
}

export function PhaseEditor({ coaId, phases }: PhaseEditorProps) {
  const { scenario, updateCOA } = useScenarioStore();
  const [expandedPhase, setExpandedPhase] = useState<string | null>(null);

  const nodes = scenario?.battlefield.nodes || [];
  const objectiveNodes = nodes.filter((n) => n.type === 'objective');

  const addPhase = () => {
    const newPhase: Phase = {
      id: uuidv4(),
      name: `Phase ${phases.length + 1}`,
      order: phases.length,
      plannedStartTime: phases.length === 0 ? 0 : phases[phases.length - 1].plannedStartTime + phases[phases.length - 1].plannedDuration,
      plannedDuration: 4,
      successCriteria: [],
      transitionTrigger: 'criteria_met',
    };
    updateCOA(coaId, { phases: [...phases, newPhase] });
    setExpandedPhase(newPhase.id);
  };

  const updatePhase = (phaseId: string, updates: Partial<Phase>) => {
    updateCOA(coaId, {
      phases: phases.map((p) => (p.id === phaseId ? { ...p, ...updates } : p)),
    });
  };

  const deletePhase = (phaseId: string) => {
    updateCOA(coaId, {
      phases: phases
        .filter((p) => p.id !== phaseId)
        .map((p, idx) => ({ ...p, order: idx })),
    });
  };

  const addCriteria = (phaseId: string) => {
    const phase = phases.find((p) => p.id === phaseId);
    if (!phase) return;

    const newCriteria: PhaseCriteria = {
      type: 'control_node',
      targetNodeId: objectiveNodes[0]?.id,
    };

    updatePhase(phaseId, {
      successCriteria: [...phase.successCriteria, newCriteria],
    });
  };

  const updateCriteria = (
    phaseId: string,
    criteriaIndex: number,
    updates: Partial<PhaseCriteria>
  ) => {
    const phase = phases.find((p) => p.id === phaseId);
    if (!phase) return;

    const newCriteria = phase.successCriteria.map((c, i) =>
      i === criteriaIndex ? { ...c, ...updates } : c
    );
    updatePhase(phaseId, { successCriteria: newCriteria });
  };

  const deleteCriteria = (phaseId: string, criteriaIndex: number) => {
    const phase = phases.find((p) => p.id === phaseId);
    if (!phase) return;

    updatePhase(phaseId, {
      successCriteria: phase.successCriteria.filter((_, i) => i !== criteriaIndex),
    });
  };

  const movePhase = (phaseId: string, direction: 'up' | 'down') => {
    const index = phases.findIndex((p) => p.id === phaseId);
    if (
      (direction === 'up' && index === 0) ||
      (direction === 'down' && index === phases.length - 1)
    ) {
      return;
    }

    const newPhases = [...phases];
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    [newPhases[index], newPhases[swapIndex]] = [newPhases[swapIndex], newPhases[index]];

    updateCOA(coaId, {
      phases: newPhases.map((p, idx) => ({ ...p, order: idx })),
    });
  };

  return (
    <div className="border border-slate-700 rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-semibold text-slate-300">Phases</h4>
        <button
          onClick={addPhase}
          className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm"
        >
          <Plus size={14} />
          Add Phase
        </button>
      </div>

      {phases.length === 0 ? (
        <p className="text-sm text-slate-500">
          No phases defined. Add phases to structure your operation timeline.
        </p>
      ) : (
        <div className="space-y-2">
          {phases
            .sort((a, b) => a.order - b.order)
            .map((phase, index) => (
              <div
                key={phase.id}
                className="bg-slate-700/50 rounded-lg border border-slate-600"
              >
                {/* Phase Header */}
                <div
                  className="flex items-center gap-2 p-3 cursor-pointer"
                  onClick={() =>
                    setExpandedPhase(expandedPhase === phase.id ? null : phase.id)
                  }
                >
                  <GripVertical size={16} className="text-slate-500" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs bg-slate-600 px-2 py-0.5 rounded">
                        {index + 1}
                      </span>
                      <span className="text-sm font-medium text-white">
                        {phase.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      H+{phase.plannedStartTime}h → H+
                      {phase.plannedStartTime + phase.plannedDuration}h (
                      {phase.plannedDuration}h duration)
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        movePhase(phase.id, 'up');
                      }}
                      disabled={index === 0}
                      className="p-1 hover:bg-slate-600 rounded disabled:opacity-30"
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        movePhase(phase.id, 'down');
                      }}
                      disabled={index === phases.length - 1}
                      className="p-1 hover:bg-slate-600 rounded disabled:opacity-30"
                    >
                      <ChevronDown size={14} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deletePhase(phase.id);
                      }}
                      className="p-1 hover:bg-red-600 rounded text-slate-400 hover:text-white"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Phase Details (Expanded) */}
                {expandedPhase === phase.id && (
                  <div className="border-t border-slate-600 p-3 space-y-4">
                    {/* Phase Name */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Phase Name
                      </label>
                      <input
                        type="text"
                        value={phase.name}
                        onChange={(e) =>
                          updatePhase(phase.id, { name: e.target.value })
                        }
                        className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm"
                      />
                    </div>

                    {/* Timing */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Start Time (H+hours)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={phase.plannedStartTime}
                          onChange={(e) =>
                            updatePhase(phase.id, {
                              plannedStartTime: parseFloat(e.target.value),
                            })
                          }
                          className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Duration (hours)
                        </label>
                        <input
                          type="number"
                          min="0.5"
                          step="0.5"
                          value={phase.plannedDuration}
                          onChange={(e) =>
                            updatePhase(phase.id, {
                              plannedDuration: parseFloat(e.target.value),
                            })
                          }
                          className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm"
                        />
                      </div>
                    </div>

                    {/* Transition Trigger */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Transition to Next Phase
                      </label>
                      <select
                        value={phase.transitionTrigger}
                        onChange={(e) =>
                          updatePhase(phase.id, {
                            transitionTrigger: e.target.value as Phase['transitionTrigger'],
                          })
                        }
                        className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm"
                      >
                        <option value="criteria_met">When criteria met</option>
                        <option value="time">After duration elapsed</option>
                        <option value="manual">Manual trigger</option>
                      </select>
                    </div>

                    {/* Success Criteria */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs text-slate-400">
                          Success Criteria
                        </label>
                        <button
                          onClick={() => addCriteria(phase.id)}
                          className="text-xs text-blue-400 hover:text-blue-300"
                        >
                          + Add Criteria
                        </button>
                      </div>

                      {phase.successCriteria.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No criteria defined for this phase.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {phase.successCriteria.map((criteria, cIndex) => (
                            <div
                              key={cIndex}
                              className="flex items-center gap-2 bg-slate-700 p-2 rounded"
                            >
                              <select
                                value={criteria.type}
                                onChange={(e) =>
                                  updateCriteria(phase.id, cIndex, {
                                    type: e.target.value as PhaseCriteria['type'],
                                  })
                                }
                                className="bg-slate-600 border border-slate-500 rounded px-2 py-1 text-white text-xs"
                              >
                                <option value="control_node">Control Node</option>
                                <option value="destroy_enemy">Destroy Enemy</option>
                                <option value="time_elapsed">Time Elapsed</option>
                              </select>

                              {criteria.type === 'control_node' && (
                                <select
                                  value={criteria.targetNodeId || ''}
                                  onChange={(e) =>
                                    updateCriteria(phase.id, cIndex, {
                                      targetNodeId: e.target.value,
                                    })
                                  }
                                  className="flex-1 bg-slate-600 border border-slate-500 rounded px-2 py-1 text-white text-xs"
                                >
                                  <option value="">Select node...</option>
                                  {nodes.map((node) => (
                                    <option key={node.id} value={node.id}>
                                      {node.name}
                                    </option>
                                  ))}
                                </select>
                              )}

                              {criteria.type === 'time_elapsed' && (
                                <input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={criteria.targetTime || 0}
                                  onChange={(e) =>
                                    updateCriteria(phase.id, cIndex, {
                                      targetTime: parseFloat(e.target.value),
                                    })
                                  }
                                  placeholder="Hours"
                                  className="w-20 bg-slate-600 border border-slate-500 rounded px-2 py-1 text-white text-xs"
                                />
                              )}

                              <button
                                onClick={() => deleteCriteria(phase.id, cIndex)}
                                className="p-1 hover:bg-red-600 rounded"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ))}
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
