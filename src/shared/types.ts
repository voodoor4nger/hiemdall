// ============================================================
// BATTLEFIELD GRAPH
// ============================================================

export interface Scenario {
  id: string;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;

  // The battlefield
  battlefield: Battlefield;

  // Friendly units available
  friendlyUnits: Unit[];

  // Enemy situation
  enemySituation: EnemySituation;

  // Friendly COAs to compare
  coas: COA[];

  // Global variables that affect simulation
  environmentConfig: EnvironmentConfig;
}

export interface Battlefield {
  // Background image (uploaded map/terrain)
  backgroundImage?: string;

  // Map scale calibration (pixels per kilometer)
  // Set via calibration tool where user draws a reference distance
  mapScale?: {
    pixelsPerKm: number;
    calibratedAt?: Date;
  };

  // Graph representation
  nodes: BattlefieldNode[];
  edges: BattlefieldEdge[];
}

export interface BattlefieldNode {
  id: string;
  type: NodeType;
  name: string; // "NAI 3001", "OBJ LION", "PL KAREN"

  // Position on canvas (for visualization)
  position: { x: number; y: number };

  // Simulation properties
  terrainType: TerrainType;
  controlledBy: 'friendly' | 'enemy' | 'neutral';

  // Optional properties based on type
  properties: NodeProperties;
}

export type NodeType =
  | 'phase_line'
  | 'objective'
  | 'nai' // Named Area of Interest
  | 'key_terrain'
  | 'crossing_site' // Bridge, ford, etc.
  | 'assembly_area'
  | 'supply_point';

export type TerrainType =
  | 'unrestricted' // Open terrain, fast movement
  | 'restricted' // Slow movement (urban, forest)
  | 'severely_restricted' // Very slow (mountains, swamp)
  | 'impassable';

export interface NodeProperties {
  // For crossing sites
  crossingType?: 'bridge' | 'ford' | 'assault_crossing';
  crossingCapacity?: number; // Units per hour
  destructible?: boolean;
  intactProbability?: number; // 0-1, used in simulation

  // For supply points
  fuelAvailable?: number; // Gallons
  ammoAvailable?: number; // Abstract units

  // For objectives
  isEndState?: boolean; // Taking this = mission success

  // Defensive value
  defensiveModifier?: number; // Multiplier for defenders (1.0 = none, 1.5 = +50%)
}

export interface BattlefieldEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;

  // Route properties
  name?: string; // "ROUTE BLUE"
  distance: number; // Kilometers
  routeType: RouteType;

  // Calculated movement times (hours) based on unit type
  movementTimeByUnitType: {
    armor: number;
    mechanized: number;
    light: number;
    wheeled: number;
  };
}

export type RouteType =
  | 'highway' // Fast, predictable
  | 'improved_road' // Good speed
  | 'unimproved_road' // Slower
  | 'trail' // Slow, limited vehicles
  | 'cross_country'; // Slowest, most flexible

// ============================================================
// UNITS
// ============================================================

export interface Unit {
  id: string;
  name: string; // "1-87 IN", "A/1-64 AR"
  templateId: string; // References UnitTemplate
  side: 'friendly' | 'enemy';

  // Current state (changes during simulation)
  currentNodeId: string;
  status: UnitStatus;

  // Resources
  fuelLevel: number; // Percentage 0-100
  ammoLevel: number; // Percentage 0-100
  strength: number; // Percentage 0-100 (personnel/vehicles)

  // Overrides from template (optional)
  combatPowerOverride?: number;
  speedOverride?: number;
}

export type UnitStatus =
  | 'ready'
  | 'moving'
  | 'engaged'
  | 'consolidating'
  | 'combat_ineffective'
  | 'destroyed';

export interface UnitTemplate {
  id: string;
  name: string; // "Armor Company (M1A2)"
  echelon: Echelon;
  type: UnitType;

  // Base combat stats
  combatPower: number; // Abstract 0-100

  // Movement
  speedRoad: number; // km/hr
  speedCrossCountry: number; // km/hr
  speedRestricted: number; // km/hr

