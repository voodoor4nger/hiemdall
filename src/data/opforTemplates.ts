// Based on TC 7-100.4 Hybrid Threat Force Structure Organization Guide
// and TC 7-100.2 Opposing Force Tactics
// All data is UNCLASSIFIED / APPROVED FOR PUBLIC RELEASE

import { Echelon } from '../shared/types';

export type OPFORUnitType =
  | 'reconnaissance'
  | 'motorized_rifle'
  | 'mechanized'
  | 'tank'
  | 'artillery'
  | 'air_defense';

export type OPFORBehaviorType =
  | 'static'
  | 'defend'
  | 'delay'
  | 'counterattack'
  | 'attack'
  | 'withdraw';

export type CounterattackCondition =
  | 'penetration'
  | 'penetration_into_depths'  // T2COM: deeper penetration trigger
  | 'flank_exposed'
  | 'enemy_fixed'
  | 'always';

export interface OPFORTemplate {
  id: string;
  name: string;
  echelon: Echelon;
  type: OPFORUnitType;

  // Organization (from TC 7-100.4 Appendix D)
  personnel: { min: number; likely: number; max: number };
  vehicles: Record<string, number>;
  weapons: Record<string, number>;

  // Combat Power (for simulation calculations)
  combatPower: { min: number; likely: number; max: number };

  // Movement (km/hr, from WEG data)
  speeds: {
    road: number;
    crossCountry: number;
    restricted: number;
  };

  // Effectiveness Modifiers
  modifiers: {
    vsArmor: number;      // 0.5-1.5, effectiveness against armor
    vsInfantry: number;   // 0.5-1.5, effectiveness against infantry
    vsMech: number;       // 0.5-1.5, effectiveness against mech infantry
    defensive: number;    // 1.0-1.5, bonus when defending
    night: number;        // 0.7-1.0, night operations capability
  };

  // Default Behavior
  defaultBehavior: {
    type: OPFORBehaviorType;
    description: string;
  };

  // Tactical Characteristics (from TC 7-100.2)
  tactics: {
    // Withdrawal triggers (TC 7-100.2 Chapter 6)
    withdrawThreshold: number;        // 0.0-1.0, withdraws when strength falls below this

    // Counterattack doctrine (TC 7-100.2 Chapter 5)
    counterattackThreshold?: number;  // Enemy strength threshold triggering counterattack
    counterattackCondition?: CounterattackCondition;

    // Engagement preferences
    engagementRange: 'close' | 'medium' | 'long';
    maxEngagementTime?: number;       // Hours before disengaging (delay forces)

    // Capabilities
    hasOrganicMortars: boolean;
    hasATGM: boolean;
    hasADA: boolean;
    canCallIndirectFire: boolean;

    // Security zone (TC 7-100.2 defensive doctrine)
    securityZoneDepth?: number;       // km forward of main defense
  };
}

// =============================================================================
// OPFOR UNIT TEMPLATES (TC 7-100.4 Compliant)
// =============================================================================

