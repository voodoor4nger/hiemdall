import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

interface SuccessRateChartProps {
  successRate: number; // 0-1
}

export function SuccessRateChart({ successRate }: SuccessRateChartProps) {
  const percentage = successRate * 100;

  const data = [
    { name: 'Success', value: percentage },
    { name: 'Failure', value: 100 - percentage }
  ];

  // Color based on success rate threshold
  const successColor = percentage >= 70
    ? '#22c55e'  // green
    : percentage >= 50
      ? '#eab308'  // yellow
      : '#ef4444'; // red

  const COLORS = [successColor, '#334155']; // success color + slate-700

  return (
    <div className="h-40 relative">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={45}
            outerRadius={60}
            dataKey="value"
            startAngle={90}
            endAngle={-270}
            stroke="none"
          >
            {data.map((_, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index]} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      {/* Center text overlay */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-2xl font-bold ${
          percentage >= 70 ? 'text-green-400' :
          percentage >= 50 ? 'text-yellow-400' : 'text-red-400'
        }`}>
          {percentage.toFixed(0)}%
        </span>
        <span className="text-xs text-slate-400">Success</span>
      </div>
    </div>
  );
}
