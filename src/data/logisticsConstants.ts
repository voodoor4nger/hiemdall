/**
 * Logistics Constants based on ATP 4-90, FM 4-0
 *
 * These values model realistic fuel and ammo consumption for Army units.
 * A standard Brigade attack mission (20-30km) should NOT fail due to fuel
 * unless operations exceed 48+ hours or supply lines are cut.
 */

import { RouteType } from '../shared/types';

// ============================================================
// FUEL CONSUMPTION (per km traveled)
// ============================================================

/**
 * Fuel consumption as percentage of capacity per km traveled
 * Based on: combat load = 100%, one "tank" of fuel
 *
 * Real-world ranges:
 * - M1 Abrams: 280-480 km depending on terrain
 * - M2 Bradley: 400-500 km
 * - Stryker: 500-650 km
 * - HMMWV/JLTV: 400-600 km
 */
export const FUEL_CONSUMPTION_PER_KM: Record<string, Record<RouteType, number>> = {
  armor: {
    highway: 0.0025,        // 400 km range on roads
    improved_road: 0.003,   // 330 km range
    unimproved_road: 0.0035, // 285 km range
    trail: 0.004,           // 250 km range
    cross_country: 0.005,   // 200 km range (M1 Abrams worst case)
  },
  mechanized_infantry: {
    highway: 0.002,         // 500 km range
    improved_road: 0.0025,  // 400 km range
    unimproved_road: 0.003, // 330 km range
    trail: 0.003,           // 330 km range
    cross_country: 0.004,   // 250 km range (Bradley)
  },
  cavalry: {
    highway: 0.002,         // 500 km range (mixed vehicles)
    improved_road: 0.0025,  // 400 km range
    unimproved_road: 0.003, // 330 km range
    trail: 0.0035,          // 285 km range
    cross_country: 0.004,   // 250 km range
  },
  light_infantry: {
    highway: 0.0015,        // 660 km range (HMMWV/JLTV)
    improved_road: 0.002,   // 500 km range
    unimproved_road: 0.0025, // 400 km range
    trail: 0.0025,          // 400 km range
    cross_country: 0.003,   // 330 km range
  },
  artillery: {
    highway: 0.002,         // 500 km range (M109)
    improved_road: 0.0025,  // 400 km range
    unimproved_road: 0.003, // 330 km range
    trail: 0.004,           // 250 km range
    cross_country: 0.005,   // 200 km range
  },
  engineer: {
    highway: 0.002,         // 500 km range
    improved_road: 0.0025,  // 400 km range
    unimproved_road: 0.003, // 330 km range
    trail: 0.0035,          // 285 km range
    cross_country: 0.004,   // 250 km range
  },
};

// Default consumption for unknown unit types
export const DEFAULT_FUEL_CONSUMPTION_PER_KM: Record<RouteType, number> = {
  highway: 0.002,
  improved_road: 0.0025,
  unimproved_road: 0.003,
  trail: 0.0035,
  cross_country: 0.004,
};

// ============================================================
// COMBAT FUEL CONSUMPTION
// ============================================================

/**
 * Additional fuel consumed per engagement due to maneuvering, idling, etc.
 * Expressed as percentage of total fuel capacity
 */
export const COMBAT_FUEL_CONSUMPTION: Record<string, number> = {
  armor: 0.05,             // 5% per engagement (heavy maneuvering)
  mechanized_infantry: 0.04, // 4% per engagement
  cavalry: 0.03,           // 3% per engagement
  light_infantry: 0.02,    // 2% per engagement (minimal vehicles)
  artillery: 0.03,         // 3% per engagement
  engineer: 0.02,          // 2% per engagement
};

export const DEFAULT_COMBAT_FUEL_CONSUMPTION = 0.03;

// ============================================================
// AMMO CONSUMPTION
// ============================================================

/**
 * Ammo consumption per engagement based on intensity
 * Light engagement: enemy quickly withdraws or weak
 * Medium engagement: standard combat
 * Heavy engagement: fortified defense or superior numbers
 */
export type EngagementIntensity = 'light' | 'medium' | 'heavy';

export const AMMO_CONSUMPTION_PER_ENGAGEMENT: Record<EngagementIntensity, { min: number; max: number }> = {
  light: { min: 0.05, max: 0.10 },   // 5-10% per engagement
  medium: { min: 0.10, max: 0.15 },  // 10-15% per engagement
  heavy: { min: 0.15, max: 0.25 },   // 15-25% per engagement
};

/**
 * Determine engagement intensity based on force ratio
 */