  // Logistics
  fuelCapacityHours: number; // Hours of movement at cruise
  fuelConsumptionMoving: number; // Gallons per hour
  fuelConsumptionStationary: number;
  ammoLoadEngagements: number; // Number of fights before resupply needed

  // Effectiveness modifiers
  vsArmor: number; // Multiplier vs armor (1.0 = neutral)
  vsInfantry: number;
  vsFortified: number;

  // Resilience
  defensiveBonus: number; // When defending (1.0 = none)
}

export type Echelon =
  | 'team'
  | 'squad'
  | 'platoon'
  | 'company'
  | 'battalion'
  | 'brigade';

export type UnitType =
  | 'armor'
  | 'mechanized_infantry'
  | 'light_infantry'
  | 'cavalry'
  | 'artillery'
  | 'engineer'
  | 'aviation'
  | 'logistics';

// ============================================================
// ENEMY SITUATION (SITTEMP)
// ============================================================

export interface EnemySituation {
  units: EnemyUnit[];
  overallPosture: EnemyPosture;
  reinforcementConfig: ReinforcementConfig;
}

export interface EnemyUnit extends Unit {
  // Probability this unit is actually present (fog of war)
  presenceProbability: number; // 0-1

  // Strength estimate range
  strengthEstimate: {
    min: Echelon; // "At least a platoon"
    likely: Echelon; // "Probably a company"
    max: Echelon; // "Could be a battalion"
    confidence: number; // 0-1
  };

  // Behavior
  behavior: EnemyBehavior;
}

export type EnemyPosture = 'defend' | 'delay' | 'attack' | 'withdraw';

export type EnemyBehavior =
  | 'static' // Stays in place
  | 'defend_then_withdraw'
  | 'counterattack'
  | 'reinforce_adjacent' // Moves to support nearby units
  | 'ambush'; // Hidden until triggered

export interface ReinforcementConfig {
  enabled: boolean;
  sourceNodeId?: string;
  triggerCondition: 'time' | 'friendly_contact' | 'objective_threatened';
  triggerValue?: number; // Hours if time-based
  reinforcementStrength: Echelon;
}

// ============================================================
// COURSE OF ACTION (COA)
// ============================================================

/**
 * Victory conditions specific to a COA
 * Allows different COAs to have different success criteria
 */
export interface VictoryConditions {
  /** Node IDs that must be captured for mission success */
  requiredObjectives: string[];
  /** 'all' = must capture every objective, 'any' = capture at least one */
  conditionType: 'all' | 'any';
  /** COA-specific time limit in hours, or null for no time constraint */
  timeLimit: number | null;
  /** Additional success criteria */
  additionalConditions?: {
    /** Maximum acceptable friendly casualties (percentage) */
    maxCasualties?: number;
    /** Unit ID that must survive (e.g., CAV for recon) */
    preserveUnit?: string;
  };
}

export interface COA {
  id: string;
  name: string; // "COA 1: Northern Approach"
  description: string;

  // Phases
  phases: Phase[];

  // Unit assignments
  unitAssignments: UnitAssignment[];

  // Explicit assumptions (for tracking)
  assumptions: Assumption[];

  // Decision points
  decisionPoints: DecisionPoint[];

  // COA-specific victory conditions
  victoryConditions?: VictoryConditions;
}

export interface Phase {
  id: string;
  name: string; // "Phase 1: Movement to Contact"
  order: number;

  // Timing
  plannedStartTime: number; // Hours from H-hour
  plannedDuration: number; // Hours

  // Success criteria
  successCriteria: PhaseCriteria[];

  // What triggers next phase
  transitionTrigger: 'time' | 'criteria_met' | 'manual';
}

export interface PhaseCriteria {
  type: 'control_node' | 'destroy_enemy' | 'time_elapsed';
  targetNodeId?: string;
  targetUnitId?: string;
  targetTime?: number;
}

export interface UnitAssignment {
  unitId: string;
  role: 'main_effort' | 'supporting' | 'reserve' | 'security';

  // Route through the battlefield
  route: RouteSegment[];

  // Timing
  startTime: number; // Hours from H-hour
}