export const OPFOR_TEMPLATES: OPFORTemplate[] = [

  // ---------------------------------------------------------------------------
  // RECONNAISSANCE ELEMENTS
  // ---------------------------------------------------------------------------
  {
    id: 'opfor_recon_team',
    name: 'Recon Team',
    echelon: 'squad',
    type: 'reconnaissance',
    personnel: { min: 4, likely: 6, max: 8 },
    vehicles: { brdm2: 1 },
    weapons: { ak74: 4, pkm: 1, rpg7: 1 },
    combatPower: { min: 5, likely: 8, max: 12 },
    speeds: { road: 80, crossCountry: 40, restricted: 15 },
    modifiers: {
      vsArmor: 0.3,
      vsInfantry: 0.6,
      vsMech: 0.4,
      defensive: 1.0,
      night: 0.9
    },
    defaultBehavior: {
      type: 'delay',
      description: 'Observe, report, avoid decisive engagement'
    },
    tactics: {
      withdrawThreshold: 0.9,
      engagementRange: 'long',
      maxEngagementTime: 1,
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: false,
      canCallIndirectFire: true
    }
  },

  {
    id: 'opfor_recon_platoon',
    name: 'Recon Platoon',
    echelon: 'platoon',
    type: 'reconnaissance',
    personnel: { min: 15, likely: 20, max: 25 },
    vehicles: { brdm2: 3, bmp2: 1 },
    weapons: { ak74: 15, pkm: 3, rpg7: 3, atgm_mounted: 1 },
    combatPower: { min: 12, likely: 18, max: 25 },
    speeds: { road: 70, crossCountry: 35, restricted: 12 },
    modifiers: {
      vsArmor: 0.5,
      vsInfantry: 0.7,
      vsMech: 0.5,
      defensive: 1.1,
      night: 0.85
    },
    defaultBehavior: {
      type: 'delay',
      description: 'Screen forward, report enemy movement, delay without decisive engagement'
    },
    tactics: {
      withdrawThreshold: 0.8,
      engagementRange: 'long',
      maxEngagementTime: 2,
      hasOrganicMortars: false,
      hasATGM: true,
      hasADA: false,
      canCallIndirectFire: true
    }
  },

  // ---------------------------------------------------------------------------
  // MOTORIZED RIFLE UNITS (BTR-based, lighter)
  // ---------------------------------------------------------------------------
  {
    id: 'opfor_mr_squad',
    name: 'MR Squad (Motorized)',
    echelon: 'squad',
    type: 'motorized_rifle',
    personnel: { min: 7, likely: 9, max: 11 },
    vehicles: { btr80: 1 },
    weapons: { ak74: 6, rpk74: 1, pkm: 1, rpg7: 1 },
    combatPower: { min: 8, likely: 12, max: 15 },
    speeds: { road: 60, crossCountry: 30, restricted: 10 },
    modifiers: {
      vsArmor: 0.4,
      vsInfantry: 1.0,
      vsMech: 0.6,
      defensive: 1.2,
      night: 0.75
    },
    defaultBehavior: {
      type: 'defend',
      description: 'Hold position, engage dismounted'
    },
    tactics: {
      withdrawThreshold: 0.4,
      engagementRange: 'medium',
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: false,
      canCallIndirectFire: false
    }
  },

  {
    id: 'opfor_mr_platoon_mtz',
    name: 'MR Platoon (Motorized)',
    echelon: 'platoon',
    type: 'motorized_rifle',
    personnel: { min: 25, likely: 30, max: 35 },
    vehicles: { btr80: 3 },
    weapons: { ak74: 21, rpk74: 3, pkm: 3, rpg7: 3, svd: 1 },
    combatPower: { min: 20, likely: 28, max: 35 },
    speeds: { road: 60, crossCountry: 30, restricted: 10 },
    modifiers: {
      vsArmor: 0.5,
      vsInfantry: 1.0,
      vsMech: 0.7,
      defensive: 1.3,
      night: 0.75
    },
    defaultBehavior: {
      type: 'defend',
      description: 'Defend prepared positions, engage at medium range'
    },
    tactics: {
      withdrawThreshold: 0.4,
      counterattackThreshold: 0.5,
      counterattackCondition: 'enemy_fixed',
      engagementRange: 'medium',
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: false,
      canCallIndirectFire: false
    }
  },

  {
    id: 'opfor_mr_company_mtz',
    name: 'MR Company (Motorized)',
    echelon: 'company',
    type: 'motorized_rifle',
    personnel: { min: 90, likely: 110, max: 130 },
    vehicles: { btr80: 10, mtlb: 2 },
    weapons: {
      ak74: 80, rpk74: 9, pkm: 9, rpg7: 9, svd: 3,
      atgm_kornet: 2, mortar_82mm: 2, ags17: 2
    },
    combatPower: { min: 45, likely: 55, max: 70 },
    speeds: { road: 55, crossCountry: 25, restricted: 8 },
    modifiers: {
      vsArmor: 0.7,
      vsInfantry: 1.1,
      vsMech: 0.8,
      defensive: 1.4,
      night: 0.75
    },
    defaultBehavior: {
      type: 'defend',
      description: 'Defend in depth with interlocking fires, organic AT and mortar support'
    },
    tactics: {
      withdrawThreshold: 0.4,
      counterattackThreshold: 0.5,
      counterattackCondition: 'penetration',
      engagementRange: 'medium',
      hasOrganicMortars: true,
      hasATGM: true,
      hasADA: false,
      canCallIndirectFire: true
    }
  },

  // ---------------------------------------------------------------------------
  // MECHANIZED INFANTRY UNITS (BMP-based, heavier)
  // ---------------------------------------------------------------------------
  {
    id: 'opfor_mr_platoon_mech',
    name: 'MR Platoon (Mechanized)',
    echelon: 'platoon',
    type: 'mechanized',
    personnel: { min: 25, likely: 30, max: 35 },
    vehicles: { bmp2: 3 },
    weapons: { ak74: 21, rpk74: 3, pkm: 3, rpg7: 6, svd: 1 },
    combatPower: { min: 25, likely: 32, max: 40 },
    speeds: { road: 55, crossCountry: 35, restricted: 12 },
    modifiers: {
      vsArmor: 0.7,  // BMP-2 30mm + ATGMs
      vsInfantry: 1.0,
      vsMech: 0.8,
      defensive: 1.3,
      night: 0.8
    },
    defaultBehavior: {
      type: 'defend',
      description: 'Defend with IFV support, can engage light armor'
    },
    tactics: {
      withdrawThreshold: 0.4,
      counterattackThreshold: 0.5,
      counterattackCondition: 'flank_exposed',
      engagementRange: 'medium',
      hasOrganicMortars: false,
      hasATGM: true,  // BMP-mounted
      hasADA: false,
      canCallIndirectFire: false
    }
  },

  {
    id: 'opfor_mr_company_mech',
    name: 'MR Company (Mechanized)',
    echelon: 'company',
    type: 'mechanized',
    personnel: { min: 90, likely: 115, max: 140 },
    vehicles: { bmp2: 10, mtlb: 2 },
    weapons: {
      ak74: 80, rpk74: 9, pkm: 9, rpg7: 18, svd: 3,
      atgm_kornet: 4, mortar_82mm: 3, ags17: 3
    },
    combatPower: { min: 50, likely: 62, max: 75 },
    speeds: { road: 50, crossCountry: 30, restricted: 10 },
    modifiers: {
      vsArmor: 0.85,
      vsInfantry: 1.1,
      vsMech: 0.9,
      defensive: 1.4,
      night: 0.8
    },
    defaultBehavior: {
      type: 'defend',
      description: 'Defend with organic AT capability, prepared positions with IFV support'
    },
    tactics: {
      withdrawThreshold: 0.35,
      counterattackThreshold: 0.5,
      counterattackCondition: 'penetration',
      engagementRange: 'medium',
      hasOrganicMortars: true,
      hasATGM: true,
      hasADA: false,
      canCallIndirectFire: true
    }
  },

  {
    id: 'opfor_mr_battalion',
    name: 'MR Battalion (Mechanized)',
    echelon: 'battalion',
    type: 'mechanized',
    personnel: { min: 400, likely: 500, max: 600 },
    vehicles: { bmp2: 31, t72b: 10, mtlb: 8, btr80: 4 },
    weapons: {
      mortar_120mm: 8, atgm_kornet: 12,
      sa18_igla: 12, zu23_2: 4
    },
    combatPower: { min: 70, likely: 90, max: 110 },
    speeds: { road: 45, crossCountry: 25, restricted: 8 },
    modifiers: {
      vsArmor: 1.0,  // Organic tank company
      vsInfantry: 1.2,
      vsMech: 1.0,
      defensive: 1.5,
      night: 0.8
    },
    defaultBehavior: {
      type: 'defend',
      description: 'Defense in depth with tank company reserve, organic indirect fire and ADA'
    },
    tactics: {
      withdrawThreshold: 0.30,  // T2COM: Russian units at 30%
      counterattackThreshold: 0.5,
      counterattackCondition: 'penetration_into_depths',  // T2COM: deeper trigger
      engagementRange: 'medium',
      securityZoneDepth: 10,  // T2COM: battalion = 10km
      hasOrganicMortars: true,
      hasATGM: true,
      hasADA: true,
      canCallIndirectFire: true
    }
  },

  // ---------------------------------------------------------------------------
  // TANK UNITS
  // ---------------------------------------------------------------------------
  {
    id: 'opfor_tank_platoon',
    name: 'Tank Platoon',
    echelon: 'platoon',
    type: 'tank',
    personnel: { min: 9, likely: 12, max: 15 },
    vehicles: { t72b: 3 },
    weapons: { ak74: 9 },
    combatPower: { min: 30, likely: 38, max: 45 },
    speeds: { road: 50, crossCountry: 35, restricted: 15 },
    modifiers: {
      vsArmor: 1.2,
      vsInfantry: 0.8,
      vsMech: 1.1,
      defensive: 1.2,
      night: 0.85
    },
    defaultBehavior: {
      type: 'counterattack',
      description: 'Mobile reserve, counterattack penetrations'
    },
    tactics: {
      withdrawThreshold: 0.5,
      counterattackThreshold: 0.6,
      counterattackCondition: 'penetration',
      engagementRange: 'long',
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: false,
      canCallIndirectFire: false
    }
  },

  {
    id: 'opfor_tank_company',
    name: 'Tank Company',
    echelon: 'company',
    type: 'tank',
    personnel: { min: 30, likely: 40, max: 50 },
    vehicles: { t72b: 10, bmp2: 1 },  // 1 BMP for CO
    weapons: { ak74: 35 },
    combatPower: { min: 55, likely: 70, max: 85 },
    speeds: { road: 50, crossCountry: 35, restricted: 15 },
    modifiers: {
      vsArmor: 1.3,
      vsInfantry: 0.75,
      vsMech: 1.15,
      defensive: 1.2,
      night: 0.85
    },
    defaultBehavior: {
      type: 'counterattack',
      description: 'Battalion/regimental reserve, exploit success or counterattack penetrations'
    },
    tactics: {
      withdrawThreshold: 0.45,
      counterattackThreshold: 0.55,
      counterattackCondition: 'penetration',
      engagementRange: 'long',
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: false,
      canCallIndirectFire: true
    }
  },

  // ---------------------------------------------------------------------------
  // ARTILLERY / FIRE SUPPORT
  // ---------------------------------------------------------------------------
  {
    id: 'opfor_mortar_battery',
    name: 'Mortar Battery (120mm)',
    echelon: 'company',
    type: 'artillery',
    personnel: { min: 40, likely: 50, max: 60 },
    vehicles: { mtlb: 8, truck: 4 },
    weapons: { mortar_120mm: 8, ak74: 40 },
    combatPower: { min: 25, likely: 35, max: 45 },
    speeds: { road: 40, crossCountry: 20, restricted: 5 },
    modifiers: {
      vsArmor: 0.4,
      vsInfantry: 1.4,
      vsMech: 0.8,
      defensive: 1.0,
      night: 0.7
    },
    defaultBehavior: {
      type: 'static',
      description: 'Provide indirect fire support from prepared positions'
    },
    tactics: {
      withdrawThreshold: 0.7,
      engagementRange: 'long',
      hasOrganicMortars: true,
      hasATGM: false,
      hasADA: false,
      canCallIndirectFire: true
    }
  },

  {
    id: 'opfor_artillery_battery',
    name: 'SP Artillery Battery (152mm)',
    echelon: 'company',
    type: 'artillery',
    personnel: { min: 60, likely: 75, max: 90 },
    vehicles: { spg_2s19: 6, mtlb: 2, truck: 6 },
    weapons: { spg_152mm: 6, ak74: 60 },
    combatPower: { min: 40, likely: 55, max: 70 },
    speeds: { road: 35, crossCountry: 15, restricted: 5 },
    modifiers: {
      vsArmor: 0.6,
      vsInfantry: 1.5,
      vsMech: 1.0,
      defensive: 0.8,
      night: 0.7
    },
    defaultBehavior: {
      type: 'static',
      description: 'General support fires from 15-20km'
    },
    tactics: {
      withdrawThreshold: 0.8,
      engagementRange: 'long',
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: false,
      canCallIndirectFire: true
    }
  },

  // ---------------------------------------------------------------------------
  // AIR DEFENSE
  // ---------------------------------------------------------------------------
  {
    id: 'opfor_ada_platoon',
    name: 'ADA Platoon (MANPADS)',
    echelon: 'platoon',
    type: 'air_defense',
    personnel: { min: 15, likely: 20, max: 25 },
    vehicles: { mtlb: 3 },
    weapons: { sa18_igla: 9, ak74: 18 },
    combatPower: { min: 10, likely: 15, max: 20 },
    speeds: { road: 50, crossCountry: 30, restricted: 10 },
    modifiers: {
      vsArmor: 0.2,
      vsInfantry: 0.5,
      vsMech: 0.3,
      defensive: 1.0,
      night: 0.6
    },
    defaultBehavior: {
      type: 'static',
      description: 'Provide point air defense for critical assets'
    },
    tactics: {
      withdrawThreshold: 0.6,
      engagementRange: 'long',
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: true,
      canCallIndirectFire: false
    }
  },

  {
    id: 'opfor_ada_battery',
    name: 'ADA Battery (SA-15/Tunguska)',
    echelon: 'company',
    type: 'air_defense',
    personnel: { min: 40, likely: 55, max: 70 },
    vehicles: { sa15_tor: 4, tunguska: 2, mtlb: 4 },
    weapons: { sam_medium: 4, spaag_30mm: 2, ak74: 50 },
    combatPower: { min: 30, likely: 40, max: 50 },
    speeds: { road: 45, crossCountry: 25, restricted: 8 },
    modifiers: {
      vsArmor: 0.3,
      vsInfantry: 0.6,
      vsMech: 0.4,
      defensive: 1.0,
      night: 0.75
    },
    defaultBehavior: {
      type: 'static',
      description: 'Area air defense umbrella for maneuver units'
    },
    tactics: {
      withdrawThreshold: 0.5,
      engagementRange: 'long',
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: true,
      canCallIndirectFire: false
    }
  },

  // ---------------------------------------------------------------------------
  // SPECIAL PURPOSE FORCES
  // ---------------------------------------------------------------------------
  {
    id: 'opfor_spetsnaz_team',
    name: 'Spetsnaz Team',
    echelon: 'squad',
    type: 'reconnaissance',
    personnel: { min: 6, likely: 8, max: 12 },
    vehicles: {},  // Typically dismounted
    weapons: { ak74: 6, pkm: 1, rpg7: 2, svd: 2, vss: 2 },
    combatPower: { min: 15, likely: 20, max: 28 },
    speeds: { road: 5, crossCountry: 4, restricted: 3 },  // Dismounted
    modifiers: {
      vsArmor: 0.5,
      vsInfantry: 1.3,
      vsMech: 0.6,
      defensive: 1.4,
      night: 0.95  // Excellent night capability
    },
    defaultBehavior: {
      type: 'delay',
      description: 'Reconnaissance, sabotage, ambush operations behind enemy lines'
    },
    tactics: {
      withdrawThreshold: 0.8,
      engagementRange: 'close',
      maxEngagementTime: 0.5,  // Quick strikes
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: false,
      canCallIndirectFire: true
    }
  },

  // ---------------------------------------------------------------------------
  // PLA UNITS (T2COM G2 Assessment 1-1)
  // ---------------------------------------------------------------------------
  {
    id: 'pla_combined_arms_bn',
    name: 'PLA Combined Arms Battalion',
    echelon: 'battalion',
    type: 'mechanized',
    personnel: { min: 450, likely: 550, max: 650 },
    vehicles: { ifv_zbd04a: 31, mbt_type99: 10, spg_plz05: 6 },
    weapons: {
      qbz95: 400, pkm_type80: 27, atgm_hj12: 9,
      mortar_120mm: 6, manpads_qw2: 9
    },
    combatPower: { min: 75, likely: 95, max: 115 },
    speeds: { road: 50, crossCountry: 30, restricted: 10 },
    modifiers: {
      vsArmor: 1.0,
      vsInfantry: 1.1,
      vsMech: 1.0,
      defensive: 1.4,
      night: 0.85
    },
    defaultBehavior: {
      type: 'defend',
      description: 'Active defense - tactically offensive within defensive framework'
    },
    tactics: {
      withdrawThreshold: 0.35,  // T2COM: PLA slightly higher than Russian
      counterattackThreshold: 0.5,
      counterattackCondition: 'enemy_fixed',
      engagementRange: 'medium',
      securityZoneDepth: 8,  // T2COM: battalion = 8km for PLA
      hasOrganicMortars: true,
      hasATGM: true,
      hasADA: true,
      canCallIndirectFire: true
    }
  },

  {
    id: 'pla_combined_arms_bde',
    name: 'PLA Combined Arms Brigade',
    echelon: 'brigade',
    type: 'mechanized',
    personnel: { min: 4500, likely: 5500, max: 6500 },
    vehicles: {
      ifv_zbd04a: 124, mbt_type99: 40,
      spg_plz05: 24, mlrs_phl03: 12
    },
    weapons: {
      qbz95: 3500, manpads_qw2: 36,
      sam_hq17: 6, atgm_hj12: 36
    },
    combatPower: { min: 250, likely: 320, max: 400 },
    speeds: { road: 45, crossCountry: 25, restricted: 8 },
    modifiers: {
      vsArmor: 1.1,
      vsInfantry: 1.2,
      vsMech: 1.1,
      defensive: 1.5,
      night: 0.85
    },
    defaultBehavior: {
      type: 'defend',
      description: 'Systems confrontation approach - integrated fires and maneuver'
    },
    tactics: {
      withdrawThreshold: 0.30,  // Brigade level: fight harder
      counterattackThreshold: 0.5,
      counterattackCondition: 'penetration_into_depths',
      engagementRange: 'long',
      securityZoneDepth: 15,  // T2COM: brigade = 15km for PLA
      hasOrganicMortars: true,
      hasATGM: true,
      hasADA: true,  // "Ground-based air defenses most critical component"
      canCallIndirectFire: true
    }
  },

  {
    id: 'pla_armor_battalion',
    name: 'PLA Armor Battalion',
    echelon: 'battalion',
    type: 'tank',
    personnel: { min: 200, likely: 250, max: 300 },
    vehicles: { mbt_type99a: 31, ifv_zbd04a: 4 },
    weapons: { qbz95: 180 },
    combatPower: { min: 85, likely: 105, max: 130 },
    speeds: { road: 55, crossCountry: 40, restricted: 15 },
    modifiers: {
      vsArmor: 1.3,
      vsInfantry: 0.8,
      vsMech: 1.2,
      defensive: 1.2,
      night: 0.9
    },
    defaultBehavior: {
      type: 'counterattack',
      description: 'Exploit success or restore defense through counterattack'
    },
    tactics: {
      withdrawThreshold: 0.40,
      counterattackThreshold: 0.55,
      counterattackCondition: 'penetration',
      engagementRange: 'long',
      hasOrganicMortars: false,
      hasATGM: false,
      hasADA: false,
      canCallIndirectFire: true
    }
  }
];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

