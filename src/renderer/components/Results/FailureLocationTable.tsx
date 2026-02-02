import { NodeFailureData } from '../../../shared/types';

interface FailureLocationTableProps {
  nodeFailures: NodeFailureData[];
  totalRuns: number;
  onNodeClick?: (nodeId: string) => void;
}

export function FailureLocationTable({
  nodeFailures,
  totalRuns,
  onNodeClick,
}: FailureLocationTableProps) {
  if (nodeFailures.length === 0) {
    return (
      <div className="text-slate-400 text-center py-4">
        No location-specific failures recorded
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-slate-400 border-b border-slate-700">
            <th className="pb-2 pr-4">Location</th>
            <th className="pb-2 pr-2 text-center">Total</th>
            <th className="pb-2 pr-2 text-center">Rate</th>
            <th className="pb-2 pr-1 text-center text-red-400" title="Casualties">CAS</th>
            <th className="pb-2 pr-1 text-center text-orange-400" title="Fuel">FUEL</th>
            <th className="pb-2 pr-1 text-center text-yellow-400" title="Ammo">AMMO</th>
            <th className="pb-2 text-center text-purple-400" title="Time">TIME</th>
          </tr>
        </thead>
        <tbody>
          {nodeFailures.slice(0, 10).map((node) => (
            <tr
              key={node.nodeId}
              className="border-b border-slate-700/50 hover:bg-slate-700/30 cursor-pointer"
              onClick={() => onNodeClick?.(node.nodeId)}
            >
              <td className="py-2 pr-4 font-medium text-white">{node.nodeName}</td>
              <td className="py-2 pr-2 text-center">
                <span
                  className={`px-2 py-0.5 rounded text-xs font-medium ${
                    node.totalFailures > totalRuns * 0.2
                      ? 'bg-red-500/20 text-red-400'
                      : node.totalFailures > totalRuns * 0.1
                      ? 'bg-orange-500/20 text-orange-400'
                      : 'bg-yellow-500/20 text-yellow-400'
                  }`}
                >
                  {node.totalFailures}
                </span>
              </td>
              <td className="py-2 pr-2 text-center text-slate-300">
                {(node.failureRate * 100).toFixed(1)}%
              </td>
              <td className="py-2 pr-1 text-center text-slate-400">
                {node.byType.casualties || '-'}
              </td>
              <td className="py-2 pr-1 text-center text-slate-400">
                {node.byType.fuel || '-'}
              </td>
              <td className="py-2 pr-1 text-center text-slate-400">
                {node.byType.ammo || '-'}
              </td>
              <td className="py-2 text-center text-slate-400">
                {node.byType.time || '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {nodeFailures.length > 10 && (
        <div className="text-slate-400 text-xs mt-2 text-center">
          Showing top 10 of {nodeFailures.length} failure locations
        </div>
      )}
    </div>
  );
}

/**
 * Detailed view for a single node's failure data
 */
interface NodeFailureDetailsProps {
  data: NodeFailureData;
  totalRuns: number;
  onClose?: () => void;
}

export function NodeFailureDetails({ data, totalRuns, onClose }: NodeFailureDetailsProps) {
  const { byType, totalFailures, failureRate } = data;

  // Generate recommendations based on failure types
  const recommendations: string[] = [];

  if (byType.casualties > totalFailures * 0.5) {
    recommendations.push('Consider additional fire support or alternate approach');
  }
  if (byType.fuel > totalFailures * 0.3) {
    recommendations.push('Plan forward refuel point or reduce route distance');
  }
  if (byType.ammo > totalFailures * 0.3) {
    recommendations.push('Pre-position ammunition or reduce engagement tempo');
  }
  if (byType.time > totalFailures * 0.3) {
    recommendations.push('Allocate more time or use faster route');
  }
  if (byType.blocked > totalFailures * 0.2) {
    recommendations.push('Plan alternate routes or breach capability');
  }

  return (
    <div className="bg-slate-800 rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="font-semibold text-white">{data.nodeName}</h4>
          <div className="text-xs text-slate-400 capitalize">
            {data.nodeType.replace('_', ' ')}
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white"
          >
            &times;
          </button>
        )}
      </div>

      {/* Summary */}
      <div className="bg-slate-700/50 rounded p-3 mb-4">
        <div className="text-2xl font-bold text-red-400">{totalFailures}</div>
        <div className="text-xs text-slate-400">
          failures ({(failureRate * 100).toFixed(1)}% of {totalRuns} runs)
        </div>
      </div>

      {/* Breakdown */}
      <div className="mb-4">
        <div className="text-xs text-slate-400 mb-2">Breakdown by Type</div>
        <div className="space-y-2">
          {byType.casualties > 0 && (
            <FailureTypeBar
              label="Casualties"
              count={byType.casualties}
              total={totalFailures}
              color="bg-red-500"
            />
          )}
          {byType.fuel > 0 && (
            <FailureTypeBar
              label="Fuel"
              count={byType.fuel}
              total={totalFailures}
              color="bg-orange-500"
            />
          )}
          {byType.ammo > 0 && (
            <FailureTypeBar
              label="Ammo"
              count={byType.ammo}
              total={totalFailures}
              color="bg-yellow-500"
            />
          )}
          {byType.time > 0 && (
            <FailureTypeBar
              label="Time"
              count={byType.time}
              total={totalFailures}
              color="bg-purple-500"
            />
          )}
          {byType.blocked > 0 && (
            <FailureTypeBar
              label="Blocked"
              count={byType.blocked}
              total={totalFailures}
              color="bg-gray-500"
            />
          )}
        </div>
      </div>

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <div className="text-xs text-slate-300 p-3 bg-blue-500/10 rounded border border-blue-500/20">
          <div className="font-semibold text-blue-400 mb-2">Recommendations:</div>
          <ul className="list-disc list-inside space-y-1">
            {recommendations.map((rec, i) => (
              <li key={i}>{rec}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function FailureTypeBar({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const percentage = (count / total) * 100;

  return (
    <div className="flex items-center gap-2">
      <span className="w-16 text-xs text-slate-300">{label}</span>
      <div className="flex-1 bg-slate-700 rounded-full h-2">
        <div
          className={`${color} h-2 rounded-full`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="text-xs text-slate-400 w-8 text-right">{count}</span>
    </div>
  );
}
