import { Arrow, Group, Text, Line } from 'react-konva';

interface AxisOfAdvanceProps {
  points: number[]; // [x1, y1, x2, y2, ...]
  unitDesignation?: string;
  color?: string;
  strokeWidth?: number;
  isMainEffort?: boolean;
}

/**
 * Axis of Advance arrow for COA visualization
 * Represents the planned movement route of a unit
 */
export function AxisOfAdvance({
  points,
  unitDesignation,
  color = '#3b82f6',
  strokeWidth = 4,
  isMainEffort = false,
}: AxisOfAdvanceProps) {
  if (points.length < 4) return null;

  // Get midpoint for label
  const midIndex = Math.floor(points.length / 2);
  const midX = (points[midIndex - 2] + points[midIndex]) / 2;
  const midY = (points[midIndex - 1] + points[midIndex + 1]) / 2;

  // Main effort arrows are bolder
  const effectiveStrokeWidth = isMainEffort ? strokeWidth * 1.5 : strokeWidth;

  return (
    <Group>
      {/* Main arrow */}
      <Arrow
        points={points}
        stroke={color}
        strokeWidth={effectiveStrokeWidth}
        fill={color}
        pointerLength={15}
        pointerWidth={12}
        lineCap="round"
        lineJoin="round"
      />

      {/* Unit designation label */}
      {unitDesignation && (
        <>
          {/* Label background */}
          <Line
            points={[midX - 25, midY - 12, midX + 25, midY - 12, midX + 25, midY + 5, midX - 25, midY + 5]}
            closed
            fill="#1e293b"
            opacity={0.85}
          />
          <Text
            x={midX - 20}
            y={midY - 8}
            text={unitDesignation}
            fontSize={11}
            fontStyle="bold"
            fill={color}
            padding={2}
          />
        </>
      )}

      {/* Main effort indicator */}
      {isMainEffort && (
        <Text
          x={points[0] - 30}
          y={points[1] - 25}
          text="ME"
          fontSize={10}
          fontStyle="bold"
          fill="#22c55e"
        />
      )}
    </Group>
  );
}

interface DirectionOfAttackProps {
  points: number[];
  color?: string;
  strokeWidth?: number;
}

/**
 * Direction of Attack arrow (simpler, typically dashed)
 */
export function DirectionOfAttack({
  points,
  color = '#22c55e',
  strokeWidth = 3,
}: DirectionOfAttackProps) {
  if (points.length < 4) return null;

  return (
    <Arrow
      points={points}
      stroke={color}
      strokeWidth={strokeWidth}
      fill={color}
      pointerLength={10}
      pointerWidth={8}
      dash={[10, 5]}
      lineCap="round"
      lineJoin="round"
    />
  );
}

interface SupportByFireProps {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  unitDesignation?: string;
}

/**
 * Support by Fire position indicator
 */
export function SupportByFirePosition({
  x,
  y,
  targetX,
  targetY,
  unitDesignation,
}: SupportByFireProps) {
  return (
    <Group>
      {/* Line to engagement area */}
      <Line
        points={[x, y, targetX, targetY]}
        stroke="#f59e0b"
        strokeWidth={2}
        dash={[5, 3]}
      />
      {/* SBF marker */}
      <Arrow
        points={[x, y, targetX, targetY]}
        stroke="#f59e0b"
        strokeWidth={1}
        pointerLength={8}
        pointerWidth={6}
        fill="#f59e0b"
      />
      {unitDesignation && (
        <Text
          x={x - 20}
          y={y + 10}
          text={`SBF: ${unitDesignation}`}
          fontSize={9}
          fill="#f59e0b"
        />
      )}
    </Group>
  );
}
