import { useState } from 'react';
import { useScenarioStore } from '../../store';
import { Plus, Trash2, ChevronRight, Layers, Users, AlertTriangle, Target } from 'lucide-react';
import { PhaseEditor } from './PhaseEditor';
import { UnitAssignmentEditor } from './UnitAssignment';
import { AssumptionEditor } from './AssumptionEditor';
import { VictoryConditionsEditor } from './VictoryConditionsEditor';

export function COAPanel() {
  const { scenario, selectedCoaId, addCOA, selectCOA, deleteCOA, updateCOA } =
    useScenarioStore();
  const [newCoaName, setNewCoaName] = useState('');

  const coas = scenario?.coas || [];
  const selectedCoa = coas.find((c) => c.id === selectedCoaId);

  const handleAddCOA = () => {
    if (newCoaName.trim()) {
      addCOA(newCoaName.trim());
      setNewCoaName('');
    }
  };

  return (
    <div className="flex h-full">
      {/* COA List */}
      <div className="w-72 bg-slate-800 border-r border-slate-700 p-4 overflow-y-auto">
        <h3 className="text-sm font-semibold text-slate-300 mb-4">
          Courses of Action
        </h3>

        {/* Add COA form */}
        <div className="flex gap-2 mb-4">
          <input
            type="text"
            value={newCoaName}
            onChange={(e) => setNewCoaName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddCOA()}
            placeholder="New COA name..."
            className="flex-1 bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={handleAddCOA}
            className="p-2 bg-blue-600 hover:bg-blue-700 rounded text-white"
          >
            <Plus size={18} />
          </button>
        </div>

        {/* COA List */}
        <div className="space-y-2">
          {coas.map((coa) => (
            <div
              key={coa.id}
              onClick={() => selectCOA(coa.id)}
              className={`p-3 rounded cursor-pointer transition-colors ${
                selectedCoaId === coa.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ChevronRight size={16} />
                  <span className="text-sm font-medium">{coa.name}</span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteCOA(coa.id);
                  }}
                  className="p-1 hover:bg-red-600 rounded"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {/* COA Summary Stats */}
              <div className="flex items-center gap-3 mt-2 text-xs opacity-80">
                <span className="flex items-center gap-1">
                  <Layers size={12} />
                  {coa.phases.length} phases
                </span>
                <span className="flex items-center gap-1">
                  <Users size={12} />
                  {coa.unitAssignments.length} units
                </span>
                {coa.assumptions.filter((a) => a.impactIfWrong === 'high' || a.impactIfWrong === 'catastrophic').length > 0 && (
                  <span className="flex items-center gap-1 text-red-300">
                    <AlertTriangle size={12} />
                    {coa.assumptions.filter((a) => a.impactIfWrong === 'high' || a.impactIfWrong === 'catastrophic').length}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {coas.length === 0 && (
          <p className="text-sm text-slate-500 text-center mt-8">
            No COAs defined yet. Create one to get started.
          </p>
        )}
      </div>

      {/* COA Details */}
      <div className="flex-1 p-6 overflow-y-auto">
        {selectedCoa ? (
          <div className="max-w-3xl space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">COA Name</label>
                <input
                  type="text"
                  value={selectedCoa.name}
                  onChange={(e) =>
                    updateCOA(selectedCoa.id, { name: e.target.value })
                  }
                  className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex items-end">
                <div className="flex gap-4 text-sm text-slate-400">
                  <span>{selectedCoa.phases.length} phases</span>
                  <span>{selectedCoa.unitAssignments.length} units assigned</span>
                  <span>{selectedCoa.assumptions.length} assumptions</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Description</label>
              <textarea
                value={selectedCoa.description}
                onChange={(e) =>
                  updateCOA(selectedCoa.id, { description: e.target.value })
                }
                rows={3}
                placeholder="Describe this course of action..."
                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Phases Section */}
            <PhaseEditor coaId={selectedCoa.id} phases={selectedCoa.phases} />

            {/* Unit Assignments Section */}
            <UnitAssignmentEditor
              coaId={selectedCoa.id}
              assignments={selectedCoa.unitAssignments}
            />

            {/* Assumptions Section */}
            <AssumptionEditor
              coaId={selectedCoa.id}
              assumptions={selectedCoa.assumptions}
            />

            {/* Victory Conditions Section */}
            <VictoryConditionsEditor
              coaId={selectedCoa.id}
              victoryConditions={selectedCoa.victoryConditions}
            />

            {/* Decision Points (future) */}
            <div className="border border-slate-700 rounded-lg p-4 opacity-60">
              <h4 className="text-sm font-semibold text-slate-300 mb-2">
                Decision Points
              </h4>
              <p className="text-sm text-slate-500">
                Decision points will be available in a future update. These define
                branch plans and contingencies based on battlefield conditions.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-slate-500">
            <div className="text-center">
              <Target className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Select or create a COA to view details</p>
              <p className="text-sm mt-2 text-slate-600">
                COAs define how friendly forces will accomplish the mission
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