export interface RouteSegment {
  edgeId: string;
  action: 'move' | 'assault' | 'support_by_fire' | 'occupy' | 'bypass';

  // Optional: pause at destination
  holdTime?: number; // Hours
}

export interface Assumption {
  id: string;
  category: AssumptionCategory;
  description: string; // "Bridge at NAI 3002 is intact"
  confidence: number; // 0-1

  // What happens if wrong (for analysis)
  impactIfWrong: 'low' | 'medium' | 'high' | 'catastrophic';

  // Link to simulation variable
  linkedVariable?: string;
}

export type AssumptionCategory =
  | 'terrain'
  | 'weather'
  | 'enemy'
  | 'friendly_capability'
  | 'logistics'
  | 'timing'
  | 'external_support';

export interface DecisionPoint {
  id: string;
  triggerNodeId: string;
  triggerCondition: string; // Human readable
  options: string[]; // What commander decides between
}

// ============================================================
// ENVIRONMENT / GLOBAL VARIABLES
// ============================================================

export interface EnvironmentConfig {
  weather: WeatherConfig;
  assetAvailability: AssetAvailability;
  frictionEvents: FrictionEventConfig;
  electronicWarfare: EWConfig;
  droneThreats: DroneThreatConfig;
}

// ============================================================
// ELECTRONIC WARFARE
// ============================================================

export type EWEnvironment = 'permissive' | 'contested' | 'denied';

export interface EWConfig {
  level: EWEnvironment;

  // Specific effects (probability of degradation per time step)
  effects: EWEffects;
}

export interface EWEffects {
  commsJamming: number;          // 0-1, chance comms fail per time step
  gpsJamming: number;            // 0-1, chance of nav error per time step
  radarDegradation: number;      // 0-1, reduction in ISR effectiveness
  droneVulnerability: number;    // 0-1, chance friendly drone lost
  fireControlDegradation: number; // 0-1, reduction in fire support accuracy
}

// EW Presets for each environment level
export const EW_PRESETS: Record<EWEnvironment, EWEffects> = {
  permissive: {
    commsJamming: 0.02,
    gpsJamming: 0.01,
    radarDegradation: 0.05,
    droneVulnerability: 0.05,
    fireControlDegradation: 0.05,
  },
  contested: {
    commsJamming: 0.15,
    gpsJamming: 0.10,
    radarDegradation: 0.25,
    droneVulnerability: 0.30,
    fireControlDegradation: 0.20,
  },
  denied: {
    commsJamming: 0.40,
    gpsJamming: 0.35,
    radarDegradation: 0.60,
    droneVulnerability: 0.70,
    fireControlDegradation: 0.50,
  },
};

// Default EW config (permissive environment)
export const DEFAULT_EW_CONFIG: EWConfig = {
  level: 'permissive',
  effects: EW_PRESETS.permissive,
};

// ============================================================
// DRONE THREATS (FPV, ISR, Loitering Munitions)
// ============================================================

export type DroneThreatLevel = 'none' | 'low' | 'moderate' | 'high' | 'extreme';

export interface DroneThreatConfig {
  enabled: boolean;
  level: DroneThreatLevel;

  // FPV Kamikaze Drones
  fpv: FPVDroneConfig;

  // ISR Drones (enemy surveillance)
  isr: ISRDroneConfig;

  // Loitering Munitions (Lancet, Switchblade-type)
  loiteringMunitions: LoiteringMunitionConfig;

  // Countermeasures
  countermeasures: CountermeasuresConfig;
}

export interface FPVDroneConfig {
  attacksPerHour: number;        // Average attacks per hour of movement
  hitProbability: number;        // 0-1, chance attack succeeds
  damagePerHit: number;          // 0-1, strength loss per successful attack
}

export interface ISRDroneConfig {
  coverage: number;              // 0-1, how much of AO is under surveillance
  detectionToFireTime: number;   // Hours from detection to artillery strike
  artilleryDamage: number;       // 0-1, damage from ISR-directed artillery
}

export interface LoiteringMunitionConfig {
  attacksPerHour: number;        // Average attacks per hour
  accuracy: number;              // 0-1, hit probability
  damagePerHit: number;          // 0-1, strength loss per hit
}

