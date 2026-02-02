import { SuccessAggregation, SuccessCorrelation } from '../../../shared/types';
import { TrendingUp, Clock, Target, Users, Sparkles, Route } from 'lucide-react';

interface SuccessAnalysisPanelProps {
  successAggregation: SuccessAggregation;
}

export function SuccessAnalysisPanel({ successAggregation }: SuccessAnalysisPanelProps) {
  const {
    totalSuccesses,
    successRate,
    avgCompletionTime,
    minCompletionTime,
    maxCompletionTime,
    completionTimeStdDev,
    avgLossesOnSuccess,
    minLossesOnSuccess,
    maxLossesOnSuccess: _maxLossesOnSuccess,
    successCorrelations,
    routeSuccessRates,
    nodePerformance: _nodePerformance,
    successInsights,
    luckFactors,
  } = successAggregation;

  return (
    <div className="space-y-6">
      {/* Success Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Successes"
          value={totalSuccesses.toString()}
          subtext={`${(successRate * 100).toFixed(0)}% of runs`}
          color="green"
          icon={<Target size={16} />}
        />
        <StatCard
          label="Avg Time (Success)"
          value={`${avgCompletionTime.toFixed(1)}h`}
          subtext={`${minCompletionTime.toFixed(1)}-${maxCompletionTime.toFixed(1)}h range`}
          icon={<Clock size={16} />}
        />
        <StatCard
          label="Avg Losses (Success)"
          value={`${avgLossesOnSuccess.toFixed(0)}%`}
          subtext={`Best: ${minLossesOnSuccess.toFixed(0)}%`}
          color={avgLossesOnSuccess < 20 ? 'green' : avgLossesOnSuccess < 40 ? 'yellow' : 'red'}
          icon={<Users size={16} />}
        />
        <StatCard
          label="Key Success Factor"
          value={
            successCorrelations[0]?.factorDisplayName
              ? formatFactorShort(successCorrelations[0].factorDisplayName)
              : 'N/A'
          }
          subtext={
            successCorrelations[0]
              ? `+${successCorrelations[0].correlationStrength.toFixed(0)}% correlation`
              : ''
          }
          color="blue"
          icon={<TrendingUp size={16} />}
        />
      </div>

      {/* Success Insights */}
      {successInsights.length > 0 && (
        <div className="bg-slate-800 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Sparkles size={16} className="text-yellow-400" />
            Success Insights
          </h3>
          <div className="space-y-2">
            {successInsights.map((insight, i) => (
              <div key={i} className="text-sm text-slate-300 bg-slate-700/50 rounded p-2">
                {insight}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Success Correlations */}
      <div className="bg-slate-800 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-white mb-3">What Drives Success?</h3>
        <p className="text-sm text-slate-400 mb-4">
          Factors that appeared more often in successful runs vs. failed runs
        </p>

        <div className="space-y-2">
          {successCorrelations.slice(0, 8).map((corr, i) => (
            <CorrelationBar key={i} correlation={corr} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Route Performance */}
        {routeSuccessRates.length > 0 && (
          <div className="bg-slate-800 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Route size={16} className="text-blue-400" />
              Route Performance
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-700">
                    <th className="text-left pb-2">Route</th>
                    <th className="text-center pb-2">Used</th>
                    <th className="text-center pb-2">Success</th>
                  </tr>
                </thead>
                <tbody>
                  {routeSuccessRates.slice(0, 5).map((route, i) => (
                    <tr key={i} className="border-b border-slate-700/50">
                      <td className="py-2 text-white text-xs truncate max-w-[200px]" title={route.routeDescription}>
                        {truncateRoute(route.routeDescription)}
                      </td>
                      <td className="py-2 text-center text-slate-400">{route.timesUsed}</td>
                      <td className="py-2 text-center">
                        <span
                          className={
                            route.successRate > 60
                              ? 'text-green-400'
                              : route.successRate > 40
                              ? 'text-yellow-400'
                              : 'text-red-400'
                          }
                        >
                          {route.successRate.toFixed(0)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Luck Factors */}
        {luckFactors.length > 0 && (
          <div className="bg-slate-800 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <span className="text-lg">🍀</span>
              Luck Factors in Successes
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Low-probability events that contributed to success
            </p>

            <div className="space-y-2">
              {luckFactors.map((luck, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2 bg-slate-700/50 rounded"
                >
                  <span className="text-sm text-white">{luck.description}</span>
                  <span className="text-xs text-slate-400">
                    +{luck.luckContribution.toFixed(0)}% in successes
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Timing Consistency */}
      <div className="bg-slate-800 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-white mb-3">Timing Distribution</h3>
        <div className="flex items-center gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Fastest: {minCompletionTime.toFixed(1)}h</span>
              <span>Avg: {avgCompletionTime.toFixed(1)}h</span>
              <span>Slowest: {maxCompletionTime.toFixed(1)}h</span>
            </div>
            <div className="h-2 bg-slate-700 rounded-full relative overflow-hidden">
              {maxCompletionTime > minCompletionTime ? (
                <>
                  {/* Range bar (std dev) */}
                  <div
                    className="absolute top-0 h-2 bg-green-500/40 rounded-full"
                    style={{
                      left: `${Math.max(0, Math.min(100, ((avgCompletionTime - completionTimeStdDev - minCompletionTime) / (maxCompletionTime - minCompletionTime)) * 100))}%`,
                      width: `${Math.max(0, Math.min(100, ((completionTimeStdDev * 2) / (maxCompletionTime - minCompletionTime)) * 100))}%`,
                    }}
                  />
                  {/* Average marker */}
                  <div
                    className="absolute top-0 h-2 w-1 bg-blue-400 rounded"
                    style={{
                      left: `${Math.max(0, Math.min(99, ((avgCompletionTime - minCompletionTime) / (maxCompletionTime - minCompletionTime)) * 100))}%`,
                    }}
                  />
                </>
              ) : (
                /* All runs completed in same time - show centered marker */
                <div className="absolute top-0 h-2 w-1 bg-blue-400 rounded left-1/2 -translate-x-1/2" />
              )}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Standard deviation: ±{completionTimeStdDev.toFixed(1)}h
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  subtext,
  color,
  icon,
}: {
  label: string;
  value: string;
  subtext?: string;
  color?: 'green' | 'yellow' | 'red' | 'blue';
  icon?: React.ReactNode;
}) {
  const colorClasses = {
    green: 'text-green-400',
    yellow: 'text-yellow-400',
    red: 'text-red-400',
    blue: 'text-blue-400',
  };

  return (
    <div className="bg-slate-800 rounded-lg p-4">
      <div className="flex items-center gap-2 text-slate-400 mb-1">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <div className={`text-xl font-bold ${color ? colorClasses[color] : 'text-white'}`}>
        {value}
      </div>
      {subtext && <div className="text-xs text-slate-500">{subtext}</div>}
    </div>
  );
}

function CorrelationBar({ correlation }: { correlation: SuccessCorrelation }) {
  const isPositive = correlation.correlationStrength > 0;
  const absStrength = Math.min(Math.abs(correlation.correlationStrength), 50);

  return (
    <div className="flex items-center gap-3">
      <span className="w-32 text-sm text-slate-300 truncate" title={correlation.factorDisplayName}>
        {correlation.factorDisplayName}
      </span>

      <div className="flex-1 flex items-center">
        {/* Negative side */}
        <div className="w-1/2 flex justify-end">
          {!isPositive && (
            <div
              className="h-4 bg-red-500 rounded-l"
              style={{ width: `${absStrength * 2}%` }}
            />
          )}
        </div>

        {/* Center line */}
        <div className="w-px h-6 bg-slate-500" />

        {/* Positive side */}
        <div className="w-1/2">
          {isPositive && (
            <div
              className="h-4 bg-green-500 rounded-r"
              style={{ width: `${absStrength * 2}%` }}
            />
          )}
        </div>
      </div>

      <span
        className={`w-16 text-sm text-right ${isPositive ? 'text-green-400' : 'text-red-400'}`}
      >
        {isPositive ? '+' : ''}
        {correlation.correlationStrength.toFixed(0)}%
      </span>
    </div>
  );
}

function formatFactorShort(factor: string): string {
  // Shorten common factor names for the card display
  if (factor.length > 15) {
    return factor.substring(0, 12) + '...';
  }
  return factor;
}

function truncateRoute(route: string): string {
  const parts = route.split(' → ');
  if (parts.length <= 3) return route;
  return `${parts[0]} → ... → ${parts[parts.length - 1]}`;
}
