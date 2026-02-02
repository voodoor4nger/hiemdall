// Based on TC 7-100.2 Opposing Force Tactics
// Chapters 4 (Offense), 5 (Defense), 6 (Enabling Operations)
// All data is UNCLASSIFIED / APPROVED FOR PUBLIC RELEASE

import { OPFORBehaviorType } from './opforTemplates';

// =============================================================================
// BEHAVIOR PARAMETERS
// =============================================================================

export interface BehaviorParameters {
  // When to withdraw (0.0-1.0 = percentage of strength remaining)
  withdrawThreshold: number;

  // When to counterattack (enemy strength threshold - counterattacks when enemy drops below this)
  counterattackTrigger: number;

  // How long to engage before displacing (hours)
  maxEngagementTime: number | null;

  // Defensive bonus multiplier
  defenseMultiplier: number;

  // Will pursue retreating enemy?
  willPursue: boolean;

  // Accepts reinforcement?
  acceptsReinforcement: boolean;

  // Description for UI
  description: string;

  // Tactical notes for staff
  tacticalNotes: string[];
}

// =============================================================================
// TC 7-100.2 DOCTRINE-BASED BEHAVIOR PARAMETERS
// =============================================================================

export const OPFOR_BEHAVIORS: Record<OPFORBehaviorType, BehaviorParameters> = {

  // STATIC: Fixed position, no maneuver
  // Used for: Checkpoints, bunkers, key terrain, artillery positions
  static: {
    withdrawThreshold: 0.2,      // Fight nearly to destruction
    counterattackTrigger: 0,      // Never counterattacks
    maxEngagementTime: null,      // No time limit
    defenseMultiplier: 1.5,       // Strong defensive bonus (prepared)
    willPursue: false,
    acceptsReinforcement: true,
    description: 'Fixed position, fights in place until destroyed or ordered to withdraw',
    tacticalNotes: [
      'Will not withdraw unless explicitly ordered',
      'Maximum defensive bonus from prepared positions',
      'Ideal for key terrain, checkpoints, artillery',
      'May be bypassed if not on critical axis'
    ]
  },

  // DEFEND: TC 7-100.2 Chapter 5 defensive doctrine
  // "Defense in depth with counterattack reserve"
  // T2COM G2 Assessment 1-2: Russian units reconstitute at 30% strength
  defend: {
    withdrawThreshold: 0.30,      // T2COM: "reconstituting units at 30-percent strength"
    counterattackTrigger: 0.5,    // Counterattack when enemy at 50%
    maxEngagementTime: null,
    defenseMultiplier: 1.4,
    willPursue: false,
    acceptsReinforcement: true,
    description: 'Prepared defense with counterattack capability when enemy weakens',
    tacticalNotes: [
      'TC 7-100.2 Chapter 5: Defense in depth',
      'T2COM Assessment 1-2: Units fight to 30% before withdrawal',
      'Interlocking fields of fire',
      'Will counterattack when enemy force drops below 50%',
      'Reserves positioned for local counterattack'
    ]
  },

  // DELAY: TC 7-100.2 Chapter 6 - Retrograde Operations
  // "Trade space for time while inflicting maximum casualties"
  // T2COM: "engage long enough to cause deployment before moving back"
  delay: {
    withdrawThreshold: 0.7,       // Withdraw early to preserve force
    counterattackTrigger: 0,      // No counterattack
    maxEngagementTime: 2,         // Disengage after 2 hours max
    defenseMultiplier: 1.2,
    willPursue: false,
    acceptsReinforcement: false,   // Keep moving, don't stack up
    description: 'Trade space for time, withdraw after 2 hours or 30% casualties',
    tacticalNotes: [
      'TC 7-100.2 Chapter 6: Retrograde Operations',
      'T2COM: Purpose is to force enemy to deploy under fire',
      'Primary mission is to slow enemy advance',
      'Will NOT become decisively engaged',
      'Maximum 2-hour engagement before displacement',
      'Withdraws at 70% strength to preserve force',
      'Uses successive or alternating positions'
    ]
  },

  // COUNTERATTACK: TC 7-100.2 Chapter 5.4
  // "Restore the defense or exploit enemy weakness"
  // T2COM: "If attackers push into the depths of forward regiments' defenses"
  counterattack: {
    withdrawThreshold: 0.5,
    counterattackTrigger: 0.6,    // Aggressive - attacks at 60% enemy strength
    maxEngagementTime: 4,         // Time-limited attack
    defenseMultiplier: 1.0,       // No defensive bonus (attacking)
    willPursue: true,
    acceptsReinforcement: true,
    description: 'Aggressive posture, attacks when enemy penetrates into depths of defense',
    tacticalNotes: [
      'TC 7-100.2 Chapter 5.4: Counterattack doctrine',
      'T2COM: Triggered by penetration into depths of forward defenses',
      'Reserve type: tank division or MR brigade',
      'Attack direction: front, flank, or rear of penetration',
      'Attacks when enemy combat power drops to 60%',
      'May pursue retreating enemy forces',
      'Time-limited to 4 hours to avoid overextension'
    ]
  },

  // ATTACK: TC 7-100.2 Chapter 4 - Offensive Operations
  // "Seize initiative through violent, rapid action"
  attack: {
    withdrawThreshold: 0.35,      // Committed to attack
    counterattackTrigger: 0,      // Already attacking
    maxEngagementTime: 6,
    defenseMultiplier: 0.8,       // Penalty when attacking
    willPursue: true,
    acceptsReinforcement: true,
    description: 'Offensive operations, will pursue retreating forces',
    tacticalNotes: [
      'TC 7-100.2 Chapter 4: Offensive Operations',
      'Seeks decisive engagement',
      'Will exploit success and pursue',
      'Reduced effectiveness in defense',
      'Committed to 6-hour offensive window'
    ]
  },

  // WITHDRAW: TC 7-100.2 Chapter 6.3
  // "Break contact and move to rear"
  withdraw: {
    withdrawThreshold: 0.9,       // Leaves at first significant contact
    counterattackTrigger: 0,
    maxEngagementTime: 0.5,       // Brief delaying action only
    defenseMultiplier: 0.7,
    willPursue: false,
    acceptsReinforcement: false,
    description: 'Breaking contact, minimal engagement - leaves at first contact',
    tacticalNotes: [
      'TC 7-100.2 Chapter 6.3: Withdrawal',
      'Primary mission is to break contact',
      'Minimal engagement only to cover withdrawal',
      'Will not accept reinforcement',
      'Maximum 30-minute delay before departing'
    ]
  }
};