export interface CountermeasuresConfig {
  // Mobile Short-Range Air Defense
  shoradAvailable: boolean;
  shoradCoverage: number;        // 0-1, what % of force is protected
  shoradEffectiveness: number;   // 0-1, chance to defeat incoming drone

  // Electronic countermeasures (jammer effectiveness against drones)
  electronicJammers: boolean;
  jammerEffectiveness: number;   // 0-1, reduces drone accuracy
}

// Drone threat presets based on threat level
export const DRONE_THREAT_PRESETS: Record<DroneThreatLevel, {
  fpv: Omit<FPVDroneConfig, 'targetPriority'>;
  isr: Omit<ISRDroneConfig, 'enabled'>;
  loiteringMunitions: Omit<LoiteringMunitionConfig, 'targetPriority'>;
}> = {
  none: {
    fpv: { attacksPerHour: 0, hitProbability: 0, damagePerHit: 0 },
    isr: { coverage: 0, detectionToFireTime: 2, artilleryDamage: 0 },
    loiteringMunitions: { attacksPerHour: 0, accuracy: 0, damagePerHit: 0 },
  },
  low: {
    fpv: { attacksPerHour: 0.1, hitProbability: 0.3, damagePerHit: 0.05 },
    isr: { coverage: 0.2, detectionToFireTime: 1.5, artilleryDamage: 0.08 },
    loiteringMunitions: { attacksPerHour: 0.05, accuracy: 0.5, damagePerHit: 0.08 },
  },
  moderate: {
    fpv: { attacksPerHour: 0.3, hitProbability: 0.4, damagePerHit: 0.08 },
    isr: { coverage: 0.4, detectionToFireTime: 1.0, artilleryDamage: 0.12 },
    loiteringMunitions: { attacksPerHour: 0.1, accuracy: 0.6, damagePerHit: 0.10 },
  },
  high: {
    fpv: { attacksPerHour: 0.6, hitProbability: 0.5, damagePerHit: 0.10 },
    isr: { coverage: 0.6, detectionToFireTime: 0.5, artilleryDamage: 0.15 },
    loiteringMunitions: { attacksPerHour: 0.2, accuracy: 0.7, damagePerHit: 0.12 },
  },
  extreme: {  // Ukraine 2024 levels
    fpv: { attacksPerHour: 1.0, hitProbability: 0.6, damagePerHit: 0.12 },
    isr: { coverage: 0.8, detectionToFireTime: 0.25, artilleryDamage: 0.18 },
    loiteringMunitions: { attacksPerHour: 0.4, accuracy: 0.8, damagePerHit: 0.15 },
  },
};

// Default drone threat config (none - no drone threats)
export const DEFAULT_DRONE_THREAT_CONFIG: DroneThreatConfig = {
  enabled: false,
  level: 'none',
  fpv: DRONE_THREAT_PRESETS.none.fpv,
  isr: DRONE_THREAT_PRESETS.none.isr,
  loiteringMunitions: DRONE_THREAT_PRESETS.none.loiteringMunitions,
  countermeasures: {
    shoradAvailable: false,
    shoradCoverage: 0,
    shoradEffectiveness: 0,
    electronicJammers: false,
    jammerEffectiveness: 0,
  },
};

export interface WeatherConfig {
  // Each has probability per time period
  conditions: {
    clear: number;
    overcast: number;
    rain: number;
    fog: number;
    storm: number;
  };

  // How often weather can change
  changeIntervalHours: number;
}

export interface AssetAvailability {
  closeAirSupport: {
    available: boolean;
    probability: number; // If available, chance of getting it when requested
    weatherRestricted: boolean; // Grounded in bad weather?
  };
  artillery: {
    available: boolean;
    ammoConstraint: number; // Missions available
  };
  medevac: {
    available: boolean;
    weatherRestricted: boolean;
  };
  isr: {
    available: boolean;
    probability: number;
  };
}

export interface FrictionEventConfig {
  enabled: boolean;
  eventsPerHour: number; // Average random events per hour

