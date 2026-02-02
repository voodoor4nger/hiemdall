import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';

interface COAComparison {
  coaName: string;
  successRate: number; // 0-1
  avgTime: number;
  avgLosses: number;
}

interface COAComparisonChartProps {
  comparisons: COAComparison[];
}

export function COAComparisonChart({ comparisons }: COAComparisonChartProps) {
  if (comparisons.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-slate-500 text-sm">
        No COA data available
      </div>
    );
  }

  const data = comparisons.map(c => ({
    name: c.coaName.length > 12 ? c.coaName.substring(0, 12) + '...' : c.coaName,
    fullName: c.coaName,
    successRate: c.successRate * 100,
    time: c.avgTime,
    losses: c.avgLosses
  }));

  const getBarColor = (rate: number) => {
    if (rate >= 70) return '#22c55e';
    if (rate >= 50) return '#eab308';
    return '#ef4444';
  };

  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 10, left: 10, bottom: 5 }}>
          <XAxis
            dataKey="name"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            axisLine={{ stroke: '#475569' }}
          />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(v) => `${v}%`}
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
            formatter={(value) => {
              if (typeof value !== 'number') return null;
              return [`${value.toFixed(1)}%`, 'Success Rate'];
            }}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
          />
          <ReferenceLine
            y={70}
            stroke="#22c55e"
            strokeDasharray="3 3"
            label={{ value: '70%', fill: '#22c55e', fontSize: 10, position: 'right' }}
          />
          <Bar dataKey="successRate" radius={[4, 4, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={index} fill={getBarColor(entry.successRate)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
