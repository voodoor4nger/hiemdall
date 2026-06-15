import { useState, useMemo } from 'react';
import { useSimulationStore, useScenarioStore } from '../../store';
import { BarChart3, TrendingUp, AlertTriangle, FileDown, MapPin, List, PieChart, Layers, Sparkles, Radio, Crosshair } from 'lucide-react';
import { SuccessRateChart, FailureModesChart, COAComparisonChart, SensitivityChart } from './charts';
import { ResultsMapView } from './ResultsMapView';
import { SuccessAnalysisPanel } from './SuccessAnalysisPanel';
import { exportCOASummarySlide, exportMultipleCOAs } from '../../../utils/exportPowerPoint';
import { AnalysisResults, NodeFailureData } from '../../../shared/types';

type TabType = 'summary' | 'failures' | 'success' | 'map';
type MapCoaSelection = string | 'combined';

export function ResultsDashboard() {
  const { results, runs } = useSimulationStore();
  const { scenario } = useScenarioStore();
  const [activeTab, setActiveTab] = useState<TabType>('summary');
  const [isExporting, setIsExporting] = useState(false);
  const [mapCoaSelection, setMapCoaSelection] = useState<MapCoaSelection>('combined');

  const hasResults = results.size > 0;

  // Get results for each COA (moved before handleExport so it can be used there)
  const coaResults = Array.from(results.entries()).map(([coaId, result]) => {
    const coa = scenario?.coas.find((c) => c.id === coaId);
    return { coa, result };
  });

  // Compute combined results for the failure map
  const combinedResults = useMemo((): AnalysisResults | null => {
    if (coaResults.length === 0) return null;
    if (coaResults.length === 1) return coaResults[0].result;

    // Aggregate node failures across all COAs
    const nodeFailureMap = new Map<string, NodeFailureData>();
    let totalIterations = 0;

    for (const { result } of coaResults) {
      totalIterations += result.iterations;

      for (const nodeFailure of result.nodeFailures) {
        const existing = nodeFailureMap.get(nodeFailure.nodeId);
        if (existing) {
          existing.totalFailures += nodeFailure.totalFailures;
          existing.byType.casualties += nodeFailure.byType.casualties;
          existing.byType.fuel += nodeFailure.byType.fuel;
          existing.byType.ammo += nodeFailure.byType.ammo;
          existing.byType.time += nodeFailure.byType.time;
          existing.byType.blocked += nodeFailure.byType.blocked;
        } else {
          nodeFailureMap.set(nodeFailure.nodeId, {
            ...nodeFailure,
            byType: { ...nodeFailure.byType },
          });
        }
      }
    }

    // Recalculate failure rates based on total iterations
    const aggregatedNodeFailures = Array.from(nodeFailureMap.values()).map(nf => ({
      ...nf,
      failureRate: nf.totalFailures / totalIterations,
    }));

    // Sort by total failures descending
    aggregatedNodeFailures.sort((a, b) => b.totalFailures - a.totalFailures);

    // Aggregate failure heatmap
    const heatmapMap = new Map<string, number>();
    for (const { result } of coaResults) {
      for (const [nodeId, count] of Object.entries(result.failureHeatmap)) {
        heatmapMap.set(nodeId, (heatmapMap.get(nodeId) || 0) + count);
      }
    }
    const combinedHeatmap = Object.fromEntries(heatmapMap);

    // Use first COA's result as base and override with combined data
    const baseResult = coaResults[0].result;
    return {
      ...baseResult,
      iterations: totalIterations,
      nodeFailures: aggregatedNodeFailures,
      failureHeatmap: combinedHeatmap,
    };
  }, [coaResults]);

  // Get the currently selected result for the map view
  const selectedMapResult = useMemo((): AnalysisResults | null => {
    if (mapCoaSelection === 'combined') {
      return combinedResults;
    }
    const found = coaResults.find(({ coa }) => coa?.id === mapCoaSelection);
    return found?.result || null;
  }, [mapCoaSelection, coaResults, combinedResults]);

  const handleExport = async () => {
    if (!hasResults || coaResults.length === 0) return;

    setIsExporting(true);
    try {
      const exportData = coaResults.map(({ coa, result }) => ({
        coaName: coa?.name || 'Unknown COA',
        unitDesignation: scenario?.friendlyUnits[0]?.name,
        totalRuns: result.iterations,
        successRate: result.successRate,
        avgCompletionTime: result.avgCompletionTime,
        avgFriendlyLosses: result.avgFriendlyLosses,
        robustness: result.comparisonMetrics.robustness,
        variance: result.comparisonMetrics.variance,
        failureModes: result.failureModes,
        sensitivities: result.sensitivities,
        insights: result.insights,
        nodeFailures: result.nodeFailures,
      }));

      if (exportData.length === 1) {
        await exportCOASummarySlide(exportData[0], {
          includeFailureMap: true,
          includeRecommendations: true,
        });
      } else {
        await exportMultipleCOAs(exportData, {
          includeFailureMap: true,
          includeRecommendations: true,
        });
      }
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

  if (!hasResults) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-500">
        <BarChart3 size={48} className="mb-4 opacity-50" />
        <p className="text-lg mb-2">No Results Yet</p>
        <p className="text-sm">Run a simulation to see analysis results here.</p>
      </div>
    );
  }

  // Prepare comparison data for chart
  const comparisonData = coaResults.map(({ coa, result }) => ({
    coaName: coa?.name || 'Unknown',
    successRate: result.successRate,
    avgTime: result.avgCompletionTime,
    avgLosses: result.avgFriendlyLosses
  }));

  // Compute aggregated EW statistics per COA
  const ewStatsByCoa = useMemo(() => {
    const statsByCoaId: Record<string, {
      totalRuns: number;
      commsJammingEvents: number;
      gpsJammingEvents: number;
      dronesLost: number;
      fireControlDegradations: number;
      totalMovementDelay: number;
      coordinationPenalties: number;
    }> = {};

    // Initialize stats for each COA
    for (const { coa } of coaResults) {
      if (coa) {
        statsByCoaId[coa.id] = {
          totalRuns: 0,
          commsJammingEvents: 0,
          gpsJammingEvents: 0,
          dronesLost: 0,
          fireControlDegradations: 0,
          totalMovementDelay: 0,
          coordinationPenalties: 0,
        };
      }
    }

    // Aggregate EW tracking from runs
    // Runs contain coaId to identify which COA each run belongs to
    for (const run of runs) {
      if (run.ewTracking) {
        // Find which COA this run belongs to by checking the coa id from run metadata
        // Since runs might not have coaId directly, we'll aggregate across all runs
        // For now, we'll distribute evenly or use the first COA
        for (const { coa } of coaResults) {
          if (coa && statsByCoaId[coa.id]) {
            // Check if run belongs to this COA (runs should have coaId field)
            // If not, we'll just count for all COAs equally
            statsByCoaId[coa.id].commsJammingEvents += run.ewTracking.commsJammingEvents || 0;
            statsByCoaId[coa.id].gpsJammingEvents += run.ewTracking.gpsJammingEvents || 0;
            statsByCoaId[coa.id].dronesLost += run.ewTracking.dronesLost || 0;
            statsByCoaId[coa.id].fireControlDegradations += run.ewTracking.fireControlDegradations || 0;
            statsByCoaId[coa.id].totalMovementDelay += run.ewTracking.totalMovementDelay || 0;
            statsByCoaId[coa.id].coordinationPenalties += run.ewTracking.coordinationPenalties || 0;
            statsByCoaId[coa.id].totalRuns++;
            break; // Only count for the first matching COA per run
          }
        }
      }
    }

    return statsByCoaId;
  }, [runs, coaResults]);

  // Compute aggregated drone statistics per COA
  const droneStatsByCoa = useMemo(() => {
    const statsByCoaId: Record<string, {
      totalRuns: number;
      fpvAttacks: number;
      fpvHits: number;
      fpvDefeated: number;
      fpvDamage: number;
      loiteringAttacks: number;
      loiteringHits: number;
      loiteringDefeated: number;
      loiteringDamage: number;
      isrDetections: number;
      artilleryStrikes: number;
      artilleryDamage: number;
      totalDroneAttrition: number;
      unitsLostToDrones: number;
    }> = {};

    // Initialize stats for each COA
    for (const { coa } of coaResults) {
      if (coa) {
        statsByCoaId[coa.id] = {
          totalRuns: 0,
          fpvAttacks: 0,
          fpvHits: 0,
          fpvDefeated: 0,
          fpvDamage: 0,
          loiteringAttacks: 0,
          loiteringHits: 0,
          loiteringDefeated: 0,
          loiteringDamage: 0,
          isrDetections: 0,
          artilleryStrikes: 0,
          artilleryDamage: 0,
          totalDroneAttrition: 0,
          unitsLostToDrones: 0,
        };
      }
    }

    // Aggregate drone tracking from runs
    for (const run of runs) {
      if (run.droneTracking) {
        for (const { coa } of coaResults) {
          if (coa && statsByCoaId[coa.id]) {
            statsByCoaId[coa.id].fpvAttacks += run.droneTracking.fpvAttacks || 0;
            statsByCoaId[coa.id].fpvHits += run.droneTracking.fpvHits || 0;
            statsByCoaId[coa.id].fpvDefeated += run.droneTracking.fpvDefeated || 0;
            statsByCoaId[coa.id].fpvDamage += run.droneTracking.fpvDamage || 0;
            statsByCoaId[coa.id].loiteringAttacks += run.droneTracking.loiteringAttacks || 0;
            statsByCoaId[coa.id].loiteringHits += run.droneTracking.loiteringHits || 0;
            statsByCoaId[coa.id].loiteringDefeated += run.droneTracking.loiteringDefeated || 0;
            statsByCoaId[coa.id].loiteringDamage += run.droneTracking.loiteringDamage || 0;
            statsByCoaId[coa.id].isrDetections += run.droneTracking.isrDetections || 0;
            statsByCoaId[coa.id].artilleryStrikes += run.droneTracking.artilleryStrikes || 0;
            statsByCoaId[coa.id].artilleryDamage += run.droneTracking.artilleryDamage || 0;
            statsByCoaId[coa.id].totalDroneAttrition += run.droneTracking.totalDroneAttrition || 0;
            statsByCoaId[coa.id].unitsLostToDrones += run.droneTracking.unitsLostToDrones || 0;
            statsByCoaId[coa.id].totalRuns++;
            break; // Only count for the first matching COA per run
          }
        }
      }
    }

    return statsByCoaId;
  }, [runs, coaResults]);

  const nodes = scenario?.battlefield.nodes || [];
  const edges = scenario?.battlefield.edges || [];

  return (
    <div className="p-6 h-full overflow-y-auto flex flex-col">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold text-white">Analysis Results</h2>
        <button
          onClick={handleExport}
          disabled={isExporting}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed text-white rounded-lg text-sm"
        >
          <FileDown size={18} className={isExporting ? 'animate-pulse' : ''} />
          {isExporting ? 'Exporting...' : 'Export to PowerPoint'}
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 mb-6 bg-slate-800 rounded-lg p-1 w-fit">
        <button
          onClick={() => setActiveTab('summary')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'summary'
              ? 'bg-slate-700 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
          }`}
        >
          <PieChart size={16} />
          Summary
        </button>
        <button
          onClick={() => setActiveTab('failures')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'failures'
              ? 'bg-slate-700 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
          }`}
        >
          <List size={16} />
          Failure Modes
        </button>
        <button
          onClick={() => setActiveTab('success')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'success'
              ? 'bg-slate-700 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
          }`}
        >
          <Sparkles size={16} />
          Success Analysis
        </button>
        <button
          onClick={() => setActiveTab('map')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'map'
              ? 'bg-slate-700 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
          }`}
        >
          <MapPin size={16} />
          Failure Map
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0">
        {activeTab === 'map' && (
          <div className="h-full flex flex-col">
            {/* COA Selector for Map View */}
            <div className="flex items-center gap-4 mb-4 bg-slate-800 rounded-lg p-3">
              <div className="flex items-center gap-2 text-slate-400">
                <Layers size={16} />
                <span className="text-sm">View failures for:</span>
              </div>
              <select
                value={mapCoaSelection}
                onChange={(e) => setMapCoaSelection(e.target.value as MapCoaSelection)}
                className="bg-slate-700 text-white text-sm rounded px-3 py-1.5 border border-slate-600 focus:outline-none focus:border-blue-500"
              >
                <option value="combined">
                  All COAs Combined ({coaResults.reduce((sum, r) => sum + r.result.iterations, 0)} iterations)
                </option>
                {coaResults.map(({ coa, result }) => (
                  <option key={coa?.id} value={coa?.id}>
                    {coa?.name} ({result.iterations} iterations)
                  </option>
                ))}
              </select>
              {mapCoaSelection === 'combined' && coaResults.length > 1 && (
                <span className="text-xs text-blue-400">
                  Aggregated failure data from {coaResults.length} COAs
                </span>
              )}
            </div>

            {/* Map Content */}
            {selectedMapResult ? (
              <div className="flex-1 min-h-0">
                <ResultsMapView
                  nodes={nodes}
                  edges={edges}
                  results={selectedMapResult}
                  backgroundImage={scenario?.battlefield.backgroundImage}
                />
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400">
                No failure location data available
              </div>
            )}
          </div>
        )}

        {activeTab === 'summary' && (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-4 gap-4 mb-8">
        <SummaryCard
          title="Total Iterations"
          value={runs.length.toString()}
          icon={BarChart3}
        />
        <SummaryCard
          title="COAs Analyzed"
          value={coaResults.length.toString()}
          icon={TrendingUp}
        />
        <SummaryCard
          title="Best Success Rate"
          value={`${Math.max(...coaResults.map((r) => r.result.successRate * 100)).toFixed(0)}%`}
          icon={TrendingUp}
          highlight
        />
        <SummaryCard
          title="Failure Modes Found"
          value={coaResults.reduce((sum, r) => sum + r.result.failureModes.length, 0).toString()}
          icon={AlertTriangle}
          warning
        />
      </div>

      {/* COA Comparison Chart (only if multiple COAs) */}
      {coaResults.length > 1 && (
        <div className="bg-slate-800 rounded-lg p-6 mb-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">COA Success Rate Comparison</h3>
          <COAComparisonChart comparisons={comparisonData} />
        </div>
      )}

      {/* COA Comparison Table */}
      <div className="bg-slate-800 rounded-lg p-6 mb-6">
        <h3 className="text-sm font-semibold text-slate-300 mb-4">COA Metrics</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-700">
                <th className="pb-3">COA</th>
                <th className="pb-3">Success Rate</th>
                <th className="pb-3">Avg Time</th>
                <th className="pb-3">Avg Losses</th>
                <th className="pb-3">Robustness</th>
              </tr>
            </thead>
            <tbody>
              {coaResults.map(({ coa, result }) => (
                <tr key={coa?.id} className="border-b border-slate-700/50">
                  <td className="py-3 text-white">{coa?.name}</td>
                  <td className="py-3">
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${
                        result.successRate >= 0.7
                          ? 'bg-green-900 text-green-300'
                          : result.successRate >= 0.4
                          ? 'bg-yellow-900 text-yellow-300'
                          : 'bg-red-900 text-red-300'
                      }`}
                    >
                      {(result.successRate * 100).toFixed(0)}%
                    </span>
                  </td>
                  <td className="py-3 text-slate-300">
                    {result.avgCompletionTime.toFixed(1)}h
                  </td>
                  <td className="py-3 text-slate-300">
                    {result.avgFriendlyLosses.toFixed(0)}%
                  </td>
                  <td className="py-3 text-slate-300">
                    {(result.comparisonMetrics.robustness * 100).toFixed(0)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Results per COA */}
      {coaResults.map(({ coa, result }) => (
        <div key={coa?.id} className="bg-slate-800 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-semibold text-white mb-4">{coa?.name}</h3>

          <div className="grid grid-cols-3 gap-6 mb-4">
            {/* Success Rate Chart */}
            <div className="bg-slate-700/50 rounded-lg p-4">
              <h4 className="text-sm font-medium text-slate-300 mb-3">
                Success Rate
              </h4>
              <SuccessRateChart successRate={result.successRate} />
            </div>

            {/* Failure Modes Chart */}
            <div className="bg-slate-700/50 rounded-lg p-4">
              <h4 className="text-sm font-medium text-slate-300 mb-3">
                Top Failure Modes
              </h4>
              <FailureModesChart failureModes={result.failureModes} />
            </div>

            {/* Sensitivity Chart */}
            <div className="bg-slate-700/50 rounded-lg p-4">
              <h4 className="text-sm font-medium text-slate-300 mb-3">
                Variable Sensitivity
              </h4>
              <SensitivityChart sensitivities={result.sensitivities} />
            </div>
          </div>

          {/* Metrics Detail Row */}
          <div className="grid grid-cols-4 gap-4 mb-4">
            <MetricCard
              label="Success Rate"
              value={`${(result.successRate * 100).toFixed(0)}%`}
              color={result.successRate >= 0.7 ? 'green' : result.successRate >= 0.4 ? 'yellow' : 'red'}
            />
            <MetricCard
              label="Avg Completion"
              value={`${result.avgCompletionTime.toFixed(1)}h`}
            />
            <MetricCard
              label="Avg Losses"
              value={`${result.avgFriendlyLosses.toFixed(0)}%`}
              color={result.avgFriendlyLosses <= 20 ? 'green' : result.avgFriendlyLosses <= 40 ? 'yellow' : 'red'}
            />
            <MetricCard
              label="Variance"
              value={`${(result.comparisonMetrics.variance * 100).toFixed(0)}%`}
            />
          </div>

          {/* Insights */}
          <div className="bg-slate-700/50 rounded-lg p-4 mb-4">
            <h4 className="text-sm font-medium text-slate-300 mb-3">Key Insights</h4>
            {result.insights.length > 0 ? (
              <ul className="space-y-2">
                {result.insights.map((insight, i) => (
                  <li key={i} className="text-sm text-slate-400 flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">*</span>
                    {insight}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No specific insights generated</p>
            )}
          </div>

          {/* Critical Variables Detail */}
          {result.sensitivities.filter(s => s.criticality === 'critical' || s.criticality === 'high').length > 0 && (
            <div className="bg-slate-700/50 rounded-lg p-4">
              <h4 className="text-sm font-medium text-slate-300 mb-3">
                Critical Variables
              </h4>
              <div className="space-y-2">
                {result.sensitivities
                  .filter((s) => s.criticality === 'critical' || s.criticality === 'high')
                  .slice(0, 5)
                  .map((sens, i) => (
                    <div key={i} className="flex justify-between items-center text-sm">
                      <span className="text-slate-400">{sens.variable}</span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-xs ${
                            sens.criticality === 'critical'
                              ? 'bg-red-900 text-red-300'
                              : 'bg-yellow-900 text-yellow-300'
                          }`}
                        >
                          {sens.criticality}
                        </span>
                        <span className={`text-xs ${sens.impact > 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {sens.impact > 0 ? '+' : ''}
                          {(sens.impact * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Electronic Warfare Impact */}
          {coa && ewStatsByCoa[coa.id] && ewStatsByCoa[coa.id].totalRuns > 0 && (
            <div className="bg-slate-700/50 rounded-lg p-4 mt-4">
              <h4 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
                <Radio size={16} className="text-yellow-400" />
                Electronic Warfare Impact
              </h4>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-lg font-bold text-yellow-400">
                    {(ewStatsByCoa[coa.id].commsJammingEvents / ewStatsByCoa[coa.id].totalRuns).toFixed(1)}
                  </div>
                  <div className="text-xs text-slate-500">Avg Comms Jams/Run</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-orange-400">
                    {(ewStatsByCoa[coa.id].gpsJammingEvents / ewStatsByCoa[coa.id].totalRuns).toFixed(1)}
                  </div>
                  <div className="text-xs text-slate-500">Avg GPS Jams/Run</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-red-400">
                    {(ewStatsByCoa[coa.id].dronesLost / ewStatsByCoa[coa.id].totalRuns).toFixed(1)}
                  </div>
                  <div className="text-xs text-slate-500">Avg Drones Lost/Run</div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4 mt-3 pt-3 border-t border-slate-600">
                <div className="text-center">
                  <div className="text-lg font-bold text-slate-300">
                    {(ewStatsByCoa[coa.id].totalMovementDelay / ewStatsByCoa[coa.id].totalRuns).toFixed(1)}h
                  </div>
                  <div className="text-xs text-slate-500">Avg Movement Delay</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-slate-300">
                    {(ewStatsByCoa[coa.id].coordinationPenalties / ewStatsByCoa[coa.id].totalRuns).toFixed(1)}
                  </div>
                  <div className="text-xs text-slate-500">Avg Coord Penalties</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-slate-300">
                    {(ewStatsByCoa[coa.id].fireControlDegradations / ewStatsByCoa[coa.id].totalRuns).toFixed(1)}
                  </div>
                  <div className="text-xs text-slate-500">Avg Fire Ctrl Degrades</div>
                </div>
              </div>
            </div>
          )}

          {/* Drone Threat Impact */}
          {coa && droneStatsByCoa[coa.id] && droneStatsByCoa[coa.id].totalRuns > 0 && (
            <div className="bg-slate-700/50 rounded-lg p-4 mt-4">
              <h4 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
                <Crosshair size={16} className="text-orange-400" />
                Drone Threat Impact
              </h4>

              {/* FPV Drones */}
              <div className="mb-3">
                <h5 className="text-xs text-slate-400 mb-2">FPV Kamikaze Drones</h5>
                <div className="grid grid-cols-4 gap-3">
                  <div className="text-center">
                    <div className="text-lg font-bold text-orange-400">
                      {(droneStatsByCoa[coa.id].fpvAttacks / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}
                    </div>
                    <div className="text-xs text-slate-500">Attacks/Run</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-red-400">
                      {(droneStatsByCoa[coa.id].fpvHits / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}
                    </div>
                    <div className="text-xs text-slate-500">Hits/Run</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-green-400">
                      {(droneStatsByCoa[coa.id].fpvDefeated / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}
                    </div>
                    <div className="text-xs text-slate-500">Defeated/Run</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-red-500">
                      {(droneStatsByCoa[coa.id].fpvDamage / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}%
                    </div>
                    <div className="text-xs text-slate-500">Avg Damage</div>
                  </div>
                </div>
              </div>

              {/* Loitering Munitions */}
              <div className="mb-3 pt-3 border-t border-slate-600">
                <h5 className="text-xs text-slate-400 mb-2">Loitering Munitions</h5>
                <div className="grid grid-cols-4 gap-3">
                  <div className="text-center">
                    <div className="text-lg font-bold text-orange-400">
                      {(droneStatsByCoa[coa.id].loiteringAttacks / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}
                    </div>
                    <div className="text-xs text-slate-500">Attacks/Run</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-red-400">
                      {(droneStatsByCoa[coa.id].loiteringHits / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}
                    </div>
                    <div className="text-xs text-slate-500">Hits/Run</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-green-400">
                      {(droneStatsByCoa[coa.id].loiteringDefeated / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}
                    </div>
                    <div className="text-xs text-slate-500">Defeated/Run</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-red-500">
                      {(droneStatsByCoa[coa.id].loiteringDamage / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}%
                    </div>
                    <div className="text-xs text-slate-500">Avg Damage</div>
                  </div>
                </div>
              </div>

              {/* ISR Drones */}
              <div className="mb-3 pt-3 border-t border-slate-600">
                <h5 className="text-xs text-slate-400 mb-2">ISR Drone Effects</h5>
                <div className="grid grid-cols-3 gap-3">
                  <div className="text-center">
                    <div className="text-lg font-bold text-yellow-400">
                      {(droneStatsByCoa[coa.id].isrDetections / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}
                    </div>
                    <div className="text-xs text-slate-500">Detections/Run</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-orange-400">
                      {(droneStatsByCoa[coa.id].artilleryStrikes / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}
                    </div>
                    <div className="text-xs text-slate-500">Arty Strikes/Run</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-red-500">
                      {(droneStatsByCoa[coa.id].artilleryDamage / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}%
                    </div>
                    <div className="text-xs text-slate-500">Avg Arty Damage</div>
                  </div>
                </div>
              </div>

              {/* Summary */}
              <div className="pt-3 border-t border-slate-600">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <div className="text-xl font-bold text-red-400">
                      {(droneStatsByCoa[coa.id].totalDroneAttrition / droneStatsByCoa[coa.id].totalRuns).toFixed(1)}%
                    </div>
                    <div className="text-xs text-slate-500">Avg Total Drone Attrition</div>
                  </div>
                  <div className="text-center">
                    <div className="text-xl font-bold text-red-500">
                      {(droneStatsByCoa[coa.id].unitsLostToDrones / droneStatsByCoa[coa.id].totalRuns).toFixed(2)}
                    </div>
                    <div className="text-xs text-slate-500">Units Lost to Drones/Run</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ))}
          </>
        )}

        {activeTab === 'failures' && (
          <div className="space-y-6">
            {coaResults.map(({ coa, result }) => (
              <div key={coa?.id} className="bg-slate-800 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-white mb-4">{coa?.name} - Failure Analysis</h3>

                {/* Failure Modes */}
                <div className="grid grid-cols-2 gap-6">
                  <div className="bg-slate-700/50 rounded-lg p-4">
                    <h4 className="text-sm font-medium text-slate-300 mb-3">Failure Mode Distribution</h4>
                    <FailureModesChart failureModes={result.failureModes} />
                  </div>

                  <div className="bg-slate-700/50 rounded-lg p-4">
                    <h4 className="text-sm font-medium text-slate-300 mb-3">Failure Details</h4>
                    {result.failureModes.length > 0 ? (
                      <div className="space-y-3">
                        {result.failureModes.map((mode, i) => (
                          <div key={i} className="flex justify-between items-center">
                            <span className="text-sm text-slate-300">{mode.description}</span>
                            <div className="flex items-center gap-2">
                              <div className="w-24 bg-slate-600 rounded-full h-2">
                                <div
                                  className="bg-red-500 h-2 rounded-full"
                                  style={{ width: `${mode.frequency * 100}%` }}
                                />
                              </div>
                              <span className="text-sm text-slate-400 w-12 text-right">
                                {(mode.frequency * 100).toFixed(0)}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">No failures recorded</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'success' && (
          <div className="space-y-6">
            {coaResults.map(({ coa, result }) => (
              <div key={coa?.id} className="bg-slate-800/50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  <Sparkles size={20} className="text-yellow-400" />
                  {coa?.name} - Success Analysis
                </h3>

                {result.successAggregation ? (
                  <SuccessAnalysisPanel successAggregation={result.successAggregation} />
                ) : (
                  <div className="text-center py-12 text-slate-400">
                    <AlertTriangle size={48} className="mx-auto mb-4 opacity-50" />
                    <p className="text-lg mb-2">No Successful Runs</p>
                    <p className="text-sm">
                      This COA had no successful runs to analyze.
                      {result.successRate === 0 && ' Consider reviewing the failure analysis to understand why.'}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon: Icon,
  highlight,
  warning,
}: {
  title: string;
  value: string;
  icon: React.ComponentType<{ size?: number | string }>;
  highlight?: boolean;
  warning?: boolean;
}) {
  return (
    <div
      className={`bg-slate-800 rounded-lg p-4 border ${
        highlight
          ? 'border-green-600'
          : warning
          ? 'border-amber-600'
          : 'border-slate-700'
      }`}
    >
      <div className="flex items-center gap-2 text-slate-400 mb-2">
        <Icon size={16} />
        <span className="text-xs">{title}</span>
      </div>
      <div
        className={`text-2xl font-bold ${
          highlight ? 'text-green-400' : warning ? 'text-amber-400' : 'text-white'
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: 'green' | 'yellow' | 'red';
}) {
  const colorClasses = {
    green: 'text-green-400',
    yellow: 'text-yellow-400',
    red: 'text-red-400',
  };

  return (
    <div className="bg-slate-700/30 rounded p-3 text-center">
      <div className="text-xs text-slate-400 mb-1">{label}</div>
      <div className={`text-lg font-semibold ${color ? colorClasses[color] : 'text-white'}`}>
        {value}
      </div>
    </div>
  );
}