  // Event types and their weights
  eventWeights: {
    vehicle_breakdown: number;
    navigation_error: number;
    comms_failure: number;
    fratricide: number;
    supply_delay: number;
    command_confusion: number;
  };
}

// ============================================================
// SIMULATION RESULTS
// ============================================================

export interface SimulationConfig {
  iterations: number; // Default 1000
  randomSeed?: number; // For reproducibility
  timeStepHours: number; // Simulation granularity (0.5 = 30 min)
  // Note: Time limits are now COA-specific via victoryConditions.timeLimit
  // Safety valve (500 hours max) is hardcoded in SimulationEngine
}

export interface SimulationRun {
  runNumber: number;
  randomSeed: number;

  // Initial conditions (rolled at start)
  initialConditions: {
    weather: string;
    bridgeIntact: { [nodeId: string]: boolean };
    enemyStrengths: { [unitId: string]: Echelon };
    assetAvailability: { [asset: string]: boolean };
  };

  // Timeline of events
  eventLog: SimulationEvent[];

  // Final outcome
  outcome: SimulationOutcome;

  // Failure location data (when mission fails)
  failureLocation?: {
    nodeId: string;
    nodeName: string;
    cause: FailureCauseType;
    unitId: string;
    unitName: string;
    timeOfFailure: number;
  };

  // Unit path history for analysis
  unitPaths: Record<string, string[]>; // unitId -> [nodeId, nodeId, ...]

  // Unit time tracking for detailed analysis
  unitTimeTracking?: Record<string, {
    totalCombatTime: number;
    totalResupplyWaitTime: number;
    totalConsolidationTime: number;
    engagementCount: number;
    resupplyRequestCount: number;
  }>;

  // Success analysis (captured when mission succeeds)
  successAnalysis?: SuccessAnalysis;

  // EW effects tracking
  ewTracking?: EWTrackingData;

  // Drone threat tracking
  droneTracking?: DroneTrackingData;
}

// EW effects tracking for analysis
export interface EWTrackingData {
  commsJammingEvents: number;      // Number of times comms were jammed
  gpsJammingEvents: number;        // Number of GPS jamming incidents
  dronesLost: number;              // Drones lost to EW
  fireControlDegradations: number; // Times fire control was degraded
  totalMovementDelay: number;      // Hours lost to GPS jamming navigation errors
  coordinationPenalties: number;   // Times coordination was penalized in combat
}

// Drone threat tracking for analysis
export interface DroneTrackingData {
  // FPV drone statistics
  fpvAttacks: number;              // Total FPV drone attacks
  fpvHits: number;                 // Successful FPV hits
  fpvDefeated: number;             // FPV attacks defeated by countermeasures
  fpvDamage: number;               // Total strength lost to FPV

  // Loitering munition statistics
  loiteringAttacks: number;        // Total loitering munition attacks
  loiteringHits: number;           // Successful loitering munition hits
  loiteringDefeated: number;       // Attacks defeated by countermeasures
  loiteringDamage: number;         // Total strength lost to loitering munitions

  // ISR drone effects
  isrDetections: number;           // Times units were detected by ISR
  artilleryStrikes: number;        // ISR-directed artillery strikes
  artilleryDamage: number;         // Total damage from ISR-directed fire

  // Summary
  totalDroneAttrition: number;     // Total strength lost to all drone attacks
  unitsLostToDrones: number;       // Units rendered combat ineffective by drones
}

export type FailureCauseType =
  | 'excessive_casualties'
  | 'fuel_exhaustion'
  | 'ammo_exhaustion'
  | 'time_exceeded'
  | 'unit_destroyed'
  | 'route_blocked'
  | 'force_destroyed'
  | 'culmination'
  | 'coordination_failure'  // Units couldn't coordinate due to EW jamming
  | 'navigation_failure'    // Unit lost/delayed due to GPS denial
  | 'drone_attrition';      // Unit rendered ineffective by drone attacks

export interface SimulationEvent {
  time: number; // Hours from H-hour
  type: SimulationEventType;
  description: string;
  involvedUnits?: string[];
  nodeId?: string;
  impact: string;
}