// =============================================================================
// POSTURE-LEVEL MODIFIERS (Overall Force Stance)
// =============================================================================

export interface PostureParameters {
  description: string;
  globalCombatPowerModifier: number;
  movementSpeedModifier: number;
  defenseModifier: number;
  defaultBehavior: OPFORBehaviorType;
  reinforcementPriority: 'high' | 'medium' | 'low';
  tacticalNotes: string[];
}

export const OPFOR_POSTURES: Record<string, PostureParameters> = {
  offensive: {
    description: 'Force conducting offensive operations',
    globalCombatPowerModifier: 1.1,    // +10% combat power
    movementSpeedModifier: 1.2,        // +20% movement speed
    defenseModifier: 0.9,              // -10% when forced to defend
    defaultBehavior: 'attack',
    reinforcementPriority: 'high',
    tacticalNotes: [
      'Main effort receives priority reinforcement',
      'Faster operational tempo',
      'Accepts higher risk for decisive results'
    ]
  },

  defensive: {
    description: 'Force in prepared defensive positions',
    globalCombatPowerModifier: 1.0,
    movementSpeedModifier: 0.9,        // Slower due to prepared positions
    defenseModifier: 1.3,              // +30% when defending
    defaultBehavior: 'defend',
    reinforcementPriority: 'medium',
    tacticalNotes: [
      'Emphasis on terrain preparation',
      'Interlocking fields of fire',
      'Counterattack reserves positioned'
    ]
  },

  retrograde: {
    description: 'Force conducting retrograde operations',
    globalCombatPowerModifier: 0.9,    // -10% due to disruption
    movementSpeedModifier: 1.3,        // +30% movement speed
    defenseModifier: 1.1,
    defaultBehavior: 'delay',
    reinforcementPriority: 'low',
    tacticalNotes: [
      'Trading space for time',
      'Successive positions prepared',
      'Avoid decisive engagement'
    ]
  },

  hasty_defense: {
    description: 'Force in hasty defensive positions',
    globalCombatPowerModifier: 1.0,
    movementSpeedModifier: 1.0,
    defenseModifier: 1.15,             // Reduced vs prepared defense
    defaultBehavior: 'defend',
    reinforcementPriority: 'medium',
    tacticalNotes: [
      'Limited time for preparation',
      'Reduced defensive positions',
      'May transition to prepared defense'
    ]
  },

  reserve: {
    description: 'Force held in reserve',
    globalCombatPowerModifier: 1.0,
    movementSpeedModifier: 1.1,
    defenseModifier: 1.0,
    defaultBehavior: 'counterattack',
    reinforcementPriority: 'high',
    tacticalNotes: [
      'Positioned for counterattack',
      'High readiness status',
      'May be committed to exploit success or restore defense'
    ]
  }
};

