/**
 * OPERATION IRON HAMMER - Demo Scenario
 *
 * A realistic Brigade-level attack mission for end-to-end testing
 * and demonstrations of the COA Monte Carlo Simulator.
 *
 * SITUATION: 2nd Brigade Combat Team, 1st Armored Division conducts
 * an attack to seize two key terrain objectives along the RIVER VIPER
 * corridor. Enemy forces (52nd Motorized Rifle Brigade) are defending
 * in depth with prepared positions.
 *
 * MISSION: 2BCT attacks NLT H+2 to seize OBJ LION and OBJ TIGER IOT
 * enable Division passage of lines.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  Scenario,
  BattlefieldNode,
  BattlefieldEdge,
  Unit,
  EnemyUnit,
  COA,
  Phase,
  UnitAssignment,
  RouteSegment,
  Assumption,
  EnvironmentConfig,
  EnemySituation,
} from '../shared/types';
import { calculateAllMovementTimes } from '../renderer/utils/movement';

// ============================================================================
// BATTLEFIELD NODES
// ============================================================================

const DEMO_NODES: BattlefieldNode[] = [
  // Assembly Areas (Start Positions)
  {
    id: 'aa_north',
    type: 'assembly_area',
    name: 'AA WOLFPACK',
    position: { x: 120, y: 150 },
    terrainType: 'restricted',
    controlledBy: 'friendly',
    properties: {},
  },
  {
    id: 'aa_south',
    type: 'assembly_area',
    name: 'AA RAPTOR',
    position: { x: 120, y: 450 },
    terrainType: 'restricted',
    controlledBy: 'friendly',
    properties: {},
  },

  // Phase Lines
  {
    id: 'pl_blue',
    type: 'phase_line',
    name: 'PL BLUE',
    position: { x: 280, y: 300 },
    terrainType: 'unrestricted',
    controlledBy: 'neutral',
    properties: {},
  },
  {
    id: 'pl_red',
    type: 'phase_line',
    name: 'PL RED',
    position: { x: 520, y: 300 },
    terrainType: 'unrestricted',
    controlledBy: 'neutral',
    properties: {},
  },
  {
    id: 'pl_green',
    type: 'phase_line',
    name: 'PL GREEN',
    position: { x: 750, y: 300 },
    terrainType: 'unrestricted',
    controlledBy: 'neutral',
    properties: {},
  },

  // Crossing Sites
  {
    id: 'xs_north',
    type: 'crossing_site',
    name: 'XS ALPHA',
    position: { x: 400, y: 180 },
    terrainType: 'restricted',
    controlledBy: 'neutral',
    properties: {
      crossingType: 'bridge',
      crossingCapacity: 20,
      destructible: true,
      intactProbability: 0.75,
    },
  },
  {
    id: 'xs_central',
    type: 'crossing_site',
    name: 'XS BRAVO',
    position: { x: 400, y: 300 },
    terrainType: 'restricted',
    controlledBy: 'enemy',
    properties: {
      crossingType: 'bridge',
      crossingCapacity: 25,
      destructible: true,
      intactProbability: 0.60,
      defensiveModifier: 1.3,
    },
  },
  {
    id: 'xs_south',
    type: 'crossing_site',
    name: 'XS CHARLIE',
    position: { x: 400, y: 420 },
    terrainType: 'restricted',
    controlledBy: 'neutral',
    properties: {
      crossingType: 'ford',
      crossingCapacity: 10,
      destructible: false,
      intactProbability: 0.65,
    },
  },

  // Named Areas of Interest
  {
    id: 'nai_1',
    type: 'nai',
    name: 'NAI 1',
    position: { x: 320, y: 120 },
    terrainType: 'restricted',
    controlledBy: 'neutral',
    properties: {},
  },
  {
    id: 'nai_2',
    type: 'nai',
    name: 'NAI 2',
    position: { x: 500, y: 380 },
    terrainType: 'restricted',
    controlledBy: 'neutral',
    properties: {},
  },

  // Key Terrain
  {
    id: 'kt_hill',
    type: 'key_terrain',
    name: 'HILL 451',
    position: { x: 580, y: 200 },
    terrainType: 'restricted',
    controlledBy: 'enemy',
    properties: {
      defensiveModifier: 1.3,
    },
  },

  // Objectives
  {
    id: 'obj_lion',
    type: 'objective',
    name: 'OBJ LION',
    position: { x: 680, y: 180 },
    terrainType: 'restricted',
    controlledBy: 'enemy',
    properties: {
      isEndState: true,
      defensiveModifier: 1.4,
    },
  },
  {
    id: 'obj_tiger',
    type: 'objective',
    name: 'OBJ TIGER',
    position: { x: 680, y: 420 },
    terrainType: 'restricted',
    controlledBy: 'enemy',
    properties: {
      isEndState: true,
      defensiveModifier: 1.3,
    },
  },

  // Supply Point
  {
    id: 'sp_main',
    type: 'supply_point',
    name: 'BSA THUNDER',
    position: { x: 80, y: 300 },
    terrainType: 'unrestricted',
    controlledBy: 'friendly',
    properties: {
      fuelAvailable: 50000,
      ammoAvailable: 1000,
    },
  },
];

// ============================================================================
// ROUTES / EDGES
// ============================================================================

function createEdge(
  id: string,
  from: string,
  to: string,
  routeType: BattlefieldEdge['routeType'],
  distance: number
): BattlefieldEdge {
  return {
    id,
    sourceNodeId: from,
    targetNodeId: to,
    distance,
    routeType,
    movementTimeByUnitType: calculateAllMovementTimes(distance, routeType),
  };
}

const DEMO_EDGES: BattlefieldEdge[] = [
  // From Assembly Areas
  createEdge('e1', 'aa_north', 'pl_blue', 'improved_road', 12),
  createEdge('e2', 'aa_north', 'nai_1', 'trail', 10),
  createEdge('e3', 'aa_south', 'pl_blue', 'improved_road', 12),

  // PL BLUE to Crossing Sites
  createEdge('e4', 'pl_blue', 'xs_north', 'highway', 9),
  createEdge('e5', 'pl_blue', 'xs_central', 'highway', 8),
  createEdge('e6', 'pl_blue', 'xs_south', 'improved_road', 10),

  // NAI 1 connections
  createEdge('e7', 'nai_1', 'xs_north', 'trail', 6),

  // Crossing Sites to PL RED
  createEdge('e8', 'xs_north', 'pl_red', 'improved_road', 8),
  createEdge('e9', 'xs_central', 'pl_red', 'highway', 7),
  createEdge('e10', 'xs_south', 'pl_red', 'improved_road', 9),

  // XS NORTH to HILL 451
  createEdge('e11', 'xs_north', 'kt_hill', 'cross_country', 12),

  // PL RED branches
  createEdge('e12', 'pl_red', 'kt_hill', 'improved_road', 6),
  createEdge('e13', 'pl_red', 'nai_2', 'improved_road', 5),

  // To Objectives
  createEdge('e14', 'kt_hill', 'obj_lion', 'improved_road', 7),
  createEdge('e15', 'pl_red', 'obj_lion', 'highway', 12),
  createEdge('e16', 'nai_2', 'obj_tiger', 'improved_road', 10),
  createEdge('e17', 'pl_red', 'obj_tiger', 'highway', 12),

  // Objectives to PL GREEN
  createEdge('e18', 'obj_lion', 'pl_green', 'highway', 5),
  createEdge('e19', 'obj_tiger', 'pl_green', 'highway', 5),

  // Supply route
  createEdge('e20', 'sp_main', 'aa_north', 'highway', 6),
  createEdge('e21', 'sp_main', 'aa_south', 'highway', 6),

  // Additional connections
  createEdge('e22', 'xs_south', 'nai_2', 'improved_road', 7),
];

// ============================================================================
// FRIENDLY UNITS
// ============================================================================

const DEMO_FRIENDLY_UNITS: Unit[] = [
  {
    id: 'tf_1_32',
    name: 'TF 1-32 AR',
    templateId: 'us_armor_battalion',
    side: 'friendly',
    currentNodeId: 'aa_north',
    status: 'ready',
    fuelLevel: 100,
    ammoLevel: 100,
    strength: 95,
  },
  {
    id: 'tf_2_32',
    name: 'TF 2-32 IN',
    templateId: 'us_mech_battalion',
    side: 'friendly',
    currentNodeId: 'aa_south',
    status: 'ready',
    fuelLevel: 100,
    ammoLevel: 100,
    strength: 90,
  },
  {
    id: 'cav_sqdn',
    name: '1-10 CAV',
    templateId: 'us_cav_squadron',
    side: 'friendly',
    currentNodeId: 'aa_north',
    status: 'ready',
    fuelLevel: 100,
    ammoLevel: 100,
    strength: 85,
  },
];

// ============================================================================
// ENEMY FORCES (OPFOR)
// ============================================================================

const DEMO_ENEMY_UNITS: EnemyUnit[] = [
  // Security Zone
  {
    id: 'en_recon_1',
    name: 'Recon PLT (52 MRB)',
    templateId: 'opfor_recon_platoon',
    side: 'enemy',
    currentNodeId: 'nai_1',
    status: 'ready',
    fuelLevel: 80,
    ammoLevel: 90,
    strength: 100,
    presenceProbability: 0.70,
    strengthEstimate: {
      min: 'squad',
      likely: 'platoon',
      max: 'platoon',
      confidence: 0.7,
    },
    behavior: 'ambush',
  },

  // Crossing Site Defense
  {
    id: 'en_xs_north',
    name: 'MR PLT(+) (1/52 MRB)',
    templateId: 'opfor_mr_platoon_mech',
    side: 'enemy',
    currentNodeId: 'xs_north',
    status: 'ready',
    fuelLevel: 90,
    ammoLevel: 95,
    strength: 100,
    presenceProbability: 0.60,
    strengthEstimate: {
      min: 'squad',
      likely: 'platoon',
      max: 'company',
      confidence: 0.6,
    },
    behavior: 'static',
  },
  {
    id: 'en_xs_central',
    name: 'MR CO(-) (1/52 MRB)',
    templateId: 'opfor_mr_company_mech',
    side: 'enemy',
    currentNodeId: 'xs_central',
    status: 'ready',
    fuelLevel: 90,
    ammoLevel: 100,
    strength: 100,
    presenceProbability: 0.85,
    strengthEstimate: {
      min: 'platoon',
      likely: 'company',
      max: 'company',
      confidence: 0.8,
    },
    behavior: 'static',
  },
  {
    id: 'en_xs_south',
    name: 'MR PLT (2/52 MRB)',
    templateId: 'opfor_mr_platoon_mtz',
    side: 'enemy',
    currentNodeId: 'xs_south',
    status: 'ready',
    fuelLevel: 85,
    ammoLevel: 90,
    strength: 90,
    presenceProbability: 0.50,
    strengthEstimate: {
      min: 'squad',
      likely: 'platoon',
      max: 'platoon',
      confidence: 0.5,
    },
    behavior: 'defend_then_withdraw',
  },

  // Key Terrain
  {
    id: 'en_hill',
    name: 'MR PLT (3/52 MRB)',
    templateId: 'opfor_mr_platoon_mech',
    side: 'enemy',
    currentNodeId: 'kt_hill',
    status: 'ready',
    fuelLevel: 90,
    ammoLevel: 100,
    strength: 100,
    presenceProbability: 0.75,
    strengthEstimate: {
      min: 'squad',
      likely: 'platoon',
      max: 'company',
      confidence: 0.65,
    },
    behavior: 'static',
  },

  // Objective Defenses
  {
    id: 'en_obj_lion',
    name: 'MR CO (3/52 MRB)',
    templateId: 'opfor_mr_company_mech',
    side: 'enemy',
    currentNodeId: 'obj_lion',
    status: 'ready',
    fuelLevel: 95,
    ammoLevel: 100,
    strength: 100,
    presenceProbability: 0.90,
    strengthEstimate: {
      min: 'company',
      likely: 'company',
      max: 'battalion',
      confidence: 0.75,
    },
    behavior: 'static',
  },
  {
    id: 'en_obj_tiger',
    name: 'MR CO (2/52 MRB)',
    templateId: 'opfor_mr_company_mech',
    side: 'enemy',
    currentNodeId: 'obj_tiger',
    status: 'ready',
    fuelLevel: 95,
    ammoLevel: 100,
    strength: 100,
    presenceProbability: 0.85,
    strengthEstimate: {
      min: 'platoon',
      likely: 'company',
      max: 'company',
      confidence: 0.7,
    },
    behavior: 'static',
  },

  // Reserve
  {
    id: 'en_reserve',
    name: 'TANK CO (52 MRB)',
    templateId: 'opfor_tank_company',
    side: 'enemy',
    currentNodeId: 'nai_2',
    status: 'ready',
    fuelLevel: 100,
    ammoLevel: 100,
    strength: 100,
    presenceProbability: 0.65,
    strengthEstimate: {
      min: 'platoon',
      likely: 'company',
      max: 'company',
      confidence: 0.55,
    },
    behavior: 'counterattack',
  },

  // Fire Support
  {
    id: 'en_mortars',
    name: 'MTR BTRY (52 MRB)',
    templateId: 'opfor_mortar_battery',
    side: 'enemy',
    currentNodeId: 'obj_lion',
    status: 'ready',
    fuelLevel: 80,
    ammoLevel: 100,
    strength: 100,
    presenceProbability: 0.80,
    strengthEstimate: {
      min: 'platoon',
      likely: 'company',
      max: 'company',
      confidence: 0.7,
    },
    behavior: 'static',
  },
];

// ============================================================================
// COA 1: NORTHERN ENVELOPMENT
// ============================================================================

function createRouteSegment(edgeId: string, action: RouteSegment['action']): RouteSegment {
  return { edgeId, action };
}

const COA_1_PHASES: Phase[] = [
  {
    id: 'p1_c1',
    name: 'Phase 1: Passage & Crossing',
    order: 1,
    plannedStartTime: 0,
    plannedDuration: 6,
    transitionTrigger: 'criteria_met',
    successCriteria: [
      { type: 'control_node', targetNodeId: 'xs_north' },
    ],
  },
  {
    id: 'p2_c1',
    name: 'Phase 2: Seize Key Terrain',
    order: 2,
    plannedStartTime: 6,
    plannedDuration: 8,
    transitionTrigger: 'criteria_met',
    successCriteria: [
      { type: 'control_node', targetNodeId: 'kt_hill' },
    ],
  },
  {
    id: 'p3_c1',
    name: 'Phase 3: Seize Objectives',
    order: 3,
    plannedStartTime: 14,
    plannedDuration: 10,
    transitionTrigger: 'criteria_met',
    successCriteria: [
      { type: 'control_node', targetNodeId: 'obj_lion' },
      { type: 'control_node', targetNodeId: 'obj_tiger' },
    ],
  },
];

const COA_1_ASSIGNMENTS: UnitAssignment[] = [
  {
    unitId: 'cav_sqdn',
    role: 'security',
    route: [
      createRouteSegment('e2', 'move'),
      createRouteSegment('e7', 'move'),
    ],
    startTime: 0,
  },
  {
    unitId: 'tf_1_32',
    role: 'main_effort',
    route: [
      createRouteSegment('e1', 'move'),
      createRouteSegment('e4', 'move'),
      createRouteSegment('e11', 'assault'),
      createRouteSegment('e14', 'assault'),
    ],
    startTime: 1,
  },
  {
    unitId: 'tf_2_32',
    role: 'supporting',
    route: [
      createRouteSegment('e3', 'move'),
      createRouteSegment('e5', 'support_by_fire'),
      createRouteSegment('e9', 'move'),
      createRouteSegment('e17', 'assault'),
    ],
    startTime: 2,
  },
];

const COA_1_ASSUMPTIONS: Assumption[] = [
  {
    id: 'a1_c1',
    category: 'terrain',
    description: 'Bridge at XS ALPHA remains intact',
    confidence: 0.75,
    impactIfWrong: 'high',
    linkedVariable: 'bridge_xs_north',
  },
  {
    id: 'a2_c1',
    category: 'enemy',
    description: 'Enemy will not reinforce with division assets',
    confidence: 0.60,
    impactIfWrong: 'high',
  },
  {
    id: 'a3_c1',
    category: 'weather',
    description: 'Weather permits CAS employment',
    confidence: 0.70,
    impactIfWrong: 'high',
    linkedVariable: 'cas_available',
  },
  {
    id: 'a4_c1',
    category: 'external_support',
    description: 'Division artillery in support',
    confidence: 0.90,
    impactIfWrong: 'medium',
  },
  {
    id: 'a5_c1',
    category: 'logistics',
    description: 'MSR remains open throughout operation',
    confidence: 0.80,
    impactIfWrong: 'medium',
  },
];

const DEMO_COA_1: COA = {
  id: 'coa_1',
  name: 'COA 1: Northern Envelopment',
  description: 'Main effort through XS ALPHA to seize HILL 451, then OBJ LION. Supporting effort fixes enemy at XS BRAVO.',
  phases: COA_1_PHASES,
  unitAssignments: COA_1_ASSIGNMENTS,
  assumptions: COA_1_ASSUMPTIONS,
  decisionPoints: [
    {
      id: 'dp1_c1',
      triggerNodeId: 'xs_north',
      triggerCondition: 'XS ALPHA bridge status confirmed',
      options: ['Continue as planned', 'Shift to XS BRAVO', 'Conduct assault crossing'],
    },
  ],
  // COA 1 focuses on OBJ LION as main objective
  victoryConditions: {
    requiredObjectives: ['obj_lion'],
    conditionType: 'all',
    timeLimit: null, // No time limit - mission continues until objectives captured or force cannot continue
  },
};

// ============================================================================
// COA 2: CENTRAL PENETRATION
// ============================================================================

const COA_2_PHASES: Phase[] = [
  {
    id: 'p1_c2',
    name: 'Phase 1: Breach & Penetrate',
    order: 1,
    plannedStartTime: 0,
    plannedDuration: 8,
    transitionTrigger: 'criteria_met',
    successCriteria: [
      { type: 'control_node', targetNodeId: 'xs_central' },
    ],
  },
  {
    id: 'p2_c2',
    name: 'Phase 2: Exploit',
    order: 2,
    plannedStartTime: 8,
    plannedDuration: 6,
    transitionTrigger: 'time',
    successCriteria: [],
  },
  {
    id: 'p3_c2',
    name: 'Phase 3: Consolidate',
    order: 3,
    plannedStartTime: 14,
    plannedDuration: 6,
    transitionTrigger: 'criteria_met',
    successCriteria: [
      { type: 'control_node', targetNodeId: 'obj_lion' },
      { type: 'control_node', targetNodeId: 'obj_tiger' },
    ],
  },
];

const COA_2_ASSIGNMENTS: UnitAssignment[] = [
  {
    unitId: 'cav_sqdn',
    role: 'security',
    route: [
      createRouteSegment('e1', 'move'),
      createRouteSegment('e5', 'move'),
    ],
    startTime: 0,
  },
  {
    unitId: 'tf_1_32',
    role: 'main_effort',
    route: [
      createRouteSegment('e1', 'move'),
      createRouteSegment('e5', 'assault'),
      createRouteSegment('e9', 'move'),
      createRouteSegment('e15', 'assault'),
    ],
    startTime: 1,
  },
  {
    unitId: 'tf_2_32',
    role: 'supporting',
    route: [
      createRouteSegment('e3', 'move'),
      createRouteSegment('e5', 'assault'),
      createRouteSegment('e9', 'move'),
      createRouteSegment('e17', 'assault'),
    ],
    startTime: 1,
  },
];

const COA_2_ASSUMPTIONS: Assumption[] = [
  {
    id: 'a1_c2',
    category: 'terrain',
    description: 'Bridge at XS BRAVO intact or rapidly repairable',
    confidence: 0.60,
    impactIfWrong: 'high',
    linkedVariable: 'bridge_xs_central',
  },
  {
    id: 'a2_c2',
    category: 'enemy',
    description: 'Enemy tank reserve commits early',
    confidence: 0.55,
    impactIfWrong: 'high',
  },
  {
    id: 'a3_c2',
    category: 'friendly_capability',
    description: 'Engineers available for breach support',
    confidence: 0.85,
    impactIfWrong: 'high',
  },
  {
    id: 'a4_c2',
    category: 'weather',
    description: 'Weather permits CAS employment',
    confidence: 0.70,
    impactIfWrong: 'medium',
    linkedVariable: 'cas_available',
  },
];

const DEMO_COA_2: COA = {
  id: 'coa_2',
  name: 'COA 2: Central Penetration',
  description: 'Massed attack through XS BRAVO with both task forces. Accept higher risk at crossing for faster tempo.',
  phases: COA_2_PHASES,
  unitAssignments: COA_2_ASSIGNMENTS,
  assumptions: COA_2_ASSUMPTIONS,
  decisionPoints: [
    {
      id: 'dp1_c2',
      triggerNodeId: 'xs_central',
      triggerCondition: 'Casualties exceed 20% at crossing',
      options: ['Continue assault', 'Commit reserve', 'Bypass to XS CHARLIE'],
    },
  ],
  // COA 2 requires both objectives for decisive victory
  victoryConditions: {
    requiredObjectives: ['obj_lion', 'obj_tiger'],
    conditionType: 'all',
    timeLimit: null, // No time limit - mission continues until objectives captured or force cannot continue
  },
};

// ============================================================================
// COA 3: SOUTHERN HOOK
// ============================================================================

const COA_3_PHASES: Phase[] = [
  {
    id: 'p1_c3',
    name: 'Phase 1: Feint & Envelop',
    order: 1,
    plannedStartTime: 0,
    plannedDuration: 7,
    transitionTrigger: 'criteria_met',
    successCriteria: [
      { type: 'control_node', targetNodeId: 'xs_south' },
    ],
  },
  {
    id: 'p2_c3',
    name: 'Phase 2: Attack from South',
    order: 2,
    plannedStartTime: 7,
    plannedDuration: 10,
    transitionTrigger: 'criteria_met',
    successCriteria: [
      { type: 'control_node', targetNodeId: 'obj_tiger' },
    ],
  },
  {
    id: 'p3_c3',
    name: 'Phase 3: Roll North',
    order: 3,
    plannedStartTime: 17,
    plannedDuration: 8,
    transitionTrigger: 'criteria_met',
    successCriteria: [
      { type: 'control_node', targetNodeId: 'obj_lion' },
    ],
  },
];

const COA_3_ASSIGNMENTS: UnitAssignment[] = [
  {
    unitId: 'cav_sqdn',
    role: 'supporting',
    route: [
      createRouteSegment('e1', 'move'),
      createRouteSegment('e4', 'move'),
    ],
    startTime: 0,
  },
  {
    unitId: 'tf_2_32',
    role: 'supporting',
    route: [
      createRouteSegment('e3', 'move'),
      createRouteSegment('e5', 'support_by_fire'),
    ],
    startTime: 0,
  },
  {
    unitId: 'tf_1_32',
    role: 'main_effort',
    route: [
      createRouteSegment('e3', 'move'),
      createRouteSegment('e6', 'move'),
      createRouteSegment('e22', 'move'),
      createRouteSegment('e16', 'assault'),
    ],
    startTime: 1,
  },
];

const COA_3_ASSUMPTIONS: Assumption[] = [
  {
    id: 'a1_c3',
    category: 'terrain',
    description: 'XS CHARLIE ford is passable for armor',
    confidence: 0.55,
    impactIfWrong: 'catastrophic',
    linkedVariable: 'ford_xs_south',
  },
  {
    id: 'a2_c3',
    category: 'enemy',
    description: 'Enemy does not reinforce southern flank',
    confidence: 0.65,
    impactIfWrong: 'high',
  },
  {
    id: 'a3_c3',
    category: 'weather',
    description: 'River level remains fordable',
    confidence: 0.60,
    impactIfWrong: 'catastrophic',
  },
];

const DEMO_COA_3: COA = {
  id: 'coa_3',
  name: 'COA 3: Southern Hook',
  description: 'Main effort through lightly defended XS CHARLIE, bypassing enemy strength. Higher risk if ford is impassable.',
  phases: COA_3_PHASES,
  unitAssignments: COA_3_ASSIGNMENTS,
  assumptions: COA_3_ASSUMPTIONS,
  decisionPoints: [
    {
      id: 'dp1_c3',
      triggerNodeId: 'xs_south',
      triggerCondition: 'Ford impassable for armor',
      options: ['Conduct wet-gap crossing', 'Revert to COA 2', 'Wait for engineer support'],
    },
  ],
  // COA 3 focuses on OBJ TIGER via southern route
  victoryConditions: {
    requiredObjectives: ['obj_tiger'],
    conditionType: 'all',
    timeLimit: null, // No time limit - mission continues until objectives captured or force cannot continue
  },
};

// ============================================================================
// ENVIRONMENT CONFIGURATION
// ============================================================================

const DEMO_ENVIRONMENT: EnvironmentConfig = {
  weather: {
    conditions: {
      clear: 0.50,
      overcast: 0.25,
      rain: 0.15,
      fog: 0.07,
      storm: 0.03,
    },
    changeIntervalHours: 4,
  },
  assetAvailability: {
    closeAirSupport: {
      available: true,
      probability: 0.70,
      weatherRestricted: true,
    },
    artillery: {
      available: true,
      ammoConstraint: 50,
    },
    medevac: {
      available: true,
      weatherRestricted: true,
    },
    isr: {
      available: true,
      probability: 0.80,
    },
  },
  frictionEvents: {
    enabled: true,
    eventsPerHour: 0.3,
    eventWeights: {
      vehicle_breakdown: 0.30,
      navigation_error: 0.20,
      comms_failure: 0.15,
      fratricide: 0.05,
      supply_delay: 0.20,
      command_confusion: 0.10,
    },
  },
  // EW environment - contested spectrum in this scenario
  electronicWarfare: {
    level: 'contested',
    effects: {
      commsJamming: 0.15,          // 15% chance of comms failure per time step
      gpsJamming: 0.10,            // 10% chance of GPS degradation per time step
      radarDegradation: 0.25,      // 25% reduction in ISR effectiveness
      droneVulnerability: 0.30,    // 30% chance of drone loss
      fireControlDegradation: 0.20, // 20% reduction in fire support accuracy
    },
  },
  // Drone threats - moderate level for contested scenario
  droneThreats: {
    enabled: true,
    level: 'moderate',
    fpv: {
      attacksPerHour: 0.3,
      hitProbability: 0.4,
      damagePerHit: 0.08,
    },
    isr: {
      coverage: 0.4,
      detectionToFireTime: 1.0,
      artilleryDamage: 0.12,
    },
    loiteringMunitions: {
      attacksPerHour: 0.1,
      accuracy: 0.6,
      damagePerHit: 0.10,
    },
    countermeasures: {
      shoradAvailable: true,
      shoradCoverage: 0.3,
      shoradEffectiveness: 0.4,
      electronicJammers: true,
      jammerEffectiveness: 0.2,
    },
  },
};

// ============================================================================
// ENEMY SITUATION
// ============================================================================

const DEMO_ENEMY_SITUATION: EnemySituation = {
  units: DEMO_ENEMY_UNITS,
  overallPosture: 'defend',
  reinforcementConfig: {
    enabled: true,
    sourceNodeId: 'obj_lion',
    triggerCondition: 'objective_threatened',
    triggerValue: 2,
    reinforcementStrength: 'company',
  },
};

// ============================================================================
// COMPLETE SCENARIO EXPORT
// ============================================================================

export function createDemoScenario(): Scenario {
  return {
    id: uuidv4(),
    name: 'OPERATION IRON HAMMER',
    description: '2BCT attacks to seize OBJ LION and OBJ TIGER to enable Division passage of lines. (UNCLASSIFIED // FOR TRAINING USE ONLY)',
    createdAt: new Date(),
    updatedAt: new Date(),
    battlefield: {
      nodes: DEMO_NODES,
      edges: DEMO_EDGES,
      mapScale: {
        pixelsPerKm: 12,
        calibratedAt: new Date(),
      },
    },
    friendlyUnits: DEMO_FRIENDLY_UNITS,
    enemySituation: DEMO_ENEMY_SITUATION,
    coas: [DEMO_COA_1, DEMO_COA_2, DEMO_COA_3],
    environmentConfig: DEMO_ENVIRONMENT,
  };
}

// Pre-built scenario instance
export const DEMO_SCENARIO = createDemoScenario();

// Export individual components for testing
export {
  DEMO_NODES,
  DEMO_EDGES,
  DEMO_FRIENDLY_UNITS,
  DEMO_ENEMY_UNITS,
  DEMO_ENEMY_SITUATION,
  DEMO_COA_1,
  DEMO_COA_2,
  DEMO_COA_3,
  DEMO_ENVIRONMENT,
};
