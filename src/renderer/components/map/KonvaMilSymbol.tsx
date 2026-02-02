import { useEffect, useRef, useMemo } from 'react';
import { Image as KonvaImage, Group, Text, Circle } from 'react-konva';
import Konva from 'konva';
import {
  createFriendlyUnitSymbol,
  createHostileUnitSymbol,
  mapOPFORTemplateToSIDC,
  mapFriendlyTemplateToSIDC,
  getSymbolAnchor,
} from '../../../utils/milSymbols';

// Control measure styling - simple circles with labels
const CONTROL_MEASURE_STYLES: Record<string, { fill: string; stroke: string; label: string; textColor: string }> = {
  objective: { fill: '#ffffff', stroke: '#1e293b', label: 'OBJ', textColor: '#1e293b' },
  phase_line: { fill: '#22c55e', stroke: '#166534', label: 'PL', textColor: '#ffffff' },
  assembly_area: { fill: '#60a5fa', stroke: '#1e40af', label: 'AA', textColor: '#1e293b' },
  nai: { fill: '#fbbf24', stroke: '#92400e', label: 'NAI', textColor: '#1e293b' },
  key_terrain: { fill: '#a78bfa', stroke: '#5b21b6', label: 'KT', textColor: '#ffffff' },
  crossing_site: { fill: '#38bdf8', stroke: '#0369a1', label: 'X', textColor: '#1e293b' },
  supply_point: { fill: '#f472b6', stroke: '#9d174d', label: 'SP', textColor: '#1e293b' },
  checkpoint: { fill: '#fb923c', stroke: '#9a3412', label: 'CP', textColor: '#1e293b' },
};

interface KonvaSymbolProps {
  x: number;
  y: number;
  type: 'friendly' | 'hostile' | 'control';
  templateId?: string;
  nodeType?: string;
  designation?: string;
  size?: number;
  isSelected?: boolean;
  draggable?: boolean;
  onClick?: () => void;
  onDragStart?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd?: (x: number, y: number, e: Konva.KonvaEventObject<DragEvent>) => void;
}

/**
 * Konva-compatible military symbol component
 * Uses milsymbol's canvas output for unit symbols
 * Uses simple labeled circles for control measures
 */
export function KonvaMilSymbol({
  x,
  y,
  type,
  templateId,
  nodeType,
  designation,
  size = 35,
  isSelected = false,
  draggable = false,
  onClick,
  onDragStart,
  onDragEnd,
}: KonvaSymbolProps) {
  const imageRef = useRef<Konva.Image>(null);
  const groupRef = useRef<Konva.Group>(null);

  // For control measures, use simple circles with labels
  if (type === 'control') {
    const style = CONTROL_MEASURE_STYLES[nodeType || 'objective'] || CONTROL_MEASURE_STYLES.objective;
    const effectiveSize = isSelected ? size * 1.2 : size;
    const radius = effectiveSize / 2;

    return (
      <Group
        ref={groupRef}
        x={x}
        y={y}
        draggable={draggable}
        onClick={onClick}
        onTap={onClick}
        onDragStart={(e) => {
          e.cancelBubble = true;
          onDragStart?.(e);
        }}
        onDragEnd={(e) => {
          e.cancelBubble = true;
          const node = e.target;
          const newX = node.x();
          const newY = node.y();
          // Reset position since we're reporting the new position
          node.position({ x: 0, y: 0 });
          onDragEnd?.(newX, newY, e);
        }}
      >
        <Circle
          radius={radius}
          fill={style.fill}
          stroke={isSelected ? '#3b82f6' : style.stroke}
          strokeWidth={isSelected ? 3 : 2}
          shadowColor={isSelected ? '#3b82f6' : undefined}
          shadowBlur={isSelected ? 10 : 0}
        />
        <Text
          text={style.label}
          fontSize={effectiveSize * 0.35}
          fontStyle="bold"
          fill={style.textColor}
          align="center"
          verticalAlign="middle"
          width={effectiveSize}
          height={effectiveSize}
          offsetX={effectiveSize / 2}
          offsetY={effectiveSize / 2}
        />
      </Group>
    );
  }

  // For unit symbols (friendly/hostile), use milsymbol
  const { canvas, anchor, symbolSize } = useMemo(() => {
    let symbol;
    const effectiveSize = isSelected ? size * 1.2 : size;

    try {
      if (type === 'friendly' && templateId) {
        const sidcType = mapFriendlyTemplateToSIDC(templateId);
        symbol = createFriendlyUnitSymbol(sidcType, { size: effectiveSize, designation });
      } else if (type === 'hostile' && templateId) {
        const sidcType = mapOPFORTemplateToSIDC(templateId);
        symbol = createHostileUnitSymbol(sidcType, { size: effectiveSize, designation });
      } else {
        // Fallback for units without template
        symbol = createFriendlyUnitSymbol('infantry_company', { size: effectiveSize, designation });
      }

      return {
        canvas: symbol.asCanvas(),
        anchor: getSymbolAnchor(symbol),
        symbolSize: symbol.getSize(),
      };
    } catch (error) {
      console.error('Error creating military symbol:', error);
      return {
        canvas: null,
        anchor: { x: effectiveSize / 2, y: effectiveSize / 2 },
        symbolSize: { width: effectiveSize, height: effectiveSize },
      };
    }
  }, [type, templateId, designation, size, isSelected]);

  // Update image when canvas changes
  useEffect(() => {
    if (canvas && imageRef.current) {
      imageRef.current.image(canvas);
    }
  }, [canvas]);

  if (!canvas) {
    return null;
  }

  return (
    <KonvaImage
      ref={imageRef}
      image={canvas}
      x={x - anchor.x}
      y={y - anchor.y}
      width={symbolSize.width}
      height={symbolSize.height}
      draggable={draggable}
      onClick={onClick}
      onTap={onClick}
      onDragStart={(e) => {
        e.cancelBubble = true;
        onDragStart?.(e);
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        const newX = e.target.x() + anchor.x;
        const newY = e.target.y() + anchor.y;
        onDragEnd?.(newX, newY, e);
      }}
      hitFunc={(context, shape) => {
        context.beginPath();
        context.arc(anchor.x, anchor.y, Math.max(symbolSize.width, symbolSize.height) / 2, 0, Math.PI * 2, true);
        context.closePath();
        context.fillStrokeShape(shape);
      }}
    />
  );
}