export function getEngagementIntensity(enemyStrength: number, friendlyStrength: number): EngagementIntensity {
  const ratio = enemyStrength / friendlyStrength;
  if (ratio < 0.3) return 'light';
  if (ratio < 0.7) return 'medium';
  return 'heavy';
}

// ============================================================
// RESUPPLY CONSTANTS
// ============================================================

/** Threshold below which unit requests emergency resupply */
export const CRITICAL_FUEL_THRESHOLD = 20;  // 20%

/** Threshold below which unit requests emergency ammo resupply */
export const CRITICAL_AMMO_THRESHOLD = 15;  // 15%

/** Time for emergency LOGPAC to arrive (hours) */
export const EMERGENCY_RESUPPLY_DELAY_HOURS = 2;

/** Amount of fuel provided by emergency resupply (partial) */
export const EMERGENCY_FUEL_RESUPPLY_AMOUNT = 50;  // 50%

/** Amount of ammo provided by emergency resupply (partial) */
export const EMERGENCY_AMMO_RESUPPLY_AMOUNT = 30;  // 30%

/** Full resupply at supply points */
export const SUPPLY_POINT_FUEL_AMOUNT = 100;  // Full
export const SUPPLY_POINT_AMMO_AMOUNT = 100;  // Full

// ============================================================
// STATIONARY CONSUMPTION
// ============================================================

/**
 * Fuel consumed per hour when stationary (idling, radios, etc.)
 * Much lower than movement consumption
 */
export const STATIONARY_FUEL_CONSUMPTION_PER_HOUR: Record<string, number> = {
  armor: 0.005,            // 0.5% per hour (idling tanks)
  mechanized_infantry: 0.003, // 0.3% per hour
  cavalry: 0.003,          // 0.3% per hour
  light_infantry: 0.001,   // 0.1% per hour (minimal vehicles)
  artillery: 0.002,        // 0.2% per hour
  engineer: 0.002,         // 0.2% per hour
};

export const DEFAULT_STATIONARY_FUEL_CONSUMPTION = 0.003;

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * Get fuel consumption per km for a unit type and route type
 */
export function getFuelConsumptionPerKm(unitType: string, routeType: RouteType): number {
  const typeConsumption = FUEL_CONSUMPTION_PER_KM[unitType];
  if (typeConsumption) {
    return typeConsumption[routeType] ?? DEFAULT_FUEL_CONSUMPTION_PER_KM[routeType];
  }
  return DEFAULT_FUEL_CONSUMPTION_PER_KM[routeType];
}

/**
 * Get combat fuel consumption for a unit type
 */
export function getCombatFuelConsumption(unitType: string): number {
  return COMBAT_FUEL_CONSUMPTION[unitType] ?? DEFAULT_COMBAT_FUEL_CONSUMPTION;
}

/**
 * Get stationary fuel consumption per hour for a unit type
 */
export function getStationaryFuelConsumption(unitType: string): number {
  return STATIONARY_FUEL_CONSUMPTION_PER_HOUR[unitType] ?? DEFAULT_STATIONARY_FUEL_CONSUMPTION;
}

/**
 * Calculate expected fuel usage for a route
 * Useful for planning and validation
 */
export function calculateExpectedFuelUsage(
  unitType: string,
  routeType: RouteType,
  distanceKm: number
): number {
  const consumptionPerKm = getFuelConsumptionPerKm(unitType, routeType);
  return consumptionPerKm * distanceKm * 100; // Convert to percentage
}

/**
 * Validate that a route is realistic for fuel consumption
 * Warns if route would use excessive fuel
 */
export function validateRouteForFuel(
  unitType: string,
  routeType: RouteType,
  distanceKm: number,
  initialFuel: number = 100
): { valid: boolean; fuelRemaining: number; warning?: string } {
  const expectedUsage = calculateExpectedFuelUsage(unitType, routeType, distanceKm);
  const fuelRemaining = initialFuel - expectedUsage;

  if (fuelRemaining < 0) {
    return {
      valid: false,
      fuelRemaining: 0,
      warning: `Route ${distanceKm}km would exhaust fuel (${expectedUsage.toFixed(1)}% needed, ${initialFuel}% available)`,
    };
  }

  if (fuelRemaining < CRITICAL_FUEL_THRESHOLD) {
    return {
      valid: true,
      fuelRemaining,
      warning: `Route would leave unit at critical fuel level (${fuelRemaining.toFixed(1)}% remaining)`,
    };
  }

  return { valid: true, fuelRemaining };
}
