import { UnitTemplate } from '../shared/types';

export const UNIT_TEMPLATES: UnitTemplate[] = [
  // ============================================================
  // US ARMY - ARMOR
  // ============================================================
  {
    id: 'us_armor_company',
    name: 'Armor Company (M1A2)',
    echelon: 'company',
    type: 'armor',

    combatPower: 70,

    speedRoad: 40,
    speedCrossCountry: 25,
    speedRestricted: 10,

    fuelCapacityHours: 8,
    fuelConsumptionMoving: 800, // ~56 gal/hr x 14 tanks
    fuelConsumptionStationary: 120,
    ammoLoadEngagements: 3,

    vsArmor: 1.5,
    vsInfantry: 1.0,
    vsFortified: 0.7,

    defensiveBonus: 1.2,
  },
  {
    id: 'us_armor_battalion',
    name: 'Armor Battalion',
    echelon: 'battalion',
    type: 'armor',

    combatPower: 85,

    speedRoad: 35,
    speedCrossCountry: 20,
    speedRestricted: 8,

    fuelCapacityHours: 18, // Increased from 6 - enough for 18hr operations before resupply
    fuelConsumptionMoving: 2400,
    fuelConsumptionStationary: 400,
    ammoLoadEngagements: 3,

    vsArmor: 1.5,
    vsInfantry: 1.0,
    vsFortified: 0.7,

    defensiveBonus: 1.2,
  },

  // ============================================================
  // US ARMY - MECHANIZED INFANTRY
  // ============================================================
  {
    id: 'us_mech_company',
    name: 'Mechanized Infantry Company (M2)',
    echelon: 'company',
    type: 'mechanized_infantry',

    combatPower: 60,

    speedRoad: 45,
    speedCrossCountry: 30,
    speedRestricted: 12,

    fuelCapacityHours: 10,
    fuelConsumptionMoving: 200,
    fuelConsumptionStationary: 40,
    ammoLoadEngagements: 4,

    vsArmor: 0.8,
    vsInfantry: 1.3,
    vsFortified: 1.0,

    defensiveBonus: 1.4,
  },
  {
    id: 'us_mech_battalion',
    name: 'Mechanized Infantry Battalion',
    echelon: 'battalion',
    type: 'mechanized_infantry',

    combatPower: 75,

    speedRoad: 40,
    speedCrossCountry: 25,
    speedRestricted: 10,

    fuelCapacityHours: 24, // Increased from 8 - enough for 24hr operations before resupply
    fuelConsumptionMoving: 600,
    fuelConsumptionStationary: 120,
    ammoLoadEngagements: 4,

    vsArmor: 0.8,
    vsInfantry: 1.3,
    vsFortified: 1.0,

    defensiveBonus: 1.4,
  },

  // ============================================================
  // US ARMY - LIGHT INFANTRY
  // ============================================================
  {
    id: 'us_light_company',
    name: 'Light Infantry Company',
    echelon: 'company',
    type: 'light_infantry',

    combatPower: 45,

    speedRoad: 4, // On foot
    speedCrossCountry: 3,
    speedRestricted: 2,

    fuelCapacityHours: 999, // No vehicles
    fuelConsumptionMoving: 0,
    fuelConsumptionStationary: 0,
    ammoLoadEngagements: 5,

    vsArmor: 0.4,
    vsInfantry: 1.2,
    vsFortified: 0.8,

    defensiveBonus: 1.6,
  },

  // ============================================================
  // US ARMY - CAVALRY
  // ============================================================
  {
    id: 'us_cav_troop',
    name: 'Cavalry Troop',
    echelon: 'company',
    type: 'cavalry',

    combatPower: 50,

    speedRoad: 50,
    speedCrossCountry: 35,
    speedRestricted: 15,

    fuelCapacityHours: 12,
    fuelConsumptionMoving: 150,
    fuelConsumptionStationary: 30,
    ammoLoadEngagements: 3,

    vsArmor: 0.7,
    vsInfantry: 1.0,
    vsFortified: 0.6,

    defensiveBonus: 1.1,
  },
  {
    id: 'us_cav_squadron',
    name: 'Cavalry Squadron',
    echelon: 'battalion',
    type: 'cavalry',

    combatPower: 65,

    speedRoad: 45,
    speedCrossCountry: 30,
    speedRestricted: 12,

    fuelCapacityHours: 20, // Increased from 10 - enough for 20hr recon operations before resupply
    fuelConsumptionMoving: 500,
    fuelConsumptionStationary: 100,
    ammoLoadEngagements: 3,

    vsArmor: 0.7,
    vsInfantry: 1.0,
    vsFortified: 0.6,

    defensiveBonus: 1.1,
  },

  // ============================================================
  // US ARMY - ARTILLERY
  // ============================================================
  {
    id: 'us_artillery_battery',
    name: 'Artillery Battery (M109)',
    echelon: 'company',
    type: 'artillery',

    combatPower: 40,

    speedRoad: 35,
    speedCrossCountry: 15,
    speedRestricted: 5,

    fuelCapacityHours: 8,
    fuelConsumptionMoving: 300,
    fuelConsumptionStationary: 50,
    ammoLoadEngagements: 6,

    vsArmor: 0.6,
    vsInfantry: 1.4,
    vsFortified: 1.5,

    defensiveBonus: 0.8,
  },

  // ============================================================
  // US ARMY - ENGINEER
  // ============================================================
  {
    id: 'us_engineer_company',
    name: 'Engineer Company',
    echelon: 'company',
    type: 'engineer',

    combatPower: 35,

    speedRoad: 40,
    speedCrossCountry: 20,
    speedRestricted: 10,

    fuelCapacityHours: 10,
    fuelConsumptionMoving: 250,
    fuelConsumptionStationary: 60,
    ammoLoadEngagements: 2,

    vsArmor: 0.5,
    vsInfantry: 0.8,
    vsFortified: 1.3,

    defensiveBonus: 1.2,
  },

  // ============================================================
  // GENERIC OPFOR (Scalable)
  // ============================================================
  {
    id: 'opfor_platoon',
    name: 'OPFOR Platoon',
    echelon: 'platoon',
    type: 'mechanized_infantry',

    combatPower: 25,

    speedRoad: 35,
    speedCrossCountry: 20,
    speedRestricted: 8,

    fuelCapacityHours: 8,
    fuelConsumptionMoving: 50,
    fuelConsumptionStationary: 10,
    ammoLoadEngagements: 3,

    vsArmor: 0.7,
    vsInfantry: 1.0,
    vsFortified: 0.8,

    defensiveBonus: 1.3,
  },
  {
    id: 'opfor_company',
    name: 'OPFOR Company',
    echelon: 'company',
    type: 'mechanized_infantry',

    combatPower: 55,

    speedRoad: 35,
    speedCrossCountry: 20,
    speedRestricted: 8,

    fuelCapacityHours: 8,
    fuelConsumptionMoving: 150,
    fuelConsumptionStationary: 30,
    ammoLoadEngagements: 4,

    vsArmor: 0.7,
    vsInfantry: 1.0,
    vsFortified: 0.8,

    defensiveBonus: 1.4,
  },
  {
    id: 'opfor_battalion',
    name: 'OPFOR Battalion',
    echelon: 'battalion',
    type: 'mechanized_infantry',

    combatPower: 80,

    speedRoad: 30,
    speedCrossCountry: 18,
    speedRestricted: 6,

    fuelCapacityHours: 6,
    fuelConsumptionMoving: 500,
    fuelConsumptionStationary: 100,
    ammoLoadEngagements: 4,

    vsArmor: 0.8,
    vsInfantry: 1.0,
    vsFortified: 0.8,

    defensiveBonus: 1.5,
  },
  {
    id: 'opfor_armor_company',
    name: 'OPFOR Armor Company',
    echelon: 'company',
    type: 'armor',

    combatPower: 60,

    speedRoad: 38,
    speedCrossCountry: 22,
    speedRestricted: 9,

    fuelCapacityHours: 7,
    fuelConsumptionMoving: 700,
    fuelConsumptionStationary: 100,
    ammoLoadEngagements: 3,

    vsArmor: 1.3,
    vsInfantry: 0.9,
    vsFortified: 0.6,

    defensiveBonus: 1.2,
  },
];

// Helper to get template by ID
export function getUnitTemplate(id: string): UnitTemplate | undefined {
  return UNIT_TEMPLATES.find((t) => t.id === id);
}

// Get templates by type
export function getTemplatesByType(type: string): UnitTemplate[] {
  return UNIT_TEMPLATES.filter((t) => t.type === type);
}

// Get templates by echelon
export function getTemplatesByEchelon(echelon: string): UnitTemplate[] {
  return UNIT_TEMPLATES.filter((t) => t.echelon === echelon);
}

// Get friendly templates (US)
export function getFriendlyTemplates(): UnitTemplate[] {
  return UNIT_TEMPLATES.filter((t) => t.id.startsWith('us_'));
}

// Get enemy templates (OPFOR)
export function getEnemyTemplates(): UnitTemplate[] {
  return UNIT_TEMPLATES.filter((t) => t.id.startsWith('opfor_'));
}
