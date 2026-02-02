import { useState } from 'react';
import { useScenarioStore } from '../../store';
import { Assumption, AssumptionCategory } from '../../../shared/types';
import { Plus, Trash2, AlertTriangle, CheckCircle, HelpCircle, AlertOctagon } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

interface AssumptionEditorProps {
  coaId: string;
  assumptions: Assumption[];
}

const ASSUMPTION_CATEGORIES: { value: AssumptionCategory; label: string }[] = [
  { value: 'enemy', label: 'Enemy' },
  { value: 'friendly_capability', label: 'Friendly Capability' },
  { value: 'terrain', label: 'Terrain' },
  { value: 'weather', label: 'Weather' },
  { value: 'timing', label: 'Timing' },
  { value: 'logistics', label: 'Logistics' },
  { value: 'external_support', label: 'External Support' },
];

const IMPACT_OPTIONS: { value: Assumption['impactIfWrong']; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'catastrophic', label: 'Catastrophic' },
];

export function AssumptionEditor({ coaId, assumptions }: AssumptionEditorProps) {
  const { updateCOA } = useScenarioStore();
  const [newAssumption, setNewAssumption] = useState('');

  const addAssumption = () => {
    if (!newAssumption.trim()) return;

    const assumption: Assumption = {
      id: uuidv4(),
      description: newAssumption.trim(),
      category: 'enemy',
      confidence: 0.7,
      impactIfWrong: 'medium',
    };

    updateCOA(coaId, {
      assumptions: [...assumptions, assumption],
    });
    setNewAssumption('');
  };

  const updateAssumption = (assumptionId: string, updates: Partial<Assumption>) => {
    updateCOA(coaId, {
      assumptions: assumptions.map((a) =>
        a.id === assumptionId ? { ...a, ...updates } : a
      ),
    });
  };

  const deleteAssumption = (assumptionId: string) => {
    updateCOA(coaId, {
      assumptions: assumptions.filter((a) => a.id !== assumptionId),
    });
  };

  const getImpactIcon = (impact: Assumption['impactIfWrong']) => {
    switch (impact) {
      case 'catastrophic':
        return <AlertOctagon size={14} className="text-red-500" />;
      case 'high':
        return <AlertTriangle size={14} className="text-red-400" />;
      case 'medium':
        return <HelpCircle size={14} className="text-yellow-400" />;
      case 'low':
        return <CheckCircle size={14} className="text-green-400" />;
    }
  };

  const getImpactColor = (impact: Assumption['impactIfWrong']) => {
    switch (impact) {
      case 'catastrophic':
        return 'border-red-600/50 bg-red-600/10';
      case 'high':
        return 'border-red-500/50 bg-red-500/10';
      case 'medium':
        return 'border-yellow-500/50 bg-yellow-500/10';
      case 'low':
        return 'border-green-500/50 bg-green-500/10';
    }
  };

  const highImpactCount = assumptions.filter(
    (a) => a.impactIfWrong === 'high' || a.impactIfWrong === 'catastrophic'
  ).length;

  return (
    <div className="border border-slate-700 rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
          <AlertTriangle size={16} />
          Assumptions
        </h4>
        {highImpactCount > 0 && (
          <span className="text-xs text-red-400">
            {highImpactCount} high/catastrophic impact
          </span>
        )}
      </div>

      {/* Add Assumption */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={newAssumption}
          onChange={(e) => setNewAssumption(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addAssumption()}
          placeholder="Add an assumption..."
          className="flex-1 bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={addAssumption}
          disabled={!newAssumption.trim()}
          className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded text-sm"
        >
          <Plus size={16} />
        </button>
      </div>

      {assumptions.length === 0 ? (
        <div className="text-sm text-slate-500 space-y-2">
          <p>No assumptions defined for this COA.</p>
          <p className="text-xs">
            Examples: "Enemy will not receive reinforcements within 6 hours",
            "Bridge at OBJ ALPHA will be intact"
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {assumptions.map((assumption) => (
            <div
              key={assumption.id}
              className={`rounded-lg border p-3 ${getImpactColor(assumption.impactIfWrong)}`}
            >
              {/* Assumption Header */}
              <div className="flex items-start gap-2 mb-2">
                {getImpactIcon(assumption.impactIfWrong)}
                <input
                  type="text"
                  value={assumption.description}
                  onChange={(e) =>
                    updateAssumption(assumption.id, { description: e.target.value })
                  }
                  className="flex-1 bg-transparent border-none text-sm text-white focus:outline-none"
                />
                <button
                  onClick={() => deleteAssumption(assumption.id)}
                  className="p-1 hover:bg-red-600 rounded text-slate-400 hover:text-white"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {/* Assumption Details */}
              <div className="grid grid-cols-3 gap-3 mt-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    value={assumption.category}
                    onChange={(e) =>
                      updateAssumption(assumption.id, {
                        category: e.target.value as AssumptionCategory,
                      })
                    }
                    className="w-full bg-slate-700/50 border border-slate-600 rounded px-2 py-1.5 text-white text-xs"
                  >
                    {ASSUMPTION_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Confidence
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="1"
                    step="0.1"
                    value={assumption.confidence}
                    onChange={(e) =>
                      updateAssumption(assumption.id, {
                        confidence: parseFloat(e.target.value),
                      })
                    }
                    className="w-full bg-slate-700/50 border border-slate-600 rounded px-2 py-1.5 text-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Impact if Wrong
                  </label>
                  <select
                    value={assumption.impactIfWrong}
                    onChange={(e) =>
                      updateAssumption(assumption.id, {
                        impactIfWrong: e.target.value as Assumption['impactIfWrong'],
                      })
                    }
                    className="w-full bg-slate-700/50 border border-slate-600 rounded px-2 py-1.5 text-white text-xs"
                  >
                    {IMPACT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Linked Variable */}
              <div className="mt-3">
                <label className="block text-xs text-slate-400 mb-1">
                  Linked Simulation Variable (optional)
                </label>
                <input
                  type="text"
                  value={assumption.linkedVariable || ''}
                  onChange={(e) =>
                    updateAssumption(assumption.id, {
                      linkedVariable: e.target.value || undefined,
                    })
                  }
                  placeholder="e.g., bridge_intact_OBJ_ALPHA"
                  className="w-full bg-slate-700/50 border border-slate-600 rounded px-2 py-1.5 text-white text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Summary */}
      {assumptions.length > 0 && (
        <div className="mt-4 pt-3 border-t border-slate-700">
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <AlertOctagon size={12} className="text-red-500" />
              {assumptions.filter((a) => a.impactIfWrong === 'catastrophic').length} Catastrophic
            </span>
            <span className="flex items-center gap-1">
              <AlertTriangle size={12} className="text-red-400" />
              {assumptions.filter((a) => a.impactIfWrong === 'high').length} High
            </span>
            <span className="flex items-center gap-1">
              <HelpCircle size={12} className="text-yellow-400" />
              {assumptions.filter((a) => a.impactIfWrong === 'medium').length} Medium
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle size={12} className="text-green-400" />
              {assumptions.filter((a) => a.impactIfWrong === 'low').length} Low
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
