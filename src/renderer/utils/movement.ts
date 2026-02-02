import { RouteType, TerrainType, BattlefieldEdge } from '../../shared/types';

// Speed multipliers by route type (based on FM 5-0 planning factors)
const ROUTE_SPEED_MULTIPLIERS: Record<RouteType, number> = {
  highway: 1.0,
  improved_road: 0.8,
  unimproved_road: 0.5,
  trail: 0.3,
  cross_country: 0.2,
};

// Base speeds by unit movement category (km/hr)
const BASE_SPEEDS = {
  armor: {
    road: 40,
    crossCountry: 25,
    restricted: 10,
  },
  mechanized: {
    road: 45,
    crossCountry: 30,
    restricted: 12,
  },
  light: {
    road: 4, // On foot
    crossCountry: 3,
    restricted: 2,
  },
  wheeled: {
    road: 60,
    crossCountry: 20,
    restricted: 5,
  },
};

// Terrain modifiers (applied on top of route type)
export const TERRAIN_MODIFIERS: Record<TerrainType, number> = {
  unrestricted: 1.0,
  restricted: 0.6,
  severely_restricted: 0.3,
  impassable: 0,
};

export type UnitMovementCategory = 'armor' | 'mechanized' | 'light' | 'wheeled';

/**
 * Calculate movement time for a unit type along an edge
 * @param distance Distance in kilometers
 * @param routeType Type of route
 * @param unitCategory Unit movement category
 * @param terrainModifier Optional terrain modifier (default 1.0)
 * @returns Movement time in hours
 */
export function calculateMovementTime(
  distance: number,
  routeType: RouteType,
  unitCategory: UnitMovementCategory,
  terrainModifier: number = 1.0
): number {
  const speeds = BASE_SPEEDS[unitCategory];
  const routeMultiplier = ROUTE_SPEED_MULTIPLIERS[routeType];

  // Determine base speed based on route type
  let baseSpeed: number;
  if (routeType === 'highway' || routeType === 'improved_road') {
    baseSpeed = speeds.road;
  } else if (routeType === 'cross_country') {
    baseSpeed = speeds.crossCountry;
  } else {
    // Blend between road and cross-country for unimproved/trail
    baseSpeed = (speeds.road + speeds.crossCountry) / 2;
  }

  // Apply route quality multiplier
  const effectiveSpeed = baseSpeed * routeMultiplier * terrainModifier;

  // Prevent division by zero
  if (effectiveSpeed <= 0) {
    return Infinity;
  }

  return distance / effectiveSpeed;
}

/**
 * Calculate all movement times for an edge
 */
export function calculateAllMovementTimes(
  distance: number,
  routeType: RouteType,
  terrainModifier: number = 1.0
): BattlefieldEdge['movementTimeByUnitType'] {
  return {
    armor: calculateMovementTime(distance, routeType, 'armor', terrainModifier),
    mechanized: calculateMovementTime(distance, routeType, 'mechanized', terrainModifier),
    light: calculateMovementTime(distance, routeType, 'light', terrainModifier),
    wheeled: calculateMovementTime(distance, routeType, 'wheeled', terrainModifier),
  };
}

/**
 * Format movement time for display
 */
export function formatMovementTime(hours: number): string {
  if (hours === Infinity) {
    return 'N/A';
  }
  if (hours < 1) {
    return `${Math.round(hours * 60)}m`;
  }
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 0) {
    return `${h}h`;
  }
  return `${h}h ${m}m`;
}

/**
 * Estimate distance between two points on canvas (pixels to km)
 * Assumes a rough scale factor - user can adjust in properties
 */
export function estimateDistance(
  pos1: { x: number; y: number },
  pos2: { x: number; y: number },
  pixelsPerKm: number = 10 // Default: 10 pixels = 1 km
): number {
  const dx = pos2.x - pos1.x;
  const dy = pos2.y - pos1.y;
  const pixelDistance = Math.sqrt(dx * dx + dy * dy);
  return Math.round(pixelDistance / pixelsPerKm);
}