export type SimulationEventType =
  | 'movement_start'
  | 'movement_complete'
  | 'engagement_start'
  | 'engagement_resolved'
  | 'objective_captured'
  | 'unit_destroyed'
  | 'fuel_critical'
  | 'ammo_critical'
  | 'weather_change'
  | 'reinforcement_arrived'
  | 'friction_event'
  | 'phase_transition'
  | 'mission_success'
  | 'mission_failure'
  | 'resupply'
  | 'emergency_resupply'
  | 'awaiting_resupply'
  // EW events
  | 'ew_comms_jamming'    // Communications disrupted
  | 'ew_gps_jamming'      // Navigation degraded
  | 'ew_drone_lost'       // ISR drone lost to EW
  | 'ew_fire_control_degraded' // Fire support accuracy reduced
  // Drone threat events
  | 'drone_attack_fpv'          // FPV kamikaze drone attack
  | 'drone_attack_loitering'    // Loitering munition attack
  | 'drone_detection_isr'       // Unit detected by enemy ISR drone
  | 'drone_artillery_strike'    // ISR-directed artillery strike
  | 'drone_attack_defeated';    // Attack defeated by countermeasures

export interface SimulationOutcome {
  success: boolean;
  endTime: number;

  // Why it ended
  endCondition:
    | 'objective_taken'
    | 'time_limit'           // Explicit COA time limit exceeded
    | 'force_destroyed'
    | 'culmination'
    | 'prolonged_engagement' // Stuck in combat too long (no explicit time limit)
    | 'stalled'              // Mission stalled - couldn't progress (no explicit time limit)
    | 'logistics_failure';   // Ran out of supplies waiting for resupply

  // If failed, what caused it
  failureCause?: FailureCause;

  // Final state
  finalState: {
    friendlyLosses: number; // Percentage
    enemyLosses: number;
    nodesControlled: string[];
    objectiveTaken: boolean;
  };
}

export interface FailureCause {
  primary: string; // Main reason
  contributingFactors: string[]; // Other factors
  criticalEvent?: SimulationEvent; // The event that sealed failure
}

// ============================================================
// ANALYSIS RESULTS
// ============================================================

export interface AnalysisResults {
  coaId: string;
  iterations: number;

  // Overall metrics
  successRate: number; // 0-1
  avgCompletionTime: number; // Hours (when successful)
  avgFriendlyLosses: number; // Percentage

  // Failure analysis
  failureModes: FailureMode[];

  // Sensitivity analysis
  sensitivities: SensitivityResult[];

  // Key insights (auto-generated)
  insights: string[];

  // For comparison
  comparisonMetrics: {
    robustness: number; // How often it succeeds under stress
    ceiling: number; // Best-case performance
    floor: number; // Worst-case performance
    variance: number; // How consistent
  };

  // Location-based failure analysis
  nodeFailures: NodeFailureData[];
  edgeFailures: EdgeFailureData[];
  failureHeatmap: Record<string, number>; // nodeId -> failure rate (0-1)

  // Success analysis (what made successful runs succeed)
  successAggregation?: SuccessAggregation;
}

export interface NodeFailureData {
  nodeId: string;
  nodeName: string;
  nodeType: string;
  totalFailures: number;
  failureRate: number; // failures / total runs
  byType: {
    casualties: number;
    fuel: number;
    ammo: number;
    time: number;
    destroyed: number;
    blocked: number;
  };
}

export interface EdgeFailureData {
  edgeId: string;
  fromNode: string;
  toNode: string;
  fromNodeName: string;
  toNodeName: string;
  totalFailures: number;
  failureRate: number;
  avgTimeToFailure: number;
}

export interface FailureMode {
  description: string; // "Bridge destroyed at NAI 3002"
  frequency: number; // 0-1, how often this caused failure
  avgTimeToFailure: number; // When in timeline this typically happens
  associatedVariables: string[]; // What correlates with this failure
}

export interface SensitivityResult {
  variable: string; // "bridge_intact_NAI3002"
  successRateWhenTrue: number;
  successRateWhenFalse: number;
  impact: number; // Difference
  criticality: 'low' | 'medium' | 'high' | 'critical';
}