/**
 * Render a battlefield node with proper military symbol
 */
interface BattlefieldNodeSymbolProps {
  node: {
    id: string;
    type: string;
    name: string;
    position: { x: number; y: number };
    controlledBy: 'friendly' | 'enemy' | 'neutral';
  };
  isSelected?: boolean;
  onSelect?: (id: string) => void;
  onDragStart?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd?: (id: string, x: number, y: number) => void;
}

export function BattlefieldNodeSymbol({
  node,
  isSelected = false,
  onSelect,
  onDragStart,
  onDragEnd,
}: BattlefieldNodeSymbolProps) {
  return (
    <Group>
      <KonvaMilSymbol
        x={node.position.x}
        y={node.position.y}
        type="control"
        nodeType={node.type}
        designation={node.name}
        size={40}
        isSelected={isSelected}
        draggable={true}
        onClick={() => onSelect?.(node.id)}
        onDragStart={onDragStart}
        onDragEnd={(x, y) => onDragEnd?.(node.id, x, y)}
      />
      {/* Node label below the symbol */}
      <Text
        x={node.position.x}
        y={node.position.y + 25}
        text={node.name}
        fontSize={11}
        fill="#e2e8f0"
        align="center"
        offsetX={node.name.length * 3}
      />
      {/* Control indicator */}
      {node.controlledBy !== 'neutral' && (
        <Group x={node.position.x + 15} y={node.position.y - 20}>
          {/* Small circle indicating who controls the node */}
          <Text
            text={node.controlledBy === 'friendly' ? 'F' : 'E'}
            fontSize={10}
            fontStyle="bold"
            fill={node.controlledBy === 'friendly' ? '#22c55e' : '#ef4444'}
          />
        </Group>
      )}
    </Group>
  );
}

/**
 * Render an enemy unit with proper hostile symbol (red diamond)
 */
interface EnemyUnitSymbolProps {
  enemy: {
    id: string;
    templateId: string;
    name: string;
    position: { x: number; y: number };
  };
  size?: number;
  isSelected?: boolean;
  onSelect?: (id: string) => void;
  onDragStart?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd?: (id: string, x: number, y: number) => void;
}

export function EnemyUnitSymbol({
  enemy,
  size = 35,
  isSelected = false,
  onSelect,
  onDragStart,
  onDragEnd,
}: EnemyUnitSymbolProps) {
  return (
    <Group>
      <KonvaMilSymbol
        x={enemy.position.x}
        y={enemy.position.y}
        type="hostile"
        templateId={enemy.templateId}
        designation={enemy.name}
        size={size}
        isSelected={isSelected}
        draggable={true}
        onClick={() => onSelect?.(enemy.id)}
        onDragStart={onDragStart}
        onDragEnd={(x, y) => onDragEnd?.(enemy.id, x, y)}
      />
    </Group>
  );
}

/**
 * Render a friendly unit with proper symbol (blue rectangle)
 */
interface FriendlyUnitSymbolProps {
  unit: {
    id: string;
    templateId: string;
    name: string;
    position: { x: number; y: number };
  };
  size?: number;
  isSelected?: boolean;
  onSelect?: (id: string) => void;
  onDragStart?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd?: (id: string, x: number, y: number) => void;
}

export function FriendlyUnitSymbol({
  unit,
  size = 35,
  isSelected = false,
  onSelect,
  onDragStart,
  onDragEnd,
}: FriendlyUnitSymbolProps) {
  return (
    <Group>
      <KonvaMilSymbol
        x={unit.position.x}
        y={unit.position.y}
        type="friendly"
        templateId={unit.templateId}
        designation={unit.name}
        size={size}
        isSelected={isSelected}
        draggable={true}
        onClick={() => onSelect?.(unit.id)}
        onDragStart={onDragStart}
        onDragEnd={(x, y) => onDragEnd?.(unit.id, x, y)}
      />
    </Group>
  );
}