// =============================================================================
// ENGAGEMENT RULES (TC 7-100.2 Chapter 3)
// =============================================================================

export interface EngagementRule {
  minRatio: number;          // Minimum friendly:enemy ratio to attack
  maxRatio: number;          // Maximum ratio (may disengage if exceeded)
  targetPriority: string[];  // Target engagement priority
  breakOffConditions: string[];
}

export const ENGAGEMENT_RULES: Record<OPFORBehaviorType, EngagementRule> = {
  static: {
    minRatio: 0,             // Will engage regardless of odds
    maxRatio: Infinity,
    targetPriority: ['armor', 'mechanized', 'infantry', 'support'],
    breakOffConditions: ['ordered', 'ammunition_depleted']
  },

  defend: {
    minRatio: 0.3,           // Will defend at 3:1 disadvantage
    maxRatio: Infinity,
    targetPriority: ['armor', 'mechanized', 'infantry', 'support'],
    breakOffConditions: ['strength_threshold', 'position_untenable', 'ordered']
  },

  delay: {
    minRatio: 0.5,           // Needs reasonable odds
    maxRatio: 2.0,           // Disengages if badly outnumbered
    targetPriority: ['lead_element', 'command', 'logistics'],
    breakOffConditions: ['time_limit', 'strength_threshold', 'enemy_bypass']
  },

  counterattack: {
    minRatio: 0.8,           // Needs near parity or better
    maxRatio: 3.0,
    targetPriority: ['weakened_unit', 'flank', 'penetration_force'],
    breakOffConditions: ['objective_achieved', 'strength_threshold', 'time_limit']
  },

  attack: {
    minRatio: 1.0,           // Needs at least parity
    maxRatio: 5.0,
    targetPriority: ['command', 'air_defense', 'artillery', 'armor'],
    breakOffConditions: ['objective_achieved', 'strength_threshold', 'culmination']
  },

  withdraw: {
    minRatio: 0,             // Will break contact regardless
    maxRatio: 0.5,           // Disengages if even slightly pressured
    targetPriority: ['pursuing_force'],
    breakOffConditions: ['contact_broken', 'time_limit']
  }
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

export function getBehaviorParameters(behavior: OPFORBehaviorType): BehaviorParameters {
  return OPFOR_BEHAVIORS[behavior];
}

export function getPostureParameters(posture: string): PostureParameters | undefined {
  return OPFOR_POSTURES[posture];
}

export function getEngagementRules(behavior: OPFORBehaviorType): EngagementRule {
  return ENGAGEMENT_RULES[behavior];
}

// Determine if unit should withdraw based on doctrine
export function shouldWithdraw(
  behavior: OPFORBehaviorType,
  currentStrength: number,
  initialStrength: number,
  engagementTimeHours: number
): { shouldWithdraw: boolean; reason: string } {
  const params = OPFOR_BEHAVIORS[behavior];
  const strengthRatio = currentStrength / initialStrength;

  // Check strength threshold
  if (strengthRatio <= params.withdrawThreshold) {
    return {
      shouldWithdraw: true,
      reason: `Strength dropped to ${Math.round(strengthRatio * 100)}% (threshold: ${Math.round(params.withdrawThreshold * 100)}%)`
    };
  }

  // Check time limit for time-limited behaviors
  if (params.maxEngagementTime !== null && engagementTimeHours >= params.maxEngagementTime) {
    return {
      shouldWithdraw: true,
      reason: `Engagement time limit reached (${params.maxEngagementTime} hours)`
    };
  }

  return { shouldWithdraw: false, reason: '' };
}

// Determine if unit should counterattack
export function shouldCounterattack(
  behavior: OPFORBehaviorType,
  enemyStrengthRatio: number,  // Enemy's current/initial strength
  ownStrengthRatio: number     // Own current/initial strength
): { shouldCounterattack: boolean; reason: string } {
  const params = OPFOR_BEHAVIORS[behavior];

  // Only certain behaviors can counterattack
  if (params.counterattackTrigger === 0) {
    return { shouldCounterattack: false, reason: 'Behavior does not permit counterattack' };
  }

  // Check if enemy is weak enough
  if (enemyStrengthRatio <= params.counterattackTrigger) {
    // Also check if we have enough strength to counterattack
    if (ownStrengthRatio >= params.withdrawThreshold + 0.1) {
      return {
        shouldCounterattack: true,
        reason: `Enemy weakened to ${Math.round(enemyStrengthRatio * 100)}% (trigger: ${Math.round(params.counterattackTrigger * 100)}%)`
      };
    }
  }

  return { shouldCounterattack: false, reason: '' };
}

// Calculate effective combat power with posture modifiers
export function applyPostureModifiers(
  baseCombatPower: number,
  posture: string,
  isDefending: boolean
): number {
  const postureParams = OPFOR_POSTURES[posture];
  if (!postureParams) return baseCombatPower;

  let effectivePower = baseCombatPower * postureParams.globalCombatPowerModifier;

  if (isDefending) {
    effectivePower *= postureParams.defenseModifier;
  }

  return effectivePower;
}

// Get behavior description for UI
export function getBehaviorDescription(behavior: OPFORBehaviorType): string {
  return OPFOR_BEHAVIORS[behavior].description;
}

// Get all behaviors for UI dropdown
export function getAllBehaviors(): { value: OPFORBehaviorType; label: string; description: string }[] {
  return (Object.entries(OPFOR_BEHAVIORS) as [OPFORBehaviorType, BehaviorParameters][]).map(
    ([key, params]) => ({
      value: key,
      label: key.charAt(0).toUpperCase() + key.slice(1).replace('_', ' '),
      description: params.description
    })
  );
}

// =============================================================================
// T2COM G2 THREAT ASSESSMENT DOCTRINE OBJECTS
// =============================================================================

// T2COM G2 Assessment 1-2: How Russia Fights in LSCO (August 2025)
export const RUSSIAN_DOCTRINE = {
  // Units reconstitute when strength drops to 30%
  reconstitutionThreshold: 0.30,

  // Security zone configuration
  securityZone: {
    maxDepth: 40,  // km - "security zone will be up to 40 kilometers deep"
    depthByEchelon: {
      division: 40,
      brigade: 20,
      battalion: 10,
      company: 5
    },
    purpose: 'detect_direction_attrit_through_fires'
  },

  // Defensive philosophy
  defense: {
    philosophy: 'attrition_throughout_movement',
    artilleryRole: 'fire_and_move',
    uavRole: 'search_and_strike_columns',
    interlockingFires: true
  },

  // Counterattack doctrine
  counterattack: {
    reserveType: 'tank_division_or_mr_brigade',
    attackDirection: ['front', 'flank', 'rear'],
    trigger: 'penetration_into_depths',
    purpose: 'restore_defense_or_destroy_penetration'
  },

  // Force structure notes
  forceStructure: {
    primaryManeuverUnit: 'battalion_tactical_group',
    tankCompanyPerBattalion: true,
    organicArtilleryFromDivision: true
  }
};

// T2COM G2 Assessment 1-1: How China Fights in LSCO (April 2025)
export const PLA_DOCTRINE = {
  // Operational concept
  operationalConcept: 'systems_confrontation',

  // Target priority for fires
  targetPriority: [
    'command',
    'firepower_strike',
    'information',
    'reconnaissance',
    'support'
  ],

  // Ground force structure
  groundStructure: {
    brigadeComposition: {
      maneuverBattalions: 4,
      supportBattalions: ['artillery', 'ada', 'recon', 'css']
    },
    primaryManeuverUnit: 'battalion'
  },

  // Tactical approach
  tactics: {
    approach: 'winning_small_battles_for_total_victory',
    emphasis: 'local_superiority_at_decisive_points',
    withdrawThreshold: 0.35  // Slightly higher than Russian
  },

  // ADA emphasis
  adaPriority: 'critical',  // "Ground-based air defenses most critical component"

  // Security zone
  securityZone: {
    depthByEchelon: {
      brigade: 15,
      battalion: 8,
      company: 3
    }
  }
};

// Get doctrine-specific withdrawal threshold
export function getDoctrineWithdrawThreshold(
  doctrine: 'russian' | 'pla' | 'default',
  _echelon?: string  // Reserved for future echelon-specific thresholds
): number {
  switch (doctrine) {
    case 'russian':
      return RUSSIAN_DOCTRINE.reconstitutionThreshold;  // 0.30
    case 'pla':
      return PLA_DOCTRINE.tactics.withdrawThreshold;    // 0.35
    default:
      return 0.40;  // TC 7-100 default
  }
}

// Get security zone depth by echelon and doctrine
export function getSecurityZoneDepth(
  doctrine: 'russian' | 'pla' | 'default',
  echelon: 'division' | 'brigade' | 'battalion' | 'company'
): number {
  if (doctrine === 'russian') {
    return RUSSIAN_DOCTRINE.securityZone.depthByEchelon[echelon] || 10;
  }
  if (doctrine === 'pla') {
    return PLA_DOCTRINE.securityZone.depthByEchelon[echelon as keyof typeof PLA_DOCTRINE.securityZone.depthByEchelon] || 8;
  }
  // Default TC 7-100 values
  const defaults: Record<string, number> = {
    division: 25,
    brigade: 15,
    battalion: 8,
    company: 3
  };
  return defaults[echelon] || 8;
}