// ============================================================
// SUCCESS ANALYSIS
// ============================================================

/**
 * Detailed analysis of what conditions lead to mission success
 * Captured for each successful simulation run
 */
export interface SuccessAnalysis {
  // Route performance for this successful run
  routesTaken: Array<{
    unitId: string;
    unitName: string;
    route: string[];          // Actual path taken (node IDs)
    routeDescription: string; // Human readable: "AA NORTH → HILL 220 → OBJ LION"
    totalTime: number;
    contactsAvoided: number;  // Enemies not present due to probability
    contactsEngaged: number;
  }>;

  // Combat engagements during this run
  combatEngagements: Array<{
    nodeId: string;
    nodeName: string;
    enemyStrength: number;
    friendlyLosses: number;   // Percentage lost in this engagement
    enemyDestroyed: boolean;
    duration: number;         // Hours
    outcome: 'victory' | 'enemy_withdrew' | 'enemy_destroyed';
  }>;

  // Timing breakdown
  timing: {
    totalTime: number;
    movementTime: number;
    combatTime: number;
    consolidationTime: number;
    waitTime: number;         // Waiting for resupply, consolidation, etc.
  };

  // Resource usage at end of mission
  resources: {
    finalFuelLevel: number;   // Percentage remaining
    finalAmmoLevel: number;   // Percentage remaining
    resupplyEvents: number;
  };

  // Favorable conditions that occurred (things that went our way)
  favorableConditions: Array<{
    type: 'enemy_absent' | 'bridge_intact' | 'weather_clear' | 'asset_available' | 'low_friction';
    description: string;
    probability: number;      // Base probability of this happening
  }>;
}

/**
 * Aggregated success metrics across all successful runs
 */
export interface SuccessAggregation {
  totalSuccesses: number;
  successRate: number;

  // Time distribution for successful runs
  avgCompletionTime: number;
  minCompletionTime: number;
  maxCompletionTime: number;
  completionTimeStdDev: number;

  // Casualty distribution for successes only
  avgLossesOnSuccess: number;
  minLossesOnSuccess: number;
  maxLossesOnSuccess: number;

  // What conditions correlated with success?
  successCorrelations: SuccessCorrelation[];

  // Route performance across all runs
  routeSuccessRates: Array<{
    routeDescription: string;       // e.g., "AA NORTH → HILL 220 → OBJ LION"
    routeKey: string;               // Simplified key for deduplication
    timesUsed: number;
    successesViaRoute: number;
    failuresViaRoute: number;
    successRate: number;
    avgTimeWhenSuccessful: number;
    avgLossesWhenSuccessful: number;
  }>;

  // Node performance (where things went well)
  nodePerformance: Array<{
    nodeId: string;
    nodeName: string;
    timesReached: number;
    avgTimeToReach: number;
    avgLossesAtNode: number;
    enemyPresentRate: number;       // % of time enemy was actually there
    successRateAfterReaching: number; // % of runs that succeeded after reaching this node
  }>;

  // Key success insights (auto-generated)
  successInsights: string[];

  // Luck factors - low probability events that appeared in successes
  luckFactors: Array<{
    factor: string;
    description: string;
    baseProbability: number;        // How likely was this to happen
    occurrenceRateInSuccesses: number; // How often it occurred in successful runs
    occurrenceRateInFailures: number;  // How often it occurred in failed runs
    luckContribution: number;       // Difference (higher = more luck dependent)
  }>;
}

/**
 * Correlation between a factor and mission success
 */
export interface SuccessCorrelation {
  factor: string;                   // e.g., "weather_clear", "bridge_xs_north_intact"
  factorDisplayName: string;        // Human readable name
  presenceInSuccesses: number;      // % of successes where this was true (0-100)
  presenceInFailures: number;       // % of failures where this was true (0-100)
  correlationStrength: number;      // Difference (positive = favors success)
  interpretation: 'STRONGLY_FAVORS_SUCCESS' | 'favors_success' | 'neutral' | 'favors_failure' | 'STRONGLY_FAVORS_FAILURE';
}
