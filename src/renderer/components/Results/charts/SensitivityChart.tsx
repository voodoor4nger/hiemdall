import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { SensitivityResult } from '../../../../shared/types';

interface SensitivityChartProps {
  sensitivities: SensitivityResult[];
}

export function SensitivityChart({ sensitivities }: SensitivityChartProps) {
  if (sensitivities.length === 0) {
    return (
      <div className="h-40 flex items-center justify-center text-slate-500 text-sm">
        No sensitivity data available
      </div>
    );
  }

  // Sort by absolute impact and take top 6
  const data = sensitivities
    .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
    .slice(0, 6)
    .map(s => ({
      name: formatVariable(s.variable),
      fullName: s.variable,
      impact: s.impact * 100, // Convert to percentage points
      criticality: s.criticality
    }));

  const getColor = (criticality: string) => {
    switch (criticality) {
      case 'critical': return '#dc2626';
      case 'high': return '#f97316';
      case 'medium': return '#eab308';
      default: return '#6b7280';
    }
  };

  // Calculate domain based on data
  const maxAbsImpact = Math.max(...data.map(d => Math.abs(d.impact)));
  const domain = Math.ceil(maxAbsImpact / 10) * 10;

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
            domain={[-domain, domain]}
            tickFormatter={(v) => `${v > 0 ? '+' : ''}${v}%`}
            tick={{ fill: '#94a3b8', fontSize: 10 }}
            axisLine={{ stroke: '#475569' }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={90}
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
              return [`${value > 0 ? '+' : ''}${value.toFixed(1)}%`, 'Impact on Success Rate'];
            }}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
          />
          <ReferenceLine x={0} stroke="#64748b" />
          <Bar dataKey="impact" radius={4}>
            {data.map((entry, index) => (
              <Cell key={index} fill={getColor(entry.criticality)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function formatVariable(variable: string): string {
  // Common variable name mappings
  const labels: Record<string, string> = {
    'weather_degraded': 'Weather',
    'enemy_presence': 'Enemy Present',
    'bridge_intact': 'Bridge Status',
    'cas_available': 'CAS Available',
    'artillery_available': 'Artillery',
    'enemy_strength': 'Enemy Strength',
    'friction_events': 'Friction Events',
    'night_operations': 'Night Ops',
    'supply_available': 'Supply Status'
  };

  // Check for exact match first
  if (labels[variable]) return labels[variable];

  // Check for partial matches
  for (const [key, value] of Object.entries(labels)) {
    if (variable.toLowerCase().includes(key.replace('_', ''))) {
      return value;
    }
  }

  // Default: format the variable name
  return variable
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .substring(0, 15);
}
