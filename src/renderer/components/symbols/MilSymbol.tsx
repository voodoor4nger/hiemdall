import { useMemo } from 'react';
import ms from 'milsymbol';
import {
  createFriendlyUnitSymbol,
  createHostileUnitSymbol,
  createControlMeasureSymbol,
  mapOPFORTemplateToSIDC,
  mapFriendlyTemplateToSIDC,
  mapNodeTypeToSIDC,
  FRIENDLY_SIDC,
  HOSTILE_SIDC,
  CONTROL_MEASURE_SIDC,
} from '../../../utils/milSymbols';

interface MilSymbolBaseProps {
  size?: number;
  designation?: string;
  info?: string;
  direction?: number;
  className?: string;
  onClick?: () => void;
}

/**
 * Generic military symbol component using SIDC
 */
interface GenericMilSymbolProps extends MilSymbolBaseProps {
  sidc: string;
}

export function GenericMilSymbol({
  sidc,
  size = 35,
  designation,
  info,
  direction,
  className,
  onClick,
}: GenericMilSymbolProps) {
  const svgString = useMemo(() => {
    if (!sidc) return '';

    const symbol = new ms.Symbol(sidc, {
      size,
      uniqueDesignation: designation,
      additionalInformation: info,
      direction,
    });

    return symbol.asSVG();
  }, [sidc, size, designation, info, direction]);

  if (!svgString) return null;

  return (
    <div
      className={className}
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: svgString }}
    />
  );
}

/**
 * Friendly unit symbol (blue rectangle)
 */
interface FriendlyUnitSymbolProps extends MilSymbolBaseProps {
  templateId?: string;
  unitType?: keyof typeof FRIENDLY_SIDC;
}

export function FriendlyUnitSymbol({
  templateId,
  unitType,
  designation,
  size = 35,
  className,
  onClick,
}: FriendlyUnitSymbolProps) {
  const type = unitType || (templateId ? mapFriendlyTemplateToSIDC(templateId) : 'infantry_company');

  const svgString = useMemo(() => {
    const symbol = createFriendlyUnitSymbol(type, { size, designation });
    return symbol.asSVG();
  }, [type, size, designation]);

  return (
    <div
      className={className}
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: svgString }}
    />
  );
}

/**
 * Hostile/Enemy unit symbol (red diamond)
 */
interface HostileUnitSymbolProps extends MilSymbolBaseProps {
  templateId?: string;
  unitType?: keyof typeof HOSTILE_SIDC;
}

export function HostileUnitSymbol({
  templateId,
  unitType,
  designation,
  size = 35,
  className,
  onClick,
}: HostileUnitSymbolProps) {
  const type = unitType || (templateId ? mapOPFORTemplateToSIDC(templateId) : 'infantry_company');

  const svgString = useMemo(() => {
    const symbol = createHostileUnitSymbol(type, { size, designation });
    return symbol.asSVG();
  }, [type, size, designation]);

  return (
    <div
      className={className}
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: svgString }}
    />
  );
}

/**
 * Control measure symbol (objectives, checkpoints, etc.)
 */
interface ControlMeasureSymbolProps extends MilSymbolBaseProps {
  nodeType?: string;
  measureType?: keyof typeof CONTROL_MEASURE_SIDC;
}

export function ControlMeasureSymbol({
  nodeType,
  measureType,
  designation,
  size = 40,
  className,
  onClick,
}: ControlMeasureSymbolProps) {
  const type = measureType || (nodeType ? mapNodeTypeToSIDC(nodeType) : 'objective');

  const svgString = useMemo(() => {
    const symbol = createControlMeasureSymbol(type, { size, designation });
    return symbol.asSVG();
  }, [type, size, designation]);

  return (
    <div
      className={className}
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: svgString }}
    />
  );
}
