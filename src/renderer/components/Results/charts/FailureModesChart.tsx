import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { FailureMode } from '../../../../shared/types';

interface FailureModesChartProps {
  failureModes: FailureMode[];
}

export function FailureModesChart({ failureModes }: FailureModesChartProps) {
  if (failureModes.length === 0) {
    return (
      <div className="h-40 flex items-center justify-center text-slate-500 text-sm">
        No failures recorded
      </div>
    );
  }

  // Take top 5, sorted by frequency
  const data = failureModes
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 5)
    .map(fm => ({
      name: truncateLabel(fm.description, 20),
      fullName: fm.description,
      value: fm.frequency * 100,
      count: Math.round(fm.frequency * 100) // Approximate count representation
    }));

  return (
    <div className="h-40">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ left: 10, right: 10, top: 5, bottom: 5 }}
        >
          <XAxis
            type="number"
            domain={[0, Math.max(50, Math.ceil(Math.max(...data.map(d => d.value)) / 10) * 10)]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fill: '#94a3b8', fontSize: 10 }}
            axisLine={{ stroke: '#475569' }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={80}
            tick={{ fill: '#94a3b8', fontSize: 10 }}
            axisLine={{ stroke: '#475569' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#1e293b',
              border: '1px solid #475569',
              borderRadius: '4px'
            }}
            labelStyle={{ color: '#e2e8f0' }}
            formatter={(value) => typeof value === 'number' ? [`${value.toFixed(1)}%`, 'Frequency'] : null}
            labelFormatter={(label, payload) => payload?.[0]?.payload?.fullName || label}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]}>
            {data.map((_, index) => (
              <Cell
                key={index}
                fill={index === 0 ? '#dc2626' : index === 1 ? '#ef4444' : '#f87171'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function truncateLabel(label: string, maxLength: number): string {
  if (label.length <= maxLength) return label;
  return label.substring(0, maxLength - 3) + '...';
}
