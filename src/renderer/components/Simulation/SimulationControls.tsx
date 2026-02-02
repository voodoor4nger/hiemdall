import { useState } from 'react';
import { useScenarioStore, useSimulationStore } from '../../store';
import { Play, RotateCcw, Settings, AlertCircle, CheckCircle, PlayCircle } from 'lucide-react';
import { runMonteCarloSimulation, SimulationProgress } from '../../simulation/engine';
import { SimulationConfig } from '../../../shared/types';

export function SimulationControls() {
  const { scenario } = useScenarioStore();
  const {
    isRunning,
    progress,
    currentIteration,
    totalIterations,
    startSimulation,
    updateProgress,
    setResults,
    reset,
  } = useSimulationStore();

  const [iterations, setIterations] = useState(100);
  const [timeStep, setTimeStep] = useState(0.5);
  const [selectedCoaId, setSelectedCoaId] = useState<string | null>(null);
  const [runningAllCoas, setRunningAllCoas] = useState(false);
  const [currentCoaIndex, setCurrentCoaIndex] = useState(0);
  const [lastRunStats, setLastRunStats] = useState<{
    successRate: number;
    avgTime: number;
    avgLosses: number;
  } | null>(null);
  const [allCoasStats, setAllCoasStats] = useState<{
    completed: number;
    total: number;
    results: Array<{ coaName: string; successRate: number }>;
  } | null>(null);

  const coas = scenario?.coas || [];

  // Auto-select first COA if none selected
  if (!selectedCoaId && coas.length > 0) {
    setSelectedCoaId(coas[0].id);
  }

  const selectedCoa = coas.find((c) => c.id === selectedCoaId);

  const canRun =
    scenario &&
    scenario.battlefield.nodes.length > 0 &&
    selectedCoa &&
    selectedCoa.unitAssignments.length > 0;

  const handleStart = async () => {
    if (!canRun || !scenario || !selectedCoa) return;

    const config: SimulationConfig = {
      iterations,
      timeStepHours: timeStep,
    };

    startSimulation(iterations);
    setLastRunStats(null);

    try {
      const results = await runMonteCarloSimulation(
        scenario,
        selectedCoa,
        config,
        (progress: SimulationProgress) => {
          updateProgress(progress.current, progress.total);
        }
      );

      setResults(selectedCoa.id, results);
      setLastRunStats({
        successRate: results.successRate,
        avgTime: results.avgCompletionTime,
        avgLosses: results.avgFriendlyLosses,
      });
    } catch (error) {
      console.error('Simulation error:', error);
      reset();
    }
  };

  const handleRunAllCoas = async () => {
    if (!scenario || coas.length === 0) return;

    // Filter to COAs that have unit assignments
    const runnableCoas = coas.filter(coa => coa.unitAssignments.length > 0);
    if (runnableCoas.length === 0) return;

    const config: SimulationConfig = {
      iterations,
      timeStepHours: timeStep,
    };

    setRunningAllCoas(true);
    setAllCoasStats({ completed: 0, total: runnableCoas.length, results: [] });
    setLastRunStats(null);

    const allResults: Array<{ coaName: string; successRate: number }> = [];

    for (let i = 0; i < runnableCoas.length; i++) {
      const coa = runnableCoas[i];
      setCurrentCoaIndex(i);
      setSelectedCoaId(coa.id);
      startSimulation(iterations);

      try {
        const results = await runMonteCarloSimulation(
          scenario,
          coa,
          config,
          (progress: SimulationProgress) => {
            updateProgress(progress.current, progress.total);
          }
        );

        setResults(coa.id, results);
        allResults.push({ coaName: coa.name, successRate: results.successRate });
        setAllCoasStats({
          completed: i + 1,
          total: runnableCoas.length,
          results: [...allResults],
        });
      } catch (error) {
        console.error(`Simulation error for ${coa.name}:`, error);
        allResults.push({ coaName: coa.name, successRate: -1 }); // -1 indicates error
      }
    }

    setRunningAllCoas(false);
    setCurrentCoaIndex(0);
  };

  const handleReset = () => {
    reset();
    setLastRunStats(null);
    setAllCoasStats(null);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto h-full overflow-y-auto">
      <h2 className="text-xl font-bold text-white mb-6">Monte Carlo Simulation</h2>

      {/* COA Selection */}
      <div className="bg-slate-800 rounded-lg p-6 mb-6">
        <h3 className="text-sm font-semibold text-slate-300 mb-4">
          Select COA to Simulate
        </h3>
        {coas.length === 0 ? (
          <p className="text-sm text-slate-500">
            No COAs defined. Create a COA in the COA Builder first.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {coas.map((coa) => (
              <button
                key={coa.id}
                type="button"
                onClick={() => setSelectedCoaId(coa.id)}
                disabled={isRunning}
                className={`p-3 rounded-lg text-left transition-colors ${
                  selectedCoaId === coa.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                } ${isRunning ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="font-medium">{coa.name}</div>
                <div className="text-xs opacity-80 mt-1">
                  {coa.phases.length} phases • {coa.unitAssignments.length} units
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Configuration */}
      <div className="bg-slate-800 rounded-lg p-6 mb-6">
        <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
          <Settings size={18} />
          Simulation Configuration
        </h3>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Iterations
            </label>
            <input
              type="number"
              min="10"
              max="10000"
              step="10"
              value={iterations}
              onChange={(e) => setIterations(parseInt(e.target.value) || 100)}
              disabled={isRunning}
              className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
            <p className="text-xs text-slate-500 mt-1">
              More iterations = more accurate results
            </p>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Time Step (hours)
            </label>
            <select
              value={timeStep}
              onChange={(e) => setTimeStep(parseFloat(e.target.value))}
              disabled={isRunning}
              className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500 disabled:opacity-50"
            >
              <option value="0.25">15 minutes</option>
              <option value="0.5">30 minutes</option>
              <option value="1">1 hour</option>
              <option value="2">2 hours</option>
            </select>
            <p className="text-xs text-slate-500 mt-1">
              Smaller = more precise, slower
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-500 mt-4">
          Time limits are configured per-COA in the Victory Conditions section
        </p>
      </div>

      {/* Pre-flight Checks */}
      <div className="bg-slate-800 rounded-lg p-6 mb-6">
        <h3 className="text-sm font-semibold text-slate-300 mb-4">
          Pre-flight Checks
        </h3>
        <div className="space-y-2">
          <CheckItem
            label="Battlefield has nodes"
            checked={(scenario?.battlefield.nodes.length ?? 0) > 0}
          />
          <CheckItem
            label="Battlefield has routes"
            checked={(scenario?.battlefield.edges.length ?? 0) > 0}
          />
          <CheckItem
            label="COA selected"
            checked={!!selectedCoa}
          />
          <CheckItem
            label="COA has unit assignments"
            checked={(selectedCoa?.unitAssignments.length ?? 0) > 0}
          />
          <CheckItem
            label="Units have routes defined"
            checked={selectedCoa?.unitAssignments.some((a) => a.route.length > 0)}
          />
          <CheckItem
            label="Objectives defined (with end state)"
            checked={scenario?.battlefield.nodes.some((n) => n.type === 'objective' && n.properties.isEndState)}
          />
        </div>
      </div>

      {/* Progress */}
      {isRunning && (
        <div className="bg-slate-800 rounded-lg p-6 mb-6">
          {runningAllCoas && allCoasStats && (
            <div className="mb-4 pb-4 border-b border-slate-700">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-blue-400">
                  Running All COAs: {coas[currentCoaIndex]?.name}
                </span>
                <span className="text-sm text-slate-400">
                  COA {allCoasStats.completed + 1} / {allCoasStats.total}
                </span>
              </div>
              <div className="w-full bg-slate-700 rounded-full h-2">
                <div
                  className="bg-blue-400 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((allCoasStats.completed) / allCoasStats.total) * 100}%` }}
                />
              </div>
            </div>
          )}
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-slate-300">
              {runningAllCoas ? 'Current COA Progress' : 'Running Simulation...'}
            </span>
            <span className="text-sm text-slate-400">
              {currentIteration} / {totalIterations}
            </span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-3">
            <div
              className="bg-blue-600 h-3 rounded-full transition-all duration-100"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Processing iteration {currentIteration}...
          </p>
        </div>
      )}

      {/* Last Run Results Summary (Single COA) */}
      {lastRunStats && !isRunning && !allCoasStats && (
        <div className="bg-slate-800 rounded-lg p-6 mb-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            {lastRunStats.successRate >= 0.7 ? (
              <CheckCircle className="text-green-500" size={18} />
            ) : lastRunStats.successRate >= 0.4 ? (
              <AlertCircle className="text-yellow-500" size={18} />
            ) : (
              <AlertCircle className="text-red-500" size={18} />
            )}
            Simulation Complete
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-slate-700/50 rounded-lg p-4 text-center">
              <div
                className={`text-2xl font-bold ${
                  lastRunStats.successRate >= 0.7
                    ? 'text-green-400'
                    : lastRunStats.successRate >= 0.4
                    ? 'text-yellow-400'
                    : 'text-red-400'
                }`}
              >
                {(lastRunStats.successRate * 100).toFixed(0)}%
              </div>
              <div className="text-xs text-slate-400 mt-1">Success Rate</div>
            </div>
            <div className="bg-slate-700/50 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-blue-400">
                {lastRunStats.avgTime.toFixed(1)}h
              </div>
              <div className="text-xs text-slate-400 mt-1">Avg. Completion Time</div>
            </div>
            <div className="bg-slate-700/50 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-orange-400">
                {lastRunStats.avgLosses.toFixed(0)}%
              </div>
              <div className="text-xs text-slate-400 mt-1">Avg. Friendly Losses</div>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-4 text-center">
            View detailed analysis in the Results tab
          </p>
        </div>
      )}

      {/* All COAs Results Summary */}
      {allCoasStats && !isRunning && allCoasStats.completed === allCoasStats.total && (
        <div className="bg-slate-800 rounded-lg p-6 mb-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <CheckCircle className="text-green-500" size={18} />
            All COAs Simulated ({allCoasStats.total} COAs)
          </h3>
          <div className="space-y-2">
            {allCoasStats.results.map((result, idx) => (
              <div key={idx} className="flex items-center justify-between bg-slate-700/50 rounded px-4 py-2">
                <span className="text-sm text-white">{result.coaName}</span>
                {result.successRate >= 0 ? (
                  <span
                    className={`text-sm font-medium ${
                      result.successRate >= 0.7
                        ? 'text-green-400'
                        : result.successRate >= 0.4
                        ? 'text-yellow-400'
                        : 'text-red-400'
                    }`}
                  >
                    {(result.successRate * 100).toFixed(0)}% success
                  </span>
                ) : (
                  <span className="text-sm text-red-400">Error</span>
                )}
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-4 text-center">
            View detailed comparison in the Results tab
          </p>
        </div>
      )}

      {/* Controls */}
      <div className="flex gap-4">
        <button
          type="button"
          onClick={handleStart}
          disabled={!canRun || isRunning}
          className={`flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors ${
            canRun && !isRunning
              ? 'bg-green-600 hover:bg-green-700 text-white'
              : 'bg-slate-700 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Play size={20} />
          {isRunning && !runningAllCoas ? 'Running...' : 'Run Selected COA'}
        </button>

        <button
          type="button"
          onClick={handleRunAllCoas}
          disabled={!scenario || coas.filter(c => c.unitAssignments.length > 0).length === 0 || isRunning}
          className={`flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors ${
            scenario && coas.filter(c => c.unitAssignments.length > 0).length > 0 && !isRunning
              ? 'bg-blue-600 hover:bg-blue-700 text-white'
              : 'bg-slate-700 text-slate-500 cursor-not-allowed'
          }`}
        >
          <PlayCircle size={20} />
          {runningAllCoas ? 'Running All...' : `Run All COAs (${coas.filter(c => c.unitAssignments.length > 0).length})`}
        </button>

        <button
          type="button"
          onClick={handleReset}
          disabled={isRunning}
          className="px-6 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium flex items-center gap-2 disabled:opacity-50"
        >
          <RotateCcw size={20} />
          Reset
        </button>
      </div>

      {!canRun && !isRunning && (
        <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg">
          <p className="text-sm text-amber-400 flex items-center gap-2">
            <AlertCircle size={16} />
            {!scenario
              ? 'Create a scenario first'
              : scenario.battlefield.nodes.length === 0
              ? 'Add nodes to the battlefield'
              : !selectedCoa
              ? 'Select a COA to simulate'
              : selectedCoa.unitAssignments.length === 0
              ? 'Add unit assignments to the selected COA'
              : 'Check pre-flight requirements above'}
          </p>
        </div>
      )}
    </div>
  );
}

function CheckItem({ label, checked }: { label: string; checked?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-5 h-5 rounded-full flex items-center justify-center ${
          checked ? 'bg-green-600' : 'bg-slate-600'
        }`}
      >
        {checked && (
          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </div>
      <span className={`text-sm ${checked ? 'text-slate-300' : 'text-slate-500'}`}>
        {label}
      </span>
    </div>
  );
}