export function getOPFORTemplate(id: string): OPFORTemplate | undefined {
  return OPFOR_TEMPLATES.find(t => t.id === id);
}

export function getOPFORTemplatesByEchelon(echelon: Echelon): OPFORTemplate[] {
  return OPFOR_TEMPLATES.filter(t => t.echelon === echelon);
}

export function getOPFORTemplatesByType(type: OPFORUnitType): OPFORTemplate[] {
  return OPFOR_TEMPLATES.filter(t => t.type === type);
}

// Get all templates grouped by echelon for UI
export function getOPFORTemplatesGrouped(): Record<Echelon, OPFORTemplate[]> {
  return {
    team: [],
    squad: OPFOR_TEMPLATES.filter(t => t.echelon === 'squad'),
    platoon: OPFOR_TEMPLATES.filter(t => t.echelon === 'platoon'),
    company: OPFOR_TEMPLATES.filter(t => t.echelon === 'company'),
    battalion: OPFOR_TEMPLATES.filter(t => t.echelon === 'battalion'),
    brigade: OPFOR_TEMPLATES.filter(t => t.echelon === 'brigade'),
  };
}

// Calculate likely combat power with modifiers
export function calculateOPFORCombatPower(
  template: OPFORTemplate,
  strengthPercentage: number,  // 0-100
  isDefending: boolean,
  isNight: boolean,
  targetType: 'armor' | 'infantry' | 'mechanized'
): number {
  let basePower = template.combatPower.likely * (strengthPercentage / 100);

  // Apply target type modifier
  switch (targetType) {
    case 'armor':
      basePower *= template.modifiers.vsArmor;
      break;
    case 'infantry':
      basePower *= template.modifiers.vsInfantry;
      break;
    case 'mechanized':
      basePower *= template.modifiers.vsMech;
      break;
  }

  // Apply defensive modifier
  if (isDefending) {
    basePower *= template.modifiers.defensive;
  }

  // Apply night modifier
  if (isNight) {
    basePower *= template.modifiers.night;
  }

  return Math.round(basePower);
}
