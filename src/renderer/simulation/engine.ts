import {
  Scenario,
  COA,
  SimulationConfig,
  SimulationRun,
  SimulationEvent,
  SimulationOutcome,
  SimulationEventType,
  AnalysisResults,
  FailureMode,
  SensitivityResult,
  BattlefieldNode,
  BattlefieldEdge,
  Phase,
  UnitAssignment,
  Echelon,
  EnemyBehavior,
  FailureCauseType,
  NodeFailureData,
  EdgeFailureData,
  SuccessAnalysis,
  SuccessAggregation,
  SuccessCorrelation,
  EWConfig,
  EWTrackingData,
  DEFAULT_EW_CONFIG,
  DroneThreatConfig,
  DroneTrackingData,
  DEFAULT_DRONE_THREAT_CONFIG,
} from '../../shared/types';
import { getUnitTemplate } from '../../data/unitTemplates';
import { getOPFORTemplate, calculateOPFORCombatPower } from '../../data/opforTemplates';
import { OPFOR_BEHAVIORS, shouldCounterattack, getDoctrineWithdrawThreshold } from '../../data/opforDoctrine';
import {
  getFuelConsumptionPerKm,
  getCombatFuelConsumption,
  getEngagementIntensity,
  AMMO_CONSUMPTION_PER_ENGAGEMENT,
  CRITICAL_FUEL_THRESHOLD,
  CRITICAL_AMMO_THRESHOLD,
  EMERGENCY_RESUPPLY_DELAY_HOURS,
  EMERGENCY_FUEL_RESUPPLY_AMOUNT,
  EMERGENCY_AMMO_RESUPPLY_AMOUNT,
} from '../../data/logisticsConstants';

// ============================================================
// RANDOM NUMBER GENERATOR (Seeded for reproducibility)
// ============================================================

class SeededRandom {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  // Linear congruential generator
  next(): number {
    this.seed = (this.seed * 1664525 + 1013904223) % 4294967296;
    return this.seed / 4294967296;
  }

  // Random integer in range [min, max]
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  // Random boolean with probability
  nextBool(probability: number): boolean {
    return this.next() < probability;
  }

  // Pick from weighted options
  pickWeighted<T>(options: { value: T; weight: number }[]): T {
    const totalWeight = options.reduce((sum, opt) => sum + opt.weight, 0);
    let roll = this.next() * totalWeight;
    for (const opt of options) {
      roll -= opt.weight;
      if (roll <= 0) return opt.value;
    }
    return options[options.length - 1].value;
  }
}

// ============================================================
// SIMULATION STATE
// ============================================================

interface SimulationState {
  currentTime: number;
  weather: string;

  // Unit states
  friendlyUnits: Map<string, UnitState>;
  enemyUnits: Map<string, UnitState>;

  // Node control
  nodeControl: Map<string, 'friendly' | 'enemy' | 'neutral'>;

  // Bridge/crossing states
  bridgeIntact: Map<string, boolean>;

  // Phase tracking
  currentPhaseIndex: number;

  // Events log
  events: SimulationEvent[];

  // Outcome tracking
  missionSuccess: boolean | null;
  endCondition: SimulationOutcome['endCondition'] | null;

  // Failure location tracking
  failureLocation?: {
    nodeId: string;
    nodeName: string;
    cause: FailureCauseType;
    unitId: string;
    unitName: string;
    timeOfFailure: number;
  };

  // Unit path history (for replay/analysis)
  unitPaths: Record<string, string[]>;

  // Success analysis tracking
  combatEngagements: Array<{
    nodeId: string;
    nodeName: string;
    enemyStrength: number;
    friendlyLossesInEngagement: number;
    enemyDestroyed: boolean;
    duration: number;
    startTime: number;
  }>;
  enemiesAvoided: number;  // Enemies that weren't present due to probability
  enemiesEngaged: number;  // Enemies that were present and engaged

  // EW effects tracking
  ewTracking: EWTrackingData;

  // Units affected by EW this time step (to prevent double-processing)
  unitsAffectedByCommsJamming: Set<string>;
  unitsAffectedByGpsJamming: Set<string>;

  // Drone threat tracking
  droneTracking: DroneTrackingData;

  // Per-unit drone attrition tracking
  unitDroneAttrition: Map<string, number>;
}

interface UnitState {
  id: string;
  name: string;
  currentNodeId: string;
  targetNodeId: string | null;
  currentEdgeId: string | null;
  movementProgress: number; // 0-1 along current edge

  strength: number; // 0-100
  initialStrength: number; // Track initial for withdrawal calculations
  fuelLevel: number; // 0-100
  ammoLevel: number; // 0-100

  status: 'ready' | 'moving' | 'engaged' | 'consolidating' | 'combat_ineffective' | 'destroyed' | 'awaiting_resupply';

  // Engagement tracking (for TC 7-100.2 doctrine)
  engagementStartTime?: number; // When unit started current engagement
  consolidationStartTime?: number; // When unit started consolidating after combat
  hasCounterattacked?: boolean; // Track if unit has already counterattacked

  // Assignment info (friendly only)
  role?: 'main_effort' | 'supporting' | 'reserve' | 'security';
  routeSegmentIndex?: number;
  startTime?: number;

  // Logistics tracking
  emergencyResupplyTime?: number; // When emergency resupply will arrive
  isIsolated?: boolean; // Cut off from supply lines

  // Time tracking for analysis
  timeTracking: {
    totalCombatTime: number;      // Hours spent in 'engaged' status
    totalResupplyWaitTime: number; // Hours spent in 'awaiting_resupply' status
    totalConsolidationTime: number; // Hours spent consolidating after combat
    engagementCount: number;       // Number of engagements
    resupplyRequestCount: number;  // Number of times resupply was requested
  };
}

// ============================================================
// SIMULATION ENGINE
// ============================================================

export class SimulationEngine {
  private scenario: Scenario;
  private coa: COA;
  private config: SimulationConfig;
  private rng: SeededRandom;

  private state!: SimulationState;
  private nodes: Map<string, BattlefieldNode>;
  private edges: Map<string, BattlefieldEdge>;

  constructor(scenario: Scenario, coa: COA, config: SimulationConfig, seed: number) {
    this.scenario = scenario;
    this.coa = coa;
    this.config = config;
    this.rng = new SeededRandom(seed);

    // Index nodes and edges for quick lookup
    this.nodes = new Map(scenario.battlefield.nodes.map(n => [n.id, n]));
    this.edges = new Map(scenario.battlefield.edges.map(e => [e.id, e]));
  }

  // ============================================================
  // MAIN SIMULATION LOOP
  // ============================================================

  run(): SimulationRun {
    // Initialize state
    this.initializeState();

    const initialConditions = this.captureInitialConditions();

    // Main simulation loop - runs until mission ends or safety valve reached
    // COA-specific time limits are checked in checkMissionEnd()
    while (this.state.currentTime < SimulationEngine.MAX_SIMULATION_TIME) {
      // Check for mission end conditions (including COA time limit)
      if (this.checkMissionEnd()) {
        break;
      }

      // Process time step
      this.processTimeStep();

      // Advance time
      this.state.currentTime += this.config.timeStepHours;
    }

    // If we hit safety valve without resolution (should be rare)
    if (this.state.missionSuccess === null) {
      this.state.missionSuccess = false;
      // Use determineStallReason to get specific failure type instead of generic 'time_limit'
      this.state.endCondition = this.determineStallReason();

      // Find the furthest forward unit for failure location
      const friendlyUnits = Array.from(this.state.friendlyUnits.values()).filter(
        u => u.status !== 'destroyed'
      );
      if (friendlyUnits.length > 0) {
        // Pick the unit that's furthest along their route
        const furthestUnit = friendlyUnits.reduce((furthest, unit) => {
          const unitPathLength = this.state.unitPaths[unit.id]?.length || 0;
          const furthestPathLength = this.state.unitPaths[furthest.id]?.length || 0;
          return unitPathLength > furthestPathLength ? unit : furthest;
        });
        // Use appropriate failure cause based on end condition
        const cause: FailureCauseType = this.state.endCondition === 'prolonged_engagement'
          ? 'excessive_casualties'
          : this.state.endCondition === 'logistics_failure'
            ? 'fuel_exhaustion'
            : 'time_exceeded';
        this.recordFailureLocation(furthestUnit, cause);
      }

      // Log specific failure message based on end condition
      const failureMsg = this.state.endCondition === 'prolonged_engagement'
        ? 'Mission stalled: Prolonged combat engagements'
        : this.state.endCondition === 'logistics_failure'
          ? 'Mission failed: Logistics failure - units stranded'
          : 'Mission stalled: Unable to reach objectives';
      this.logEvent('mission_failure', failureMsg);
    }

    // Extract time tracking data from all friendly units
    const unitTimeTracking: Record<string, {
      totalCombatTime: number;
      totalResupplyWaitTime: number;
      totalConsolidationTime: number;
      engagementCount: number;
      resupplyRequestCount: number;
    }> = {};

    for (const [unitId, unit] of this.state.friendlyUnits) {
      unitTimeTracking[unitId] = { ...unit.timeTracking };
    }

    // Build success analysis if mission succeeded
    const successAnalysis = this.buildSuccessAnalysis();

    return {
      runNumber: 0, // Set by caller
      randomSeed: this.rng['seed'],
      initialConditions,
      eventLog: this.state.events,
      outcome: this.buildOutcome(),
      failureLocation: this.state.failureLocation,
      unitPaths: this.state.unitPaths,
      unitTimeTracking,
      successAnalysis,
      ewTracking: this.state.ewTracking,
      droneTracking: this.state.droneTracking,
    };
  }

  // ============================================================
  // INITIALIZATION
  // ============================================================

  private initializeState(): void {
    this.state = {
      currentTime: 0,
      weather: this.rollInitialWeather(),
      friendlyUnits: new Map(),
      enemyUnits: new Map(),
      nodeControl: new Map(),
      bridgeIntact: new Map(),
      currentPhaseIndex: 0,
      events: [],
      missionSuccess: null,
      endCondition: null,
      unitPaths: {},
      combatEngagements: [],
      enemiesAvoided: 0,
      enemiesEngaged: 0,
      // EW tracking
      ewTracking: {
        commsJammingEvents: 0,
        gpsJammingEvents: 0,
        dronesLost: 0,
        fireControlDegradations: 0,
        totalMovementDelay: 0,
        coordinationPenalties: 0,
      },
      unitsAffectedByCommsJamming: new Set(),
      unitsAffectedByGpsJamming: new Set(),
      // Drone tracking
      droneTracking: {
        fpvAttacks: 0,
        fpvHits: 0,
        fpvDefeated: 0,
        fpvDamage: 0,
        loiteringAttacks: 0,
        loiteringHits: 0,
        loiteringDefeated: 0,
        loiteringDamage: 0,
        isrDetections: 0,
        artilleryStrikes: 0,
        artilleryDamage: 0,
        totalDroneAttrition: 0,
        unitsLostToDrones: 0,
      },
      unitDroneAttrition: new Map(),
    };

    // Initialize node control
    for (const node of this.scenario.battlefield.nodes) {
      this.state.nodeControl.set(node.id, node.controlledBy);
    }

    // Roll bridge states
    for (const node of this.scenario.battlefield.nodes) {
      if (node.type === 'crossing_site' && node.properties.destructible) {
        const intact = this.rng.nextBool(node.properties.intactProbability ?? 0.8);
        this.state.bridgeIntact.set(node.id, intact);
        if (!intact) {
          this.logEvent('friction_event', `Bridge at ${node.name} is destroyed`, undefined, node.id);
        }
      } else {
        this.state.bridgeIntact.set(node.id, true);
      }
    }

    // Initialize friendly units from COA assignments
    for (const assignment of this.coa.unitAssignments) {
      const unit = (this.scenario.friendlyUnits || []).find(u => u.id === assignment.unitId);
      if (!unit) continue;

      const startNodeId = unit.currentNodeId || this.scenario.battlefield.nodes[0]?.id || '';

      this.state.friendlyUnits.set(unit.id, {
        id: unit.id,
        name: unit.name,
        currentNodeId: startNodeId,
        targetNodeId: null,
        currentEdgeId: null,
        movementProgress: 0,
        strength: unit.strength,
        initialStrength: unit.strength,
        fuelLevel: unit.fuelLevel,
        ammoLevel: unit.ammoLevel,
        status: 'ready',
        role: assignment.role,
        routeSegmentIndex: 0,
        startTime: assignment.startTime,
        timeTracking: {
          totalCombatTime: 0,
          totalResupplyWaitTime: 0,
          totalConsolidationTime: 0,
          engagementCount: 0,
          resupplyRequestCount: 0,
        },
      });

      // Initialize unit path with starting node
      this.state.unitPaths[unit.id] = [startNodeId];
    }

    // Initialize enemy units
    for (const enemy of this.scenario.enemySituation.units) {
      // Roll if enemy is present
      if (!this.rng.nextBool(enemy.presenceProbability)) {
        // Track avoided enemies for success analysis
        this.state.enemiesAvoided++;
        continue; // Enemy not present in this iteration
      }

      // Roll actual strength
      const strengthRoll = this.rng.next();
      let actualEchelon = enemy.strengthEstimate.likely;
      if (strengthRoll < 0.2) actualEchelon = enemy.strengthEstimate.min;
      else if (strengthRoll > 0.8) actualEchelon = enemy.strengthEstimate.max;

      const initialStrength = this.echelonToStrength(actualEchelon);
      this.state.enemyUnits.set(enemy.id, {
        id: enemy.id,
        name: enemy.name,
        currentNodeId: enemy.currentNodeId,
        targetNodeId: null,
        currentEdgeId: null,
        movementProgress: 0,
        strength: initialStrength,
        initialStrength: initialStrength,
        fuelLevel: 100,
        ammoLevel: 100,
        status: 'ready',
        hasCounterattacked: false,
        timeTracking: {
          totalCombatTime: 0,
          totalResupplyWaitTime: 0,
          totalConsolidationTime: 0,
          engagementCount: 0,
          resupplyRequestCount: 0,
        },
      });
    }
  }

  private rollInitialWeather(): string {
    const conditions = this.scenario.environmentConfig.weather.conditions;
    const options = Object.entries(conditions).map(([value, weight]) => ({ value, weight }));
    return this.rng.pickWeighted(options);
  }

  private captureInitialConditions(): SimulationRun['initialConditions'] {
    const bridgeIntact: { [nodeId: string]: boolean } = {};
    for (const [nodeId, intact] of this.state.bridgeIntact) {
      bridgeIntact[nodeId] = intact;
    }

    const enemyStrengths: { [unitId: string]: Echelon } = {};
    for (const [unitId, unit] of this.state.enemyUnits) {
      enemyStrengths[unitId] = this.strengthToEchelon(unit.strength);
    }

    return {
      weather: this.state.weather,
      bridgeIntact,
      enemyStrengths,
      assetAvailability: {
        closeAirSupport: this.rng.nextBool(this.scenario.environmentConfig.assetAvailability.closeAirSupport.probability),
        artillery: this.scenario.environmentConfig.assetAvailability.artillery.available,
        medevac: this.scenario.environmentConfig.assetAvailability.medevac.available,
        isr: this.rng.nextBool(this.scenario.environmentConfig.assetAvailability.isr.probability),
      },
    };
  }

  // ============================================================
  // TIME STEP PROCESSING
  // ============================================================

  private processTimeStep(): void {
    // Track time spent in various states for each friendly unit
    this.trackUnitTimeSpent();

    // Weather changes
    this.processWeatherChange();

    // Friction events
    this.processFrictionEvents();

    // Electronic Warfare effects
    this.processEWEffects();

    // Drone threat effects (FPV, ISR, loitering munitions)
    this.processDroneThreats();

    // Process emergency resupply arrivals
    this.processEmergencyResupply();

    // Process consolidation (units reorganizing after combat)
    this.processConsolidation();

    // Process friendly unit movements and actions
    this.processFriendlyUnits();

    // Process enemy reactions
    this.processEnemyUnits();

    // Resolve engagements (EW effects applied via getEWConfig())
    this.resolveEngagements();

    // Check phase transitions (EW can delay transitions)
    this.checkPhaseTransition();
  }

  /**
   * Track time spent in various states for analysis
   */
  private trackUnitTimeSpent(): void {
    const timeStep = this.config.timeStepHours;

    for (const [_, unit] of this.state.friendlyUnits) {
      if (unit.status === 'destroyed' || unit.status === 'combat_ineffective') continue;

      switch (unit.status) {
        case 'engaged':
          unit.timeTracking.totalCombatTime += timeStep;
          break;
        case 'awaiting_resupply':
          unit.timeTracking.totalResupplyWaitTime += timeStep;
          break;
        case 'consolidating':
          unit.timeTracking.totalConsolidationTime += timeStep;
          break;
      }
    }
  }

  // ============================================================
  // LOGISTICS AND RESUPPLY
  // ============================================================

  private requestEmergencyResupply(unit: UnitState): void {
    // Schedule emergency LOGPAC
    unit.emergencyResupplyTime = this.state.currentTime + EMERGENCY_RESUPPLY_DELAY_HOURS;
    unit.timeTracking.resupplyRequestCount++; // Track resupply requests for analysis

    this.logEvent(
      'awaiting_resupply',
      `${unit.name} requested emergency resupply (fuel: ${unit.fuelLevel.toFixed(0)}%, ammo: ${unit.ammoLevel.toFixed(0)}%) - ETA ${EMERGENCY_RESUPPLY_DELAY_HOURS}hrs`,
      [unit.id]
    );
  }

  private processEmergencyResupply(): void {
    for (const [_, unit] of this.state.friendlyUnits) {
      // Check if emergency resupply has arrived
      if (unit.emergencyResupplyTime && this.state.currentTime >= unit.emergencyResupplyTime) {
        // Deliver emergency resupply
        const previousFuel = unit.fuelLevel;
        const previousAmmo = unit.ammoLevel;

        unit.fuelLevel = Math.min(100, unit.fuelLevel + EMERGENCY_FUEL_RESUPPLY_AMOUNT);
        unit.ammoLevel = Math.min(100, unit.ammoLevel + EMERGENCY_AMMO_RESUPPLY_AMOUNT);

        // Clear the resupply timer
        unit.emergencyResupplyTime = undefined;

        // Resume movement if was awaiting resupply
        if (unit.status === 'awaiting_resupply') {
          unit.status = 'ready';
        }

        this.logEvent(
          'emergency_resupply',
          `${unit.name} received emergency LOGPAC (fuel: ${previousFuel.toFixed(0)}% → ${unit.fuelLevel.toFixed(0)}%, ammo: ${previousAmmo.toFixed(0)}% → ${unit.ammoLevel.toFixed(0)}%)`,
          [unit.id],
          unit.currentNodeId
        );
      }
    }
  }

  // Consolidation time: 1-2 hours to reorganize after combat (FM 3-90)
  private static readonly CONSOLIDATION_HOURS = 1.5;

  /**
   * Process units that are consolidating after combat
   * Units transition back to 'ready' after a short consolidation period
   */
  private processConsolidation(): void {
    for (const [_, unit] of this.state.friendlyUnits) {
      if (unit.status === 'consolidating' && unit.consolidationStartTime !== undefined) {
        const consolidationDuration = this.state.currentTime - unit.consolidationStartTime;

        if (consolidationDuration >= SimulationEngine.CONSOLIDATION_HOURS) {
          unit.status = 'ready';
          unit.consolidationStartTime = undefined;

          this.logEvent(
            'movement_complete',
            `${unit.name} completed consolidation at ${this.getNodeName(unit.currentNodeId)} - ready to continue`,
            [unit.id],
            unit.currentNodeId
          );
        }
      }
    }
  }

  private processWeatherChange(): void {
    // Check if weather changes this time step
    const changeChance = this.config.timeStepHours / this.scenario.environmentConfig.weather.changeIntervalHours;
    if (this.rng.nextBool(changeChance)) {
      const newWeather = this.rollInitialWeather();
      if (newWeather !== this.state.weather) {
        this.state.weather = newWeather;
        this.logEvent('weather_change', `Weather changed to ${newWeather}`);
      }
    }
  }

  private processFrictionEvents(): void {
    if (!this.scenario.environmentConfig.frictionEvents.enabled) return;

    const eventChance = this.scenario.environmentConfig.frictionEvents.eventsPerHour * this.config.timeStepHours;
    if (this.rng.nextBool(eventChance)) {
      const weights = this.scenario.environmentConfig.frictionEvents.eventWeights;
      const options = Object.entries(weights).map(([value, weight]) => ({ value, weight }));
      const eventType = this.rng.pickWeighted(options);

      // Apply friction event to a random friendly unit
      const units = Array.from(this.state.friendlyUnits.values()).filter(u => u.status !== 'destroyed');
      if (units.length > 0) {
        const targetUnit = units[this.rng.nextInt(0, units.length - 1)];
        this.applyFrictionEvent(targetUnit, eventType);
      }
    }
  }

  private applyFrictionEvent(unit: UnitState, eventType: string): void {
    switch (eventType) {
      case 'vehicle_breakdown':
        unit.strength = Math.max(0, unit.strength - 5);
        this.logEvent('friction_event', `${unit.name}: Vehicle breakdown (-5% strength)`, [unit.id]);
        break;
      case 'navigation_error':
        unit.movementProgress = Math.max(0, unit.movementProgress - 0.2);
        this.logEvent('friction_event', `${unit.name}: Navigation error (movement delayed)`, [unit.id]);
        break;
      case 'comms_failure':
        // Could add more complex effects
        this.logEvent('friction_event', `${unit.name}: Communications failure`, [unit.id]);
        break;
      case 'fratricide':
        unit.strength = Math.max(0, unit.strength - 10);
        this.logEvent('friction_event', `${unit.name}: Fratricide incident (-10% strength)`, [unit.id]);
        break;
      case 'supply_delay':
        unit.fuelLevel = Math.max(0, unit.fuelLevel - 15);
        unit.ammoLevel = Math.max(0, unit.ammoLevel - 10);
        this.logEvent('friction_event', `${unit.name}: Supply delay (-15% fuel, -10% ammo)`, [unit.id]);
        break;
      case 'command_confusion':
        // Could delay next action
        this.logEvent('friction_event', `${unit.name}: Command confusion (action delayed)`, [unit.id]);
        break;
    }
  }

  // ============================================================
  // ELECTRONIC WARFARE EFFECTS
  // ============================================================

  /**
   * Get the EW configuration for the current scenario
   */
  private getEWConfig(): EWConfig {
    return this.scenario.environmentConfig.electronicWarfare || DEFAULT_EW_CONFIG;
  }

  /**
   * Process Electronic Warfare effects each time step
   * EW degrades communications, navigation, ISR, and fire support
   */
  private processEWEffects(): void {
    const ewConfig = this.getEWConfig();
    const effects = ewConfig.effects;

    // Clear per-time-step tracking
    this.state.unitsAffectedByCommsJamming.clear();
    this.state.unitsAffectedByGpsJamming.clear();

    // Process each active friendly unit
    for (const [unitId, unit] of this.state.friendlyUnits) {
      if (unit.status === 'destroyed' || unit.status === 'combat_ineffective') continue;

      // Communications jamming effect
      // Affects units that are moving or engaged - disrupts coordination
      if ((unit.status === 'moving' || unit.status === 'engaged') &&
          this.rng.nextBool(effects.commsJamming)) {
        this.state.unitsAffectedByCommsJamming.add(unitId);
        this.state.ewTracking.commsJammingEvents++;

        // Log the event (don't spam - only log significant events)
        if (unit.status === 'engaged') {
          this.logEvent(
            'ew_comms_jamming',
            `${unit.name}: Communications jammed - coordination degraded`,
            [unitId],
            unit.currentNodeId
          );
        }
      }

      // GPS jamming effect
      // Affects moving units - causes navigation delays
      if (unit.status === 'moving' && this.rng.nextBool(effects.gpsJamming)) {
        this.state.unitsAffectedByGpsJamming.add(unitId);
        this.state.ewTracking.gpsJammingEvents++;

        // Navigation error - reduce movement progress
        const delayFactor = 0.1 + this.rng.next() * 0.2; // 10-30% movement penalty
        unit.movementProgress = Math.max(0, unit.movementProgress - delayFactor);

        // Track total movement delay (in hours equivalent)
        const delayHours = delayFactor * this.config.timeStepHours;
        this.state.ewTracking.totalMovementDelay += delayHours;

        this.logEvent(
          'ew_gps_jamming',
          `${unit.name}: GPS degraded - navigation error (movement delayed)`,
          [unitId],
          unit.currentNodeId
        );

        // Severe GPS jamming can cause critical navigation failure
        // 5% chance of critical failure in denied environment
        if (ewConfig.level === 'denied' && this.rng.nextBool(0.05)) {
          unit.movementProgress = 0; // Reset to node start
          this.logEvent(
            'ew_gps_jamming',
            `${unit.name}: Critical GPS failure - unit forced to halt and reorient`,
            [unitId],
            unit.currentNodeId
          );
        }
      }
    }

    // Drone/ISR vulnerability - check once per time step
    // This affects overall ISR availability
    if (this.rng.nextBool(effects.droneVulnerability * this.config.timeStepHours)) {
      this.state.ewTracking.dronesLost++;
      this.logEvent(
        'ew_drone_lost',
        `ISR drone lost to enemy EW - reconnaissance degraded`,
        undefined,
        undefined
      );
    }
  }

  /**
   * Get EW-adjusted combat power for engagement resolution
   * Comms jamming reduces coordination bonus when multiple units fight together
   */
  private getEWCombatModifier(unitIds: string[]): number {
    const ewConfig = this.getEWConfig();

    // Check if any units are affected by comms jamming
    const jammedUnits = unitIds.filter(id => this.state.unitsAffectedByCommsJamming.has(id));

    if (jammedUnits.length === 0) return 1.0;

    // Base penalty for any jamming
    let modifier = 1.0 - (ewConfig.effects.commsJamming * 0.5);

    // Additional penalty if multiple units trying to coordinate
    if (unitIds.length > 1 && jammedUnits.length > 0) {
      modifier *= 0.85; // 15% coordination penalty
      this.state.ewTracking.coordinationPenalties++;
    }

    return Math.max(0.5, modifier); // Floor at 50% effectiveness
  }

  /**
   * Get fire support effectiveness modifier based on EW effects
   */
  private getFireSupportModifier(): number {
    const ewConfig = this.getEWConfig();

    // Fire control degradation reduces artillery/CAS effectiveness
    const degradation = ewConfig.effects.fireControlDegradation;

    // GPS jamming also affects precision munitions
    const gpsDegradation = ewConfig.effects.gpsJamming * 0.5;

    const modifier = 1.0 - Math.min(0.7, degradation + gpsDegradation);

    if (modifier < 0.8) {
      this.state.ewTracking.fireControlDegradations++;
    }

    return modifier;
  }

  // ============================================================
  // DRONE THREAT PROCESSING
  // ============================================================

  /**
   * Get the drone threat configuration for the current scenario
   */
  private getDroneConfig(): DroneThreatConfig {
    return this.scenario.environmentConfig.droneThreats || DEFAULT_DRONE_THREAT_CONFIG;
  }

  /**
   * Process drone threat effects each time step
   * FPV attacks during movement, ISR detection, loitering munitions
   */
  private processDroneThreats(): void {
    const droneConfig = this.getDroneConfig();
    if (!droneConfig.enabled) return;

    // Process each active friendly unit
    for (const [unitId, unit] of this.state.friendlyUnits) {
      if (unit.status === 'destroyed' || unit.status === 'combat_ineffective') continue;

      // FPV drone attacks during movement
      if (unit.status === 'moving') {
        this.processFPVAttacks(unit, droneConfig);
      }

      // ISR drone detection (any unit can be detected)
      this.processISRDetection(unit, droneConfig);

      // Check if unit is now combat ineffective due to drone attrition
      // (unit can't be 'combat_ineffective' here since we continued past those earlier)
      if (unit.strength <= 30 && (this.state.unitDroneAttrition.get(unitId) || 0) > 0.15) {
        unit.status = 'combat_ineffective';
        this.state.droneTracking.unitsLostToDrones++;
        this.recordFailureLocation(unit, 'drone_attrition');
        this.logEvent(
          'unit_destroyed',
          `${unit.name} rendered combat ineffective due to drone attrition`,
          [unitId],
          unit.currentNodeId
        );
      }
    }

    // Process loitering munitions (target high-value assets)
    this.processLoiteringMunitions(droneConfig);
  }

  /**
   * Process FPV kamikaze drone attacks during movement
   */
  private processFPVAttacks(unit: UnitState, droneConfig: DroneThreatConfig): void {
    const { fpv, countermeasures } = droneConfig;
    if (fpv.attacksPerHour === 0) return;

    // Get terrain modifier from current edge
    const edge = unit.currentEdgeId ? this.edges.get(unit.currentEdgeId) : null;
    const terrainModifier = this.getDroneTerrainModifier(edge);

    // Get unit type vulnerability
    const friendlyUnit = (this.scenario.friendlyUnits || []).find(u => u.id === unit.id);
    const template = friendlyUnit ? getUnitTemplate(friendlyUnit.templateId) : null;
    const typeVulnerability = this.getUnitDroneVulnerability(template?.type || 'mechanized_infantry');

    // Calculate expected attacks this time step
    const expectedAttacks = fpv.attacksPerHour * this.config.timeStepHours * terrainModifier * typeVulnerability;

    // Use Poisson-like distribution (simplified)
    const actualAttacks = this.poissonRandom(expectedAttacks);

    for (let i = 0; i < actualAttacks; i++) {
      this.state.droneTracking.fpvAttacks++;

      // Check if defeated by countermeasures
      if (this.isDroneDefeated(countermeasures)) {
        this.state.droneTracking.fpvDefeated++;
        this.logEvent(
          'drone_attack_defeated',
          `FPV drone attack on ${unit.name} defeated by countermeasures`,
          [unit.id],
          unit.currentNodeId
        );
        continue;
      }

      // Check if attack hits
      const hit = this.rng.nextBool(fpv.hitProbability);

      if (hit) {
        const damage = fpv.damagePerHit * (0.8 + this.rng.next() * 0.4); // 80-120% variance
        const damagePercent = damage * 100;
        unit.strength = Math.max(0, unit.strength - damagePercent);

        // Track attrition
        const currentAttrition = this.state.unitDroneAttrition.get(unit.id) || 0;
        this.state.unitDroneAttrition.set(unit.id, currentAttrition + damage);
        this.state.droneTracking.fpvHits++;
        this.state.droneTracking.fpvDamage += damage;
        this.state.droneTracking.totalDroneAttrition += damage;

        this.logEvent(
          'drone_attack_fpv',
          `${unit.name} hit by FPV drone: -${damagePercent.toFixed(0)}% strength`,
          [unit.id],
          unit.currentNodeId
        );
      } else {
        this.logEvent(
          'drone_attack_fpv',
          `FPV attack on ${unit.name} - miss`,
          [unit.id],
          unit.currentNodeId
        );
      }
    }
  }

  /**
   * Process ISR drone detection and resulting artillery strikes
   */
  private processISRDetection(unit: UnitState, droneConfig: DroneThreatConfig): void {
    const { isr } = droneConfig;
    if (isr.coverage === 0 || isr.artilleryDamage === 0) return;

    // Only check periodically (not every time step)
    if (this.rng.next() > isr.coverage * this.config.timeStepHours) return;

    // Unit detected by ISR
    this.state.droneTracking.isrDetections++;
    this.logEvent(
      'drone_detection_isr',
      `${unit.name} detected by enemy ISR drone`,
      [unit.id],
      unit.currentNodeId
    );

    // Schedule artillery strike (happens immediately for simplicity)
    // In a more complex model, this would be delayed
    if (isr.detectionToFireTime <= this.config.timeStepHours) {
      // Artillery strike occurs this time step
      const damage = isr.artilleryDamage * (0.7 + this.rng.next() * 0.6); // 70-130% variance
      const damagePercent = damage * 100;
      unit.strength = Math.max(0, unit.strength - damagePercent);

      // Track attrition
      const currentAttrition = this.state.unitDroneAttrition.get(unit.id) || 0;
      this.state.unitDroneAttrition.set(unit.id, currentAttrition + damage);
      this.state.droneTracking.artilleryStrikes++;
      this.state.droneTracking.artilleryDamage += damage;
      this.state.droneTracking.totalDroneAttrition += damage;

      this.logEvent(
        'drone_artillery_strike',
        `ISR-directed artillery strike on ${unit.name}: -${damagePercent.toFixed(0)}% strength`,
        [unit.id],
        unit.currentNodeId
      );
    }
  }

  /**
   * Process loitering munition attacks on high-value targets
   */
  private processLoiteringMunitions(droneConfig: DroneThreatConfig): void {
    const { loiteringMunitions: lm, countermeasures } = droneConfig;
    if (lm.attacksPerHour === 0) return;

    const expectedAttacks = lm.attacksPerHour * this.config.timeStepHours;
    const actualAttacks = this.poissonRandom(expectedAttacks);

    for (let i = 0; i < actualAttacks; i++) {
      this.state.droneTracking.loiteringAttacks++;

      // Select target (prefer higher-value units like armor and command)
      const target = this.selectLoiteringMunitionTarget();
      if (!target) continue;

      // Check if defeated by countermeasures
      if (this.isDroneDefeated(countermeasures)) {
        this.state.droneTracking.loiteringDefeated++;
        this.logEvent(
          'drone_attack_defeated',
          `Loitering munition attack on ${target.name} defeated by countermeasures`,
          [target.id],
          target.currentNodeId
        );
        continue;
      }

      // Check if attack hits
      const hit = this.rng.nextBool(lm.accuracy);

      if (hit) {
        const damage = lm.damagePerHit * (0.8 + this.rng.next() * 0.4);
        const damagePercent = damage * 100;
        target.strength = Math.max(0, target.strength - damagePercent);

        // Track attrition
        const currentAttrition = this.state.unitDroneAttrition.get(target.id) || 0;
        this.state.unitDroneAttrition.set(target.id, currentAttrition + damage);
        this.state.droneTracking.loiteringHits++;
        this.state.droneTracking.loiteringDamage += damage;
        this.state.droneTracking.totalDroneAttrition += damage;

        this.logEvent(
          'drone_attack_loitering',
          `Loitering munition struck ${target.name}: -${damagePercent.toFixed(0)}% strength`,
          [target.id],
          target.currentNodeId
        );
      }
    }
  }

  /**
   * Get terrain modifier for drone attacks (concealment)
   */
  private getDroneTerrainModifier(edge: BattlefieldEdge | null | undefined): number {
    if (!edge) return 1.0;

    // Route type affects drone vulnerability
    const routeModifiers: Record<string, number> = {
      highway: 1.3,         // Very exposed
      improved_road: 1.1,   // Exposed
      unimproved_road: 1.0, // Normal
      trail: 0.8,           // Some concealment
      cross_country: 0.7,   // More concealment
    };

    return routeModifiers[edge.routeType] || 1.0;
  }

  /**
   * Get unit type vulnerability to drone attacks
   */
  private getUnitDroneVulnerability(unitType: string): number {
    const vulnerabilities: Record<string, number> = {
      armor: 1.2,              // High-value target
      mechanized_infantry: 1.0,
      infantry: 0.7,           // Harder to target
      cavalry: 0.9,
      artillery: 1.3,          // High-value target
      engineer: 0.9,
      support: 1.1,            // Logistics are valuable targets
    };

    return vulnerabilities[unitType] || 1.0;
  }

  /**
   * Check if drone attack is defeated by countermeasures
   */
  private isDroneDefeated(countermeasures: DroneThreatConfig['countermeasures']): boolean {
    let defeatChance = 0;

    // SHORAD
    if (countermeasures.shoradAvailable) {
      const inCoverage = this.rng.nextBool(countermeasures.shoradCoverage);
      if (inCoverage) {
        defeatChance += countermeasures.shoradEffectiveness;
      }
    }

    // Electronic jammers
    if (countermeasures.electronicJammers) {
      defeatChance += countermeasures.jammerEffectiveness * 0.3;
    }

    return this.rng.nextBool(defeatChance);
  }

  /**
   * Select a target for loitering munitions (prefers high-value targets)
   */
  private selectLoiteringMunitionTarget(): UnitState | null {
    const activeUnits = Array.from(this.state.friendlyUnits.values()).filter(
      u => u.status !== 'destroyed' && u.status !== 'combat_ineffective'
    );

    if (activeUnits.length === 0) return null;

    // Weight units by type (higher weight = more likely to be targeted)
    const weights: { unit: UnitState; weight: number }[] = activeUnits.map(unit => {
      const friendlyUnit = (this.scenario.friendlyUnits || []).find(u => u.id === unit.id);
      const template = friendlyUnit ? getUnitTemplate(friendlyUnit.templateId) : null;

      let weight = 1.0;
      if (template) {
        // Prioritize high-value targets
        if (template.type === 'artillery') weight = 2.0;
        else if (template.type === 'armor') weight = 1.5;
        else if (template.type === 'logistics') weight = 1.3;
        else if (template.type === 'engineer') weight = 1.2;
      }

      // Role-based weighting (main effort is more valuable)
      if (unit.role === 'main_effort') weight *= 1.3;

      return { unit, weight };
    });

    return this.rng.pickWeighted(weights.map(w => ({ value: w.unit, weight: w.weight })));
  }

  /**
   * Simplified Poisson random number generator
   */
  private poissonRandom(lambda: number): number {
    if (lambda <= 0) return 0;
    if (lambda > 30) {
      // For large lambda, approximate with normal distribution
      const stdDev = Math.sqrt(lambda);
      return Math.max(0, Math.round(lambda + stdDev * (this.rng.next() * 2 - 1)));
    }

    // Standard Poisson algorithm for small lambda
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;

    do {
      k++;
      p *= this.rng.next();
    } while (p > L);

    return k - 1;
  }

  private processFriendlyUnits(): void {
    for (const [unitId, unit] of this.state.friendlyUnits) {
      if (unit.status === 'destroyed' || unit.status === 'combat_ineffective') continue;

      // Unit is immobilized awaiting resupply - skip movement
      if (unit.status === 'awaiting_resupply') {
        continue;
      }

      // Check for fuel exhaustion - only immobilize if truly stranded
      if (unit.fuelLevel <= 0 && !unit.emergencyResupplyTime) {
        if (unit.isIsolated) {
          // Truly stranded - mission critical failure
          this.logEvent('fuel_critical', `${unit.name} is stranded - out of fuel and cut off from resupply`, [unit.id], unit.currentNodeId);
          unit.status = 'combat_ineffective';
          this.recordFailureLocation(unit, 'fuel_exhaustion');
        } else {
          // Request emergency resupply and wait
          unit.status = 'awaiting_resupply';
          this.requestEmergencyResupply(unit);
        }
        continue;
      }

      // Check if unit should start based on COA timing
      if (unit.startTime !== undefined && this.state.currentTime < unit.startTime) {
        continue; // Not yet time to start
      }

      const assignment = this.coa.unitAssignments.find(a => a.unitId === unitId);
      if (!assignment || !assignment.route.length) continue;

      // Get current route segment
      const segmentIndex = unit.routeSegmentIndex || 0;
      if (segmentIndex >= assignment.route.length) {
        // Route complete - unit consolidates once then stays at final position
        // Only start consolidation if unit just arrived (was moving)
        if (unit.status === 'moving') {
          unit.status = 'consolidating';
          unit.consolidationStartTime = this.state.currentTime;
        }
        // Otherwise unit stays in current status (ready, consolidating, engaged, etc.)
        continue;
      }

      const segment = assignment.route[segmentIndex];
      const edge = this.edges.get(segment.edgeId);
      if (!edge) continue;

      // Start movement if not already moving
      if (unit.status === 'ready' || unit.status === 'consolidating') {
        unit.status = 'moving';
        unit.consolidationStartTime = undefined; // Clear consolidation tracking when moving
        unit.currentEdgeId = segment.edgeId;
        unit.targetNodeId = edge.targetNodeId === unit.currentNodeId ? edge.sourceNodeId : edge.targetNodeId;
        this.logEvent('movement_start', `${unit.name} begins movement to ${this.getNodeName(unit.targetNodeId)}`, [unitId]);
      }

      // Process movement
      if (unit.status === 'moving' && unit.currentEdgeId) {
        this.processUnitMovement(unit, edge, assignment, segmentIndex);
      }
    }
  }

  private processUnitMovement(unit: UnitState, edge: BattlefieldEdge, _assignment: UnitAssignment, segmentIndex: number): void {
    const friendlyUnit = (this.scenario.friendlyUnits || []).find(u => u.id === unit.id);
    if (!friendlyUnit) return;

    const template = getUnitTemplate(friendlyUnit.templateId);
    if (!template) return;

    // Get movement time for this unit type
    const movementCategory = this.getMovementCategory(template.type);
    const totalMovementTime = edge.movementTimeByUnitType[movementCategory];

    // Calculate progress this time step
    const progressThisStep = this.config.timeStepHours / totalMovementTime;
    unit.movementProgress += progressThisStep;

    // Distance-based fuel consumption (ATP 4-90)
    // Calculate distance traveled this time step
    const distanceTraveledKm = edge.distance * progressThisStep;
    // Get fuel consumption based on unit type and terrain type
    const fuelConsumptionPerKm = getFuelConsumptionPerKm(template.type, edge.routeType);
    const fuelConsumedPercent = fuelConsumptionPerKm * distanceTraveledKm * 100;
    unit.fuelLevel = Math.max(0, unit.fuelLevel - fuelConsumedPercent);

    // Check for critical fuel and request emergency resupply
    if (unit.fuelLevel <= CRITICAL_FUEL_THRESHOLD && !unit.emergencyResupplyTime && !unit.isIsolated) {
      this.requestEmergencyResupply(unit);
    } else if (unit.fuelLevel <= 10) {
      this.logEvent('fuel_critical', `${unit.name} is critically low on fuel (${unit.fuelLevel.toFixed(0)}%)`, [unit.id]);
    }

    // Check if movement complete
    if (unit.movementProgress >= 1) {
      unit.movementProgress = 0;
      unit.currentNodeId = unit.targetNodeId!;
      unit.targetNodeId = null;
      unit.currentEdgeId = null;

      // Track unit path
      if (!this.state.unitPaths[unit.id]) {
        this.state.unitPaths[unit.id] = [];
      }
      this.state.unitPaths[unit.id].push(unit.currentNodeId);

      this.logEvent('movement_complete', `${unit.name} arrived at ${this.getNodeName(unit.currentNodeId)}`, [unit.id], unit.currentNodeId);

      // Check for enemy at node
      const enemyAtNode = this.getEnemiesAtNode(unit.currentNodeId);
      if (enemyAtNode.length > 0) {
        unit.status = 'engaged';
        unit.engagementStartTime = this.state.currentTime; // Track when engagement started
        unit.timeTracking.engagementCount++; // Track engagement count for analysis
        this.logEvent('engagement_start', `${unit.name} engages enemy at ${this.getNodeName(unit.currentNodeId)}`, [unit.id, ...enemyAtNode.map(e => e.id)], unit.currentNodeId);
      } else {
        // Take control of node
        this.state.nodeControl.set(unit.currentNodeId, 'friendly');

        const node = this.nodes.get(unit.currentNodeId);

        // Resupply at supply points
        if (node?.type === 'supply_point' && unit.fuelLevel < 100) {
          const previousFuel = unit.fuelLevel;
          unit.fuelLevel = 100;
          unit.ammoLevel = 100;
          this.logEvent('resupply', `${unit.name} resupplied at ${node.name} (fuel: ${previousFuel.toFixed(0)}% → 100%)`, [unit.id], unit.currentNodeId);
        }

        if (node?.type === 'objective') {
          this.logEvent('objective_captured', `${unit.name} captured ${node.name}`, [unit.id], unit.currentNodeId);
        }

        // Move to next segment
        unit.routeSegmentIndex = segmentIndex + 1;
        unit.status = 'ready';
      }
    }
  }

  private processEnemyUnits(): void {
    for (const [unitId, enemy] of this.state.enemyUnits) {
      if (enemy.status === 'destroyed') continue;

      const enemyDef = this.scenario.enemySituation.units.find(e => e.id === unitId);
      if (!enemyDef) continue;

      // Get OPFOR template for doctrine-specific values
      const opforTemplate = getOPFORTemplate(enemyDef.templateId);

      // Get behavior parameters from TC 7-100.2 doctrine
      const behavior = this.mapEnemyBehavior(enemyDef.behavior);
      const behaviorParams = OPFOR_BEHAVIORS[behavior];

      // Check behavior based on situation
      const friendliesAtNode = this.getFriendliesAtNode(enemy.currentNodeId);

      if (friendliesAtNode.length > 0 && enemy.status !== 'engaged') {
        enemy.status = 'engaged';
        enemy.engagementStartTime = this.state.currentTime;
      }

      // Calculate engagement time
      const engagementTime = enemy.engagementStartTime !== undefined
        ? this.state.currentTime - enemy.engagementStartTime
        : 0;

      // T2COM Doctrine: Determine withdrawal threshold based on template/doctrine
      // Russian (opfor_*): 30%, PLA (pla_*): 35%, default: 40%
      const doctrine = this.getDoctrineFromTemplateId(enemyDef.templateId);
      const doctrineWithdrawThreshold = getDoctrineWithdrawThreshold(doctrine);

      // Use template-specific threshold if available, otherwise use doctrine default
      const effectiveWithdrawThreshold = opforTemplate?.tactics.withdrawThreshold ?? doctrineWithdrawThreshold;

      // Check if unit should withdraw based on T2COM doctrine
      const strengthRatio = enemy.strength / enemy.initialStrength;
      const shouldWithdrawByStrength = strengthRatio <= effectiveWithdrawThreshold;
      const shouldWithdrawByTime = behaviorParams.maxEngagementTime !== null &&
        engagementTime >= behaviorParams.maxEngagementTime;

      const withdrawCheck = {
        shouldWithdraw: shouldWithdrawByStrength || shouldWithdrawByTime,
        reason: shouldWithdrawByStrength
          ? `Strength at ${Math.round(strengthRatio * 100)}% (${doctrine} threshold: ${Math.round(effectiveWithdrawThreshold * 100)}%)`
          : `Engagement time limit reached (${behaviorParams.maxEngagementTime} hours)`
      };

      if (withdrawCheck.shouldWithdraw && enemy.status === 'engaged') {
        // Execute withdrawal
        const withdrawResult = this.executeWithdrawal(enemy, unitId);
        if (withdrawResult) {
          this.logEvent(
            'movement_complete',
            `Enemy ${enemy.name} withdraws: ${withdrawCheck.reason}`,
            [unitId],
            enemy.currentNodeId
          );
          enemy.status = 'ready';
          enemy.engagementStartTime = undefined;
          continue;
        }
      }

      // TC 7-100.2 Doctrine: Check for counterattack
      if (!enemy.hasCounterattacked && behaviorParams.counterattackTrigger > 0) {
        // Calculate aggregate friendly strength at this node
        const friendlyStrengthRatio = this.calculateFriendlyStrengthRatio(friendliesAtNode);
        const ownStrengthRatio = enemy.strength / enemy.initialStrength;

        const counterattackCheck = shouldCounterattack(
          behavior,
          friendlyStrengthRatio,
          ownStrengthRatio
        );

        if (counterattackCheck.shouldCounterattack) {
          enemy.hasCounterattacked = true;
          this.logEvent(
            'engagement_start',
            `Enemy ${enemy.name} counterattacks: ${counterattackCheck.reason}`,
            [unitId, ...friendliesAtNode.map(f => f.id)],
            enemy.currentNodeId
          );
          // Counterattack gives temporary combat bonus (handled in resolveEngagement)
        }
      }
    }
  }

  // Map old behavior types to new doctrine types
  private mapEnemyBehavior(behavior: EnemyBehavior): 'static' | 'defend' | 'delay' | 'counterattack' | 'attack' | 'withdraw' {
    switch (behavior) {
      case 'static': return 'static';
      case 'defend_then_withdraw': return 'defend';
      case 'counterattack': return 'counterattack';
      case 'reinforce_adjacent': return 'defend';
      case 'ambush': return 'defend';
      default: return 'defend';
    }
  }

  // T2COM: Determine doctrine based on template ID prefix
  private getDoctrineFromTemplateId(templateId?: string): 'russian' | 'pla' | 'default' {
    if (!templateId) return 'default';
    if (templateId.startsWith('pla_')) return 'pla';
    if (templateId.startsWith('opfor_') || templateId.startsWith('rus_')) return 'russian';
    return 'default';
  }

  // Execute withdrawal to adjacent node
  private executeWithdrawal(enemy: UnitState, _unitId: string): boolean {
    const adjacentEdges = Array.from(this.edges.values()).filter(
      e => e.sourceNodeId === enemy.currentNodeId || e.targetNodeId === enemy.currentNodeId
    );

    if (adjacentEdges.length === 0) return false;

    // Prefer withdrawing away from friendly units
    const friendlyNodes = new Set<string>();
    for (const [_, friendly] of this.state.friendlyUnits) {
      friendlyNodes.add(friendly.currentNodeId);
    }

    // Filter edges that don't lead to friendly-controlled nodes
    const safeEdges = adjacentEdges.filter(e => {
      const targetNode = e.sourceNodeId === enemy.currentNodeId ? e.targetNodeId : e.sourceNodeId;
      return !friendlyNodes.has(targetNode);
    });

    const edgesToUse = safeEdges.length > 0 ? safeEdges : adjacentEdges;
    const withdrawEdge = edgesToUse[this.rng.nextInt(0, edgesToUse.length - 1)];

    enemy.currentNodeId = withdrawEdge.sourceNodeId === enemy.currentNodeId
      ? withdrawEdge.targetNodeId
      : withdrawEdge.sourceNodeId;

    return true;
  }

  // Calculate average strength ratio of friendly units
  private calculateFriendlyStrengthRatio(friendlies: UnitState[]): number {
    if (friendlies.length === 0) return 1;
    const totalRatio = friendlies.reduce((sum, u) => sum + (u.strength / u.initialStrength), 0);
    return totalRatio / friendlies.length;
  }

  private resolveEngagements(): void {
    // Find all nodes with engagements
    const engagementNodes = new Set<string>();

    for (const [_, unit] of this.state.friendlyUnits) {
      if (unit.status === 'engaged') {
        engagementNodes.add(unit.currentNodeId);
      }
    }

    for (const nodeId of engagementNodes) {
      this.resolveEngagementAtNode(nodeId);
    }
  }

  // Maximum hours a unit can be engaged before stalemate is declared
  private static readonly MAX_ENGAGEMENT_HOURS = 12;

  private resolveEngagementAtNode(nodeId: string): void {
    const friendlies = this.getFriendliesAtNode(nodeId);
    const enemies = this.getEnemiesAtNode(nodeId);

    if (friendlies.length === 0 || enemies.length === 0) return;

    // Stalemate detection: if engagement has gone on too long, force resolution
    for (const unit of friendlies) {
      if (unit.engagementStartTime !== undefined) {
        const engagementDuration = this.state.currentTime - unit.engagementStartTime;
        if (engagementDuration >= SimulationEngine.MAX_ENGAGEMENT_HOURS) {
          // Prolonged engagement = stalemate, attacker must withdraw
          this.logEvent(
            'engagement_resolved',
            `${unit.name} forced to withdraw after ${engagementDuration.toFixed(0)}hr stalemate at ${this.getNodeName(nodeId)} - attack culminated`,
            [unit.id],
            nodeId
          );
          unit.status = 'combat_ineffective';
          unit.engagementStartTime = undefined;
          this.recordFailureLocation(unit, 'excessive_casualties');
        }
      }
    }

    // Re-check if any friendlies still engaged after stalemate resolution
    const stillEngagedFriendlies = friendlies.filter(u => u.status === 'engaged');
    if (stillEngagedFriendlies.length === 0) return;

    const node = this.nodes.get(nodeId);
    const isNight = this.isNightTime();

    // Calculate friendly combat power (using still-engaged units after stalemate check)
    let friendlyCombatPower = 0;
    let friendlyPrimaryType: 'armor' | 'infantry' | 'mechanized' = 'mechanized';

    for (const unit of stillEngagedFriendlies) {
      const scenarioUnit = (this.scenario.friendlyUnits || []).find(u => u.id === unit.id);
      const template = scenarioUnit ? getUnitTemplate(scenarioUnit.templateId) : null;

      if (template) {
        let unitPower = template.combatPower * (unit.strength / 100);

        // Apply ammo penalty
        if (unit.ammoLevel <= 0) unitPower *= 0.3;
        else if (unit.ammoLevel < 30) unitPower *= 0.7;

        // Determine primary type for enemy effectiveness calculation
        if (template.type === 'armor') friendlyPrimaryType = 'armor';
        else if (template.type === 'mechanized_infantry') friendlyPrimaryType = 'mechanized';

        friendlyCombatPower += unitPower;
      } else {
        friendlyCombatPower += 50 * (unit.strength / 100);
      }
    }

    // Apply EW effects to friendly combat power
    // Comms jamming reduces coordination when multiple units fight together
    const friendlyUnitIds = stillEngagedFriendlies.map(u => u.id);
    const ewCombatModifier = this.getEWCombatModifier(friendlyUnitIds);
    friendlyCombatPower *= ewCombatModifier;

    // Fire support modifier affects overall combat power (CAS, artillery support)
    const fireSupportModifier = this.getFireSupportModifier();
    friendlyCombatPower *= fireSupportModifier;

    // Calculate enemy combat power using TC 7-100.4 templates
    let enemyCombatPower = 0;
    const terrainDefenseModifier = node?.properties.defensiveModifier || 1.0;

    for (const unit of enemies) {
      const enemyDef = this.scenario.enemySituation.units.find(e => e.id === unit.id);
      const opforTemplate = enemyDef ? getOPFORTemplate(enemyDef.templateId) : null;

      if (opforTemplate) {
        // Use TC 7-100.4 combat power calculation with modifiers
        const isDefending = ['static', 'defend'].includes(this.mapEnemyBehavior(enemyDef!.behavior));

        let unitPower = calculateOPFORCombatPower(
          opforTemplate,
          unit.strength,
          isDefending,
          isNight,
          friendlyPrimaryType
        );

        // Apply terrain defensive modifier
        if (isDefending) {
          unitPower *= terrainDefenseModifier;
        }

        // Counterattack bonus (TC 7-100.2)
        if (unit.hasCounterattacked) {
          unitPower *= 1.15; // 15% bonus for counterattacking
        }

        enemyCombatPower += unitPower;
      } else {
        // Fallback for units without OPFOR template
        enemyCombatPower += 50 * (unit.strength / 100) * terrainDefenseModifier;
      }
    }

    // Combat resolution with some randomness
    const ratio = friendlyCombatPower / Math.max(1, enemyCombatPower);
    const combatRoll = this.rng.next();

    // Attacker advantage threshold (based on combat power ratio)
    const successThreshold = ratio > 3 ? 0.9 : ratio > 2 ? 0.7 : ratio > 1.5 ? 0.5 : ratio > 1 ? 0.3 : 0.15;

    // Calculate engagement intensity for ammo consumption (ATP 4-90)
    const intensity = getEngagementIntensity(enemyCombatPower, friendlyCombatPower);
    const ammoRange = AMMO_CONSUMPTION_PER_ENGAGEMENT[intensity];

    if (combatRoll < successThreshold) {
      // Friendly success
      const friendlyLosses = Math.max(5, 30 / ratio) * (0.5 + this.rng.next() * 0.5);
      const enemyLosses = Math.min(100, 20 * ratio) * (0.5 + this.rng.next() * 0.5);

      for (const unit of stillEngagedFriendlies) {
        const scenarioUnit = (this.scenario.friendlyUnits || []).find(u => u.id === unit.id);
        const template = scenarioUnit ? getUnitTemplate(scenarioUnit.templateId) : null;

        unit.strength = Math.max(0, unit.strength - friendlyLosses);

        // Realistic ammo consumption based on engagement intensity
        const ammoConsumed = (ammoRange.min + this.rng.next() * (ammoRange.max - ammoRange.min)) * 100;
        unit.ammoLevel = Math.max(0, unit.ammoLevel - ammoConsumed);

        // Combat fuel consumption (maneuvering, idling)
        const combatFuel = getCombatFuelConsumption(template?.type || 'mechanized_infantry') * 100;
        unit.fuelLevel = Math.max(0, unit.fuelLevel - combatFuel);

        unit.status = unit.strength > 20 ? 'consolidating' : 'combat_ineffective';
        unit.engagementStartTime = undefined; // Clear engagement tracking on victory

        // Set consolidation start time for units that won the engagement
        if (unit.status === 'consolidating') {
          unit.consolidationStartTime = this.state.currentTime;
        }

        // Check for critical levels
        if (unit.ammoLevel <= CRITICAL_AMMO_THRESHOLD) {
          this.logEvent('ammo_critical', `${unit.name} is critically low on ammo (${unit.ammoLevel.toFixed(0)}%)`, [unit.id]);
        }
      }

      for (const unit of enemies) {
        unit.strength = Math.max(0, unit.strength - enemyLosses);
        if (unit.strength <= 0) {
          unit.status = 'destroyed';
          unit.engagementStartTime = undefined;
          this.logEvent('unit_destroyed', `Enemy ${unit.name} destroyed`, [unit.id], nodeId);
        }
      }

      // Capture node
      this.state.nodeControl.set(nodeId, 'friendly');
      this.logEvent('engagement_resolved', `Friendly forces secured ${this.getNodeName(nodeId)}`, stillEngagedFriendlies.map(u => u.id), nodeId);

      // Track this engagement for success analysis
      const engagementStartTime = Math.min(...stillEngagedFriendlies
        .filter(u => u.engagementStartTime !== undefined)
        .map(u => u.engagementStartTime!));
      const engagementDuration = this.state.currentTime - (isNaN(engagementStartTime) ? this.state.currentTime : engagementStartTime);

      const allEnemiesDestroyed = enemies.every(e => e.status === 'destroyed' || e.strength <= 0);
      this.state.combatEngagements.push({
        nodeId,
        nodeName: this.getNodeName(nodeId),
        enemyStrength: enemyCombatPower,
        friendlyLossesInEngagement: friendlyLosses,
        enemyDestroyed: allEnemiesDestroyed,
        duration: engagementDuration,
        startTime: isNaN(engagementStartTime) ? this.state.currentTime : engagementStartTime,
      });
      this.state.enemiesEngaged++;

      if (node?.type === 'objective') {
        this.logEvent('objective_captured', `Objective ${node.name} captured`, stillEngagedFriendlies.map(u => u.id), nodeId);
      }
    } else {
      // Friendly setback - higher consumption in failed assault
      const friendlyLosses = Math.max(10, 50 / ratio) * (0.5 + this.rng.next() * 0.5);
      const enemyLosses = Math.min(50, 10 * ratio) * (0.5 + this.rng.next() * 0.5);

      for (const unit of stillEngagedFriendlies) {
        const scenarioUnit = (this.scenario.friendlyUnits || []).find(u => u.id === unit.id);
        const template = scenarioUnit ? getUnitTemplate(scenarioUnit.templateId) : null;

        unit.strength = Math.max(0, unit.strength - friendlyLosses);

        // Higher ammo consumption in failed assault (more rounds expended)
        const ammoConsumed = (ammoRange.max + this.rng.next() * 0.1) * 100;
        unit.ammoLevel = Math.max(0, unit.ammoLevel - ammoConsumed);

        // Combat fuel consumption (more maneuvering in contested fight)
        const combatFuel = getCombatFuelConsumption(template?.type || 'mechanized_infantry') * 1.5 * 100;
        unit.fuelLevel = Math.max(0, unit.fuelLevel - combatFuel);

        if (unit.strength <= 0) {
          unit.status = 'destroyed';
          this.logEvent('unit_destroyed', `${unit.name} destroyed`, [unit.id], nodeId);
        } else if (unit.strength < 30) {
          unit.status = 'combat_ineffective';
        } else {
          unit.status = 'engaged'; // Continue engagement
        }

        // Check for critical levels
        if (unit.ammoLevel <= CRITICAL_AMMO_THRESHOLD) {
          this.logEvent('ammo_critical', `${unit.name} is critically low on ammo (${unit.ammoLevel.toFixed(0)}%)`, [unit.id]);
        }
      }

      for (const unit of enemies) {
        unit.strength = Math.max(0, unit.strength - enemyLosses);
      }

      this.logEvent('engagement_resolved', `Engagement at ${this.getNodeName(nodeId)} continues`, stillEngagedFriendlies.map(u => u.id), nodeId);
    }
  }

  // Check if it's night time (simplified: night = 1800-0600)
  private isNightTime(): boolean {
    const hourOfDay = this.state.currentTime % 24;
    return hourOfDay < 6 || hourOfDay >= 18;
  }

  private checkPhaseTransition(): void {
    if (this.state.currentPhaseIndex >= this.coa.phases.length) return;

    const currentPhase = this.coa.phases[this.state.currentPhaseIndex];
    if (!currentPhase) return;

    let shouldTransition = false;

    switch (currentPhase.transitionTrigger) {
      case 'time':
        if (this.state.currentTime >= currentPhase.plannedStartTime + currentPhase.plannedDuration) {
          shouldTransition = true;
        }
        break;
      case 'criteria_met':
        shouldTransition = this.checkPhaseCriteria(currentPhase);
        break;
      case 'manual':
        // Manual transitions not supported in simulation
        if (this.state.currentTime >= currentPhase.plannedStartTime + currentPhase.plannedDuration * 1.5) {
          shouldTransition = true; // Auto-transition after 150% planned time
        }
        break;
    }

    if (shouldTransition) {
      // EW effect: comms jamming can delay phase transitions
      // Check if any units have comms jamming affecting coordination
      const ewConfig = this.getEWConfig();
      if (this.state.unitsAffectedByCommsJamming.size > 0 &&
          this.rng.nextBool(ewConfig.effects.commsJamming * 0.5)) {
        // Transition delayed due to comms issues
        this.logEvent(
          'ew_comms_jamming',
          `Phase transition delayed - communications disrupted`,
          undefined,
          undefined
        );
        return; // Skip this transition, try again next time step
      }

      this.state.currentPhaseIndex++;
      if (this.state.currentPhaseIndex < this.coa.phases.length) {
        const nextPhase = this.coa.phases[this.state.currentPhaseIndex];
        this.logEvent('phase_transition', `Transitioned to ${nextPhase.name}`);
      }
    }
  }

  private checkPhaseCriteria(phase: Phase): boolean {
    for (const criteria of phase.successCriteria) {
      switch (criteria.type) {
        case 'control_node':
          if (criteria.targetNodeId && this.state.nodeControl.get(criteria.targetNodeId) !== 'friendly') {
            return false;
          }
          break;
        case 'destroy_enemy':
          if (criteria.targetUnitId) {
            const enemy = this.state.enemyUnits.get(criteria.targetUnitId);
            if (enemy && enemy.status !== 'destroyed') {
              return false;
            }
          }
          break;
        case 'time_elapsed':
          if (criteria.targetTime && this.state.currentTime < criteria.targetTime) {
            return false;
          }
          break;
      }
    }
    return phase.successCriteria.length > 0;
  }

  // ============================================================
  // MISSION END CHECKS
  // ============================================================

  // Safety valve: absolute maximum simulation time to prevent infinite loops
  private static readonly MAX_SIMULATION_TIME = 500; // hours (~21 days)

  /**
   * Analyze why the mission stalled when hitting safety valve (no explicit time limit)
   * Returns a more specific end condition based on current unit states
   */
  private determineStallReason(): 'prolonged_engagement' | 'logistics_failure' | 'stalled' {
    const friendlyUnits = Array.from(this.state.friendlyUnits.values()).filter(
      u => u.status !== 'destroyed' && u.status !== 'combat_ineffective'
    );

    if (friendlyUnits.length === 0) {
      return 'stalled';
    }

    // Count units in each state
    let engagedCount = 0;
    let awaitingResupplyCount = 0;
    let totalCombatTime = 0;

    for (const unit of friendlyUnits) {
      if (unit.status === 'engaged') {
        engagedCount++;
      } else if (unit.status === 'awaiting_resupply') {
        awaitingResupplyCount++;
      }
      totalCombatTime += unit.timeTracking.totalCombatTime;
    }

    // Determine primary cause
    const engagedRatio = engagedCount / friendlyUnits.length;
    const resupplyRatio = awaitingResupplyCount / friendlyUnits.length;

    // If most units are stuck in combat or spent significant time in combat
    if (engagedRatio >= 0.3 || totalCombatTime > this.state.currentTime * 0.3) {
      return 'prolonged_engagement';
    }

    // If significant portion waiting for resupply
    if (resupplyRatio >= 0.3) {
      return 'logistics_failure';
    }

    // Default: mission just couldn't progress (could be routing issues, etc.)
    return 'stalled';
  }

  private checkMissionEnd(): boolean {
    // Check for COA-specific time limit FIRST (only if not null)
    // This is an explicit time limit set by the user
    const coaTimeLimit = this.coa.victoryConditions?.timeLimit;
    if (coaTimeLimit !== null && coaTimeLimit !== undefined && this.state.currentTime >= coaTimeLimit) {
      this.state.missionSuccess = false;
      this.state.endCondition = 'time_limit';
      this.analyzeTimeLimitFailure(coaTimeLimit, true);
      return true;
    }

    // Safety valve - prevent infinite simulation (no explicit time limit)
    // Analyze WHY the mission stalled and set a more specific end condition
    if (this.state.currentTime >= SimulationEngine.MAX_SIMULATION_TIME) {
      this.state.missionSuccess = false;
      this.state.endCondition = this.determineStallReason();
      this.analyzeTimeLimitFailure(SimulationEngine.MAX_SIMULATION_TIME, false);
      return true;
    }

    // Check for mission success using COA-specific victory conditions
    const victoryConditions = this.coa.victoryConditions;
    if (victoryConditions && victoryConditions.requiredObjectives.length > 0) {
      const capturedObjectives = victoryConditions.requiredObjectives.filter(
        nodeId => this.state.nodeControl.get(nodeId) === 'friendly'
      );

      // Check based on condition type
      const missionSuccess = victoryConditions.conditionType === 'all'
        ? capturedObjectives.length === victoryConditions.requiredObjectives.length
        : capturedObjectives.length > 0;

      if (missionSuccess) {
        this.state.missionSuccess = true;
        this.state.endCondition = 'objective_taken';
        const msg = victoryConditions.conditionType === 'all'
          ? `Mission success: All ${capturedObjectives.length} required objectives captured`
          : `Mission success: Required objective captured (${capturedObjectives.length}/${victoryConditions.requiredObjectives.length})`;
        this.logEvent('mission_success', msg);
        return true;
      }
    } else {
      // Fallback to legacy behavior: check isEndState nodes
      const endStateNodes = this.scenario.battlefield.nodes.filter(n => n.properties.isEndState);
      if (endStateNodes.length > 0) {
        const allCaptured = endStateNodes.every(n => this.state.nodeControl.get(n.id) === 'friendly');
        if (allCaptured) {
          this.state.missionSuccess = true;
          this.state.endCondition = 'objective_taken';
          this.logEvent('mission_success', 'Mission success: All objectives captured');
          return true;
        }
      }
    }

    // Check for force destruction
    // Note: awaiting_resupply units are still capable of completing mission once resupplied
    const activeFriendlies = Array.from(this.state.friendlyUnits.values()).filter(
      u => u.status !== 'destroyed' && u.status !== 'combat_ineffective'
    );
    if (activeFriendlies.length === 0 && this.state.friendlyUnits.size > 0) {
      this.state.missionSuccess = false;
      this.state.endCondition = 'force_destroyed';

      // Find the last destroyed unit to get failure location
      const destroyedUnits = Array.from(this.state.friendlyUnits.values()).filter(u => u.status === 'destroyed');
      if (destroyedUnits.length > 0) {
        const lastDestroyed = destroyedUnits[destroyedUnits.length - 1];
        this.recordFailureLocation(lastDestroyed, 'force_destroyed');
      }

      this.logEvent('mission_failure', 'Mission failed: Friendly force destroyed');
      return true;
    }

    // Realistic culmination check (ATP 4-90):
    // Only fail if units are truly stranded with no resupply possible
    // Units awaiting resupply or with emergency resupply en route can still complete mission
    const capableUnits = activeFriendlies.filter(u => {
      // Unit has supplies
      if (u.fuelLevel > 5 && u.ammoLevel > 5) return true;
      // Unit has emergency resupply coming
      if (u.emergencyResupplyTime !== undefined) return true;
      // Unit is awaiting resupply (not stranded)
      if (u.status === 'awaiting_resupply' && !u.isIsolated) return true;
      return false;
    });

    // Only fail if ALL units are truly incapable (stranded without resupply)
    const strandedUnits = activeFriendlies.filter(u =>
      (u.fuelLevel <= 0 || u.ammoLevel <= 0) &&
      u.isIsolated &&
      u.emergencyResupplyTime === undefined
    );

    if (capableUnits.length === 0 && strandedUnits.length > 0) {
      this.state.missionSuccess = false;
      this.state.endCondition = 'culmination';

      // Find the unit that caused culmination (lowest fuel/ammo)
      const exhaustedUnit = strandedUnits.reduce((lowest, unit) => {
        const score = unit.fuelLevel + unit.ammoLevel;
        const lowestScore = lowest.fuelLevel + lowest.ammoLevel;
        return score < lowestScore ? unit : lowest;
      });

      const cause: FailureCauseType = exhaustedUnit.fuelLevel <= 0 ? 'fuel_exhaustion' : 'ammo_exhaustion';
      this.recordFailureLocation(exhaustedUnit, cause);

      this.logEvent('mission_failure', 'Mission failed: Force culminated (stranded without resupply)');
      return true;
    }

    return false;
  }

  /**
   * Record the location and cause of mission failure
   */
  private recordFailureLocation(unit: UnitState, cause: FailureCauseType): void {
    this.state.failureLocation = {
      nodeId: unit.currentNodeId,
      nodeName: this.getNodeName(unit.currentNodeId),
      cause,
      unitId: unit.id,
      unitName: unit.name,
      timeOfFailure: this.state.currentTime,
    };
  }

  /**
   * Analyze why mission failed and log detailed failure info
   * @param timeLimit - The time at which the mission ended
   * @param isExplicitTimeLimit - true if this was a user-set COA time limit, false if safety valve
   */
  private analyzeTimeLimitFailure(timeLimit: number, isExplicitTimeLimit: boolean): void {
    const victoryConditions = this.coa.victoryConditions;
    const friendlyUnits = Array.from(this.state.friendlyUnits.values()).filter(
      u => u.status !== 'destroyed' && u.status !== 'combat_ineffective'
    );

    // Find uncaptured objectives
    const uncapturedObjectives: string[] = [];
    if (victoryConditions && victoryConditions.requiredObjectives.length > 0) {
      for (const nodeId of victoryConditions.requiredObjectives) {
        if (this.state.nodeControl.get(nodeId) !== 'friendly') {
          uncapturedObjectives.push(nodeId);
        }
      }
    }

    // Analyze what's blocking each unit
    const blockingFactors: string[] = [];
    let furthestUnit: UnitState | null = null;
    let furthestProgress = -1;
    let engagedCount = 0;
    let awaitingResupplyCount = 0;

    for (const unit of friendlyUnits) {
      const assignment = this.coa.unitAssignments.find(a => a.unitId === unit.id);
      if (!assignment) continue;

      // Calculate progress through route
      const totalSegments = assignment.route.length;
      const completedSegments = unit.routeSegmentIndex || 0;
      const progress = totalSegments > 0 ? (completedSegments + unit.movementProgress) / totalSegments : 0;

      if (progress > furthestProgress) {
        furthestProgress = progress;
        furthestUnit = unit;
      }

      // Identify what's blocking this unit
      if (unit.status === 'engaged') {
        engagedCount++;
        const enemies = this.getEnemiesAtNode(unit.currentNodeId);
        const enemyStrength = enemies.reduce((sum, e) => sum + e.strength, 0);
        blockingFactors.push(`${unit.name} stuck in combat at ${this.getNodeName(unit.currentNodeId)} (enemy strength: ${enemyStrength.toFixed(0)}%)`);
      } else if (unit.status === 'awaiting_resupply') {
        awaitingResupplyCount++;
        blockingFactors.push(`${unit.name} immobilized awaiting resupply at ${this.getNodeName(unit.currentNodeId)}`);
      } else if (unit.fuelLevel < 20) {
        blockingFactors.push(`${unit.name} low fuel (${unit.fuelLevel.toFixed(0)}%) at ${this.getNodeName(unit.currentNodeId)}`);
      } else if (unit.ammoLevel < 20) {
        blockingFactors.push(`${unit.name} low ammo (${unit.ammoLevel.toFixed(0)}%) at ${this.getNodeName(unit.currentNodeId)}`);
      } else if (unit.strength < 50) {
        blockingFactors.push(`${unit.name} weakened (${unit.strength.toFixed(0)}% strength) at ${this.getNodeName(unit.currentNodeId)}`);
      }
    }

    // Record failure location at furthest unit position or first uncaptured objective
    // Use more specific cause based on end condition
    const failureCause: FailureCauseType = this.state.endCondition === 'prolonged_engagement'
      ? 'excessive_casualties'
      : this.state.endCondition === 'logistics_failure'
        ? 'fuel_exhaustion'
        : 'time_exceeded';

    if (furthestUnit) {
      this.recordFailureLocation(furthestUnit, failureCause);
    } else if (uncapturedObjectives.length > 0) {
      // No friendly units active, record at first uncaptured objective
      const objId = uncapturedObjectives[0];
      this.state.failureLocation = {
        nodeId: objId,
        nodeName: this.getNodeName(objId),
        cause: failureCause,
        unitId: '',
        unitName: 'N/A',
        timeOfFailure: this.state.currentTime,
      };
    }

    // Build detailed failure message based on actual cause
    const capturedCount = victoryConditions
      ? victoryConditions.requiredObjectives.length - uncapturedObjectives.length
      : 0;
    const totalRequired = victoryConditions?.requiredObjectives.length || 0;

    let detailMsg: string;
    if (isExplicitTimeLimit) {
      detailMsg = `Time limit (${timeLimit}hrs) exceeded. `;
    } else {
      // More specific message based on end condition
      switch (this.state.endCondition) {
        case 'prolonged_engagement':
          detailMsg = `Mission stalled due to prolonged combat (${engagedCount} units engaged after ${timeLimit.toFixed(0)}hrs). `;
          break;
        case 'logistics_failure':
          detailMsg = `Mission failed due to logistics - ${awaitingResupplyCount} units stranded awaiting resupply. `;
          break;
        default:
          detailMsg = `Mission stalled after ${timeLimit.toFixed(0)}hrs - unable to reach objectives. `;
      }
    }
    detailMsg += `Objectives: ${capturedCount}/${totalRequired} captured. `;

    if (uncapturedObjectives.length > 0) {
      const objNames = uncapturedObjectives.map(id => this.getNodeName(id)).join(', ');
      detailMsg += `Uncaptured: ${objNames}. `;
    }

    if (blockingFactors.length > 0) {
      detailMsg += `Blocking factors: ${blockingFactors.slice(0, 3).join('; ')}`;
      if (blockingFactors.length > 3) {
        detailMsg += ` (+${blockingFactors.length - 3} more)`;
      }
    }

    this.logEvent('mission_failure', detailMsg);

    // Log individual unit status for debugging
    for (const unit of friendlyUnits) {
      const assignment = this.coa.unitAssignments.find(a => a.unitId === unit.id);
      const totalSegments = assignment?.route.length || 0;
      const completedSegments = unit.routeSegmentIndex || 0;

      this.logEvent(
        'friction_event',
        `[TIME LIMIT] ${unit.name}: at ${this.getNodeName(unit.currentNodeId)}, ` +
        `status=${unit.status}, route ${completedSegments}/${totalSegments}, ` +
        `str=${unit.strength.toFixed(0)}%, fuel=${unit.fuelLevel.toFixed(0)}%, ammo=${unit.ammoLevel.toFixed(0)}%`,
        [unit.id],
        unit.currentNodeId
      );
    }
  }

  // ============================================================
  // HELPERS
  // ============================================================

  private logEvent(
    type: SimulationEventType,
    description: string,
    involvedUnits?: string[],
    nodeId?: string
  ): void {
    this.state.events.push({
      time: this.state.currentTime,
      type,
      description,
      involvedUnits,
      nodeId,
      impact: this.getEventImpact(type),
    });
  }

  private getEventImpact(type: SimulationEventType): string {
    switch (type) {
      case 'mission_success': return 'Mission accomplished';
      case 'mission_failure': return 'Mission failed';
      case 'unit_destroyed': return 'Critical loss';
      case 'objective_captured': return 'Key milestone';
      case 'engagement_start': return 'Combat initiated';
      case 'engagement_resolved': return 'Combat resolved';
      case 'friction_event': return 'Minor setback';
      default: return 'Routine';
    }
  }

  private getNodeName(nodeId: string): string {
    return this.nodes.get(nodeId)?.name || nodeId;
  }

  private getFriendliesAtNode(nodeId: string): UnitState[] {
    return Array.from(this.state.friendlyUnits.values()).filter(
      u => u.currentNodeId === nodeId && u.status !== 'destroyed'
    );
  }

  private getEnemiesAtNode(nodeId: string): UnitState[] {
    return Array.from(this.state.enemyUnits.values()).filter(
      u => u.currentNodeId === nodeId && u.status !== 'destroyed'
    );
  }

  private getMovementCategory(unitType: string): 'armor' | 'mechanized' | 'light' | 'wheeled' {
    switch (unitType) {
      case 'armor': return 'armor';
      case 'mechanized_infantry': return 'mechanized';
      case 'light_infantry': return 'light';
      case 'cavalry':
      case 'artillery':
      case 'engineer':
      case 'logistics':
      default: return 'wheeled';
    }
  }

  private echelonToStrength(echelon: Echelon): number {
    switch (echelon) {
      case 'team': return 20;
      case 'squad': return 30;
      case 'platoon': return 50;
      case 'company': return 70;
      case 'battalion': return 90;
      case 'brigade': return 100;
      default: return 50;
    }
  }

  private strengthToEchelon(strength: number): Echelon {
    if (strength >= 90) return 'battalion';
    if (strength >= 70) return 'company';
    if (strength >= 50) return 'platoon';
    if (strength >= 30) return 'squad';
    return 'team';
  }

  private buildOutcome(): SimulationOutcome {
    const friendlyLosses = this.calculateFriendlyLosses();
    const enemyLosses = this.calculateEnemyLosses();
    const nodesControlled = Array.from(this.state.nodeControl.entries())
      .filter(([_, control]) => control === 'friendly')
      .map(([id, _]) => id);

    // Use COA victory conditions if available, otherwise fallback to isEndState
    const victoryConditions = this.coa.victoryConditions;
    let objectiveTaken: boolean;
    if (victoryConditions && victoryConditions.requiredObjectives.length > 0) {
      const capturedObjectives = victoryConditions.requiredObjectives.filter(
        nodeId => this.state.nodeControl.get(nodeId) === 'friendly'
      );
      objectiveTaken = victoryConditions.conditionType === 'all'
        ? capturedObjectives.length === victoryConditions.requiredObjectives.length
        : capturedObjectives.length > 0;
    } else {
      // Fallback to legacy behavior
      const endStateNodes = this.scenario.battlefield.nodes.filter(n => n.properties.isEndState);
      objectiveTaken = endStateNodes.length > 0 &&
        endStateNodes.every(n => this.state.nodeControl.get(n.id) === 'friendly');
    }

    return {
      success: this.state.missionSuccess || false,
      endTime: this.state.currentTime,
      endCondition: this.state.endCondition || 'stalled', // Default to 'stalled' instead of 'time_limit' when no explicit limit set
      failureCause: this.state.missionSuccess === false ? this.analyzeFailureCause() : undefined,
      finalState: {
        friendlyLosses,
        enemyLosses,
        nodesControlled,
        objectiveTaken,
      },
    };
  }

  private calculateFriendlyLosses(): number {
    let totalInitial = 0;
    let totalCurrent = 0;
    for (const [_, unit] of this.state.friendlyUnits) {
      totalInitial += 100;
      totalCurrent += unit.strength;
    }
    return totalInitial > 0 ? ((totalInitial - totalCurrent) / totalInitial) * 100 : 0;
  }

  private calculateEnemyLosses(): number {
    let totalInitial = 0;
    let totalCurrent = 0;
    for (const [_, unit] of this.state.enemyUnits) {
      totalInitial += 100;
      totalCurrent += unit.strength;
    }
    return totalInitial > 0 ? ((totalInitial - totalCurrent) / totalInitial) * 100 : 0;
  }

  private analyzeFailureCause(): SimulationOutcome['failureCause'] {
    const criticalEvents = this.state.events.filter(e =>
      e.type === 'unit_destroyed' || e.type === 'friction_event' || e.type === 'fuel_critical' || e.type === 'ammo_critical'
    );

    let primary = 'Unknown cause';
    const contributingFactors: string[] = [];

    switch (this.state.endCondition) {
      case 'force_destroyed':
        primary = 'Friendly force destroyed in combat';
        break;
      case 'time_limit':
        primary = 'Failed to achieve objectives within time limit';
        // Add specific time limit context
        if (this.state.failureLocation) {
          contributingFactors.push(`Stalled at ${this.state.failureLocation.nodeName}`);
        }
        break;
      case 'prolonged_engagement':
        primary = 'Mission stalled due to prolonged combat engagements';
        if (this.state.failureLocation) {
          contributingFactors.push(`Combat ongoing at ${this.state.failureLocation.nodeName}`);
        }
        break;
      case 'logistics_failure':
        primary = 'Mission failed - units stranded awaiting resupply';
        break;
      case 'stalled':
        primary = 'Mission stalled - unable to reach objectives';
        if (this.state.failureLocation) {
          contributingFactors.push(`Furthest advance: ${this.state.failureLocation.nodeName}`);
        }
        break;
      case 'culmination':
        primary = 'Force ran out of supplies before completing mission';
        break;
    }

    // Analyze contributing factors
    const destroyedUnits = criticalEvents.filter(e => e.type === 'unit_destroyed');
    if (destroyedUnits.length > 0) {
      contributingFactors.push(`${destroyedUnits.length} units destroyed`);
    }

    const frictionEvents = criticalEvents.filter(e => e.type === 'friction_event');
    if (frictionEvents.length > 2) {
      contributingFactors.push(`High friction (${frictionEvents.length} events)`);
    }

    // Check for fuel/ammo issues
    const fuelEvents = criticalEvents.filter(e => e.type === 'fuel_critical');
    if (fuelEvents.length > 0) {
      contributingFactors.push(`Fuel critical ${fuelEvents.length} times`);
    }

    const ammoEvents = criticalEvents.filter(e => e.type === 'ammo_critical');
    if (ammoEvents.length > 0) {
      contributingFactors.push(`Ammo critical ${ammoEvents.length} times`);
    }

    // Count engagements to detect "stuck in combat" pattern
    const engagementStarts = this.state.events.filter(e => e.type === 'engagement_start');
    const engagementResolved = this.state.events.filter(e => e.type === 'engagement_resolved');
    if (engagementStarts.length > engagementResolved.length) {
      const ongoingEngagements = engagementStarts.length - engagementResolved.length;
      contributingFactors.push(`${ongoingEngagements} engagement(s) unresolved at end`);
    }

    // Check if bridges were a factor
    for (const [nodeId, intact] of this.state.bridgeIntact) {
      if (!intact) {
        const node = this.nodes.get(nodeId);
        contributingFactors.push(`Bridge destroyed at ${node?.name || nodeId}`);
      }
    }

    // For time limit failures, analyze uncaptured objectives
    if (this.state.endCondition === 'time_limit') {
      const victoryConditions = this.coa.victoryConditions;
      if (victoryConditions && victoryConditions.requiredObjectives.length > 0) {
        const uncaptured = victoryConditions.requiredObjectives.filter(
          nodeId => this.state.nodeControl.get(nodeId) !== 'friendly'
        );
        if (uncaptured.length > 0) {
          const names = uncaptured.map(id => this.getNodeName(id)).join(', ');
          contributingFactors.push(`Uncaptured: ${names}`);
        }
      }
    }

    return {
      primary,
      contributingFactors,
      criticalEvent: criticalEvents[criticalEvents.length - 1],
    };
  }

  /**
   * Build success analysis data when the mission succeeds
   * Captures details about what went right for later aggregation
   */
  private buildSuccessAnalysis(): SuccessAnalysis | undefined {
    if (!this.state.missionSuccess) {
      return undefined;
    }

    // Build route information for each unit
    const routesTaken: SuccessAnalysis['routesTaken'] = [];
    for (const [unitId, unit] of this.state.friendlyUnits) {
      const path = this.state.unitPaths[unitId] || [];
      if (path.length > 0) {
        const routeDescription = path.map(nodeId => this.getNodeName(nodeId)).join(' → ');
        routesTaken.push({
          unitId,
          unitName: unit.name,
          route: path,
          routeDescription,
          totalTime: this.state.currentTime,
          contactsAvoided: this.state.enemiesAvoided,
          contactsEngaged: this.state.enemiesEngaged,
        });
      }
    }

    // Build combat engagement records
    const combatEngagements: SuccessAnalysis['combatEngagements'] = this.state.combatEngagements.map(eng => ({
      nodeId: eng.nodeId,
      nodeName: eng.nodeName,
      enemyStrength: eng.enemyStrength,
      friendlyLosses: eng.friendlyLossesInEngagement,
      enemyDestroyed: eng.enemyDestroyed,
      duration: eng.duration,
      outcome: eng.enemyDestroyed ? 'enemy_destroyed' as const : 'victory' as const,
    }));

    // Calculate timing breakdown
    let totalCombatTime = 0;
    let totalConsolidationTime = 0;
    let totalWaitTime = 0;
    let totalResupplyEvents = 0;
    let avgFinalFuel = 0;
    let avgFinalAmmo = 0;
    let unitCount = 0;

    for (const [_, unit] of this.state.friendlyUnits) {
      totalCombatTime += unit.timeTracking.totalCombatTime;
      totalConsolidationTime += unit.timeTracking.totalConsolidationTime;
      totalWaitTime += unit.timeTracking.totalResupplyWaitTime;
      totalResupplyEvents += unit.timeTracking.resupplyRequestCount;
      avgFinalFuel += unit.fuelLevel;
      avgFinalAmmo += unit.ammoLevel;
      unitCount++;
    }

    if (unitCount > 0) {
      avgFinalFuel /= unitCount;
      avgFinalAmmo /= unitCount;
    }

    const movementTime = this.state.currentTime - totalCombatTime - totalConsolidationTime - totalWaitTime;

    // Identify favorable conditions
    const favorableConditions: SuccessAnalysis['favorableConditions'] = [];

    // Weather was clear
    if (this.state.weather === 'clear') {
      favorableConditions.push({
        type: 'weather_clear',
        description: 'Weather remained clear throughout',
        probability: this.scenario.environmentConfig.weather.conditions.clear || 0.4,
      });
    }

    // Bridges intact
    for (const [nodeId, intact] of this.state.bridgeIntact) {
      if (intact) {
        const node = this.nodes.get(nodeId);
        if (node?.type === 'crossing_site' && node.properties.destructible) {
          favorableConditions.push({
            type: 'bridge_intact',
            description: `Bridge at ${node.name} was intact`,
            probability: node.properties.intactProbability ?? 0.8,
          });
        }
      }
    }

    // Enemies avoided (low presence probability helped)
    if (this.state.enemiesAvoided > 0) {
      favorableConditions.push({
        type: 'enemy_absent',
        description: `${this.state.enemiesAvoided} enemy unit(s) not present`,
        probability: 0.5, // Average estimate
      });
    }

    // Low friction
    const frictionEvents = this.state.events.filter(e => e.type === 'friction_event').length;
    if (frictionEvents <= 1) {
      favorableConditions.push({
        type: 'low_friction',
        description: frictionEvents === 0 ? 'No friction events occurred' : 'Minimal friction (1 event)',
        probability: 0.3, // Low friction is less common
      });
    }

    return {
      routesTaken,
      combatEngagements,
      timing: {
        totalTime: this.state.currentTime,
        movementTime: Math.max(0, movementTime),
        combatTime: totalCombatTime,
        consolidationTime: totalConsolidationTime,
        waitTime: totalWaitTime,
      },
      resources: {
        finalFuelLevel: avgFinalFuel,
        finalAmmoLevel: avgFinalAmmo,
        resupplyEvents: totalResupplyEvents,
      },
      favorableConditions,
    };
  }
}

// ============================================================
// MONTE CARLO RUNNER
// ============================================================

export interface SimulationProgress {
  current: number;
  total: number;
  currentRun?: SimulationRun;
}

export async function runMonteCarloSimulation(
  scenario: Scenario,
  coa: COA,
  config: SimulationConfig,
  onProgress?: (progress: SimulationProgress) => void
): Promise<AnalysisResults> {
  const runs: SimulationRun[] = [];
  const baseSeed = config.randomSeed || Date.now();

  for (let i = 0; i < config.iterations; i++) {
    const engine = new SimulationEngine(scenario, coa, config, baseSeed + i);
    const run = engine.run();
    run.runNumber = i + 1;
    runs.push(run);

    if (onProgress) {
      onProgress({ current: i + 1, total: config.iterations, currentRun: run });
    }

    // Yield to UI every 10 iterations
    if (i % 10 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  return analyzeResults(coa.id, runs);
}

function analyzeResults(coaId: string, runs: SimulationRun[]): AnalysisResults {
  const successfulRuns = runs.filter(r => r.outcome.success);
  const failedRuns = runs.filter(r => !r.outcome.success);

  const successRate = successfulRuns.length / runs.length;

  const avgCompletionTime = successfulRuns.length > 0
    ? successfulRuns.reduce((sum, r) => sum + r.outcome.endTime, 0) / successfulRuns.length
    : 0;

  const avgFriendlyLosses = runs.reduce((sum, r) => sum + r.outcome.finalState.friendlyLosses, 0) / runs.length;

  // Analyze failure modes
  const failureModes = analyzeFailureModes(failedRuns);

  // Sensitivity analysis
  const sensitivities = analyzeSensitivities(runs);

  // Generate insights
  const insights = generateInsights(runs, successRate, failureModes, sensitivities);

  // Calculate comparison metrics
  const completionTimes = successfulRuns.map(r => r.outcome.endTime);
  const losses = runs.map(r => r.outcome.finalState.friendlyLosses);

  // Analyze failure locations
  const { nodeFailures, edgeFailures, failureHeatmap } = analyzeFailureLocations(failedRuns, runs.length);

  // Analyze success factors
  const successAggregation = analyzeSuccessFactors(runs, successfulRuns, failedRuns);

  return {
    coaId,
    iterations: runs.length,
    successRate,
    avgCompletionTime,
    avgFriendlyLosses,
    failureModes,
    sensitivities,
    insights,
    comparisonMetrics: {
      robustness: successRate,
      ceiling: completionTimes.length > 0 ? Math.min(...completionTimes) : 0,
      floor: completionTimes.length > 0 ? Math.max(...completionTimes) : 0,
      variance: calculateVariance(losses),
    },
    nodeFailures,
    edgeFailures,
    failureHeatmap,
    successAggregation,
  };
}

/**
 * Analyze failure locations from failed runs
 */
function analyzeFailureLocations(
  failedRuns: SimulationRun[],
  totalRuns: number
): {
  nodeFailures: NodeFailureData[];
  edgeFailures: EdgeFailureData[];
  failureHeatmap: Record<string, number>;
} {
  const nodeFailureCounts: Record<string, NodeFailureData> = {};
  const edgeFailureCounts: Record<string, EdgeFailureData & { times: number[] }> = {};

  for (const run of failedRuns) {
    if (!run.failureLocation) continue;

    const { nodeId, nodeName, cause, unitId } = run.failureLocation;

    // Aggregate by node
    if (!nodeFailureCounts[nodeId]) {
      nodeFailureCounts[nodeId] = {
        nodeId,
        nodeName,
        nodeType: 'unknown', // Will be set from scenario context if available
        totalFailures: 0,
        failureRate: 0,
        byType: { casualties: 0, fuel: 0, ammo: 0, time: 0, destroyed: 0, blocked: 0 },
      };
    }

    nodeFailureCounts[nodeId].totalFailures++;

    // Increment by failure type
    switch (cause) {
      case 'excessive_casualties':
      case 'unit_destroyed':
      case 'force_destroyed':
        nodeFailureCounts[nodeId].byType.casualties++;
        break;
      case 'fuel_exhaustion':
        nodeFailureCounts[nodeId].byType.fuel++;
        break;
      case 'ammo_exhaustion':
        nodeFailureCounts[nodeId].byType.ammo++;
        break;
      case 'time_exceeded':
        nodeFailureCounts[nodeId].byType.time++;
        break;
      case 'route_blocked':
        nodeFailureCounts[nodeId].byType.blocked++;
        break;
      case 'culmination':
        // Could be fuel or ammo, count as fuel for simplicity
        nodeFailureCounts[nodeId].byType.fuel++;
        break;
    }

    // Analyze edge failures (where unit was traveling when failure occurred)
    const unitPath = run.unitPaths?.[unitId];
    if (unitPath && unitPath.length >= 2) {
      const fromNode = unitPath[unitPath.length - 2];
      const toNode = unitPath[unitPath.length - 1];
      const edgeId = `${fromNode}->${toNode}`;

      if (!edgeFailureCounts[edgeId]) {
        edgeFailureCounts[edgeId] = {
          edgeId,
          fromNode,
          toNode,
          fromNodeName: fromNode, // Will be updated if node names available
          toNodeName: toNode,
          totalFailures: 0,
          failureRate: 0,
          avgTimeToFailure: 0,
          times: [],
        };
      }

      edgeFailureCounts[edgeId].totalFailures++;
      edgeFailureCounts[edgeId].times.push(run.failureLocation.timeOfFailure);
    }
  }

  // Calculate failure rates
  Object.values(nodeFailureCounts).forEach(node => {
    node.failureRate = node.totalFailures / totalRuns;
  });

  Object.values(edgeFailureCounts).forEach(edge => {
    edge.failureRate = edge.totalFailures / totalRuns;
    edge.avgTimeToFailure = edge.times.length > 0
      ? edge.times.reduce((a, b) => a + b, 0) / edge.times.length
      : 0;
  });

  // Create heatmap data
  const failureHeatmap: Record<string, number> = {};
  Object.entries(nodeFailureCounts).forEach(([nodeId, data]) => {
    failureHeatmap[nodeId] = data.failureRate;
  });

  // Sort by total failures
  const nodeFailures = Object.values(nodeFailureCounts)
    .sort((a, b) => b.totalFailures - a.totalFailures);

  const edgeFailures: EdgeFailureData[] = Object.values(edgeFailureCounts)
    .map(({ times: _times, ...edge }) => edge)
    .sort((a, b) => b.totalFailures - a.totalFailures);

  return { nodeFailures, edgeFailures, failureHeatmap };
}

function analyzeFailureModes(failedRuns: SimulationRun[]): FailureMode[] {
  const modeMap = new Map<string, { count: number; times: number[]; variables: Set<string> }>();

  for (const run of failedRuns) {
    const cause = run.outcome.failureCause?.primary || 'Unknown';

    if (!modeMap.has(cause)) {
      modeMap.set(cause, { count: 0, times: [], variables: new Set() });
    }

    const mode = modeMap.get(cause)!;
    mode.count++;
    mode.times.push(run.outcome.endTime);

    // Track associated variables
    for (const [nodeId, intact] of Object.entries(run.initialConditions.bridgeIntact)) {
      if (!intact) mode.variables.add(`bridge_destroyed_${nodeId}`);
    }
  }

  return Array.from(modeMap.entries()).map(([description, data]) => ({
    description,
    frequency: data.count / Math.max(1, failedRuns.length),
    avgTimeToFailure: data.times.reduce((a, b) => a + b, 0) / data.times.length,
    associatedVariables: Array.from(data.variables),
  })).sort((a, b) => b.frequency - a.frequency);
}

function analyzeSensitivities(runs: SimulationRun[]): SensitivityResult[] {
  const sensitivities: SensitivityResult[] = [];

  // Analyze bridge intact sensitivity
  const bridgeNodes = new Set<string>();
  for (const run of runs) {
    for (const nodeId of Object.keys(run.initialConditions.bridgeIntact)) {
      bridgeNodes.add(nodeId);
    }
  }

  for (const nodeId of bridgeNodes) {
    const withBridge = runs.filter(r => r.initialConditions.bridgeIntact[nodeId]);
    const withoutBridge = runs.filter(r => !r.initialConditions.bridgeIntact[nodeId]);

    if (withBridge.length > 0 && withoutBridge.length > 0) {
      const successWithBridge = withBridge.filter(r => r.outcome.success).length / withBridge.length;
      const successWithoutBridge = withoutBridge.filter(r => r.outcome.success).length / withoutBridge.length;
      const impact = successWithBridge - successWithoutBridge;

      sensitivities.push({
        variable: `bridge_intact_${nodeId}`,
        successRateWhenTrue: successWithBridge,
        successRateWhenFalse: successWithoutBridge,
        impact,
        criticality: Math.abs(impact) > 0.3 ? 'critical' : Math.abs(impact) > 0.2 ? 'high' : Math.abs(impact) > 0.1 ? 'medium' : 'low',
      });
    }
  }

  return sensitivities.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));
}

function generateInsights(
  runs: SimulationRun[],
  successRate: number,
  failureModes: FailureMode[],
  sensitivities: SensitivityResult[]
): string[] {
  const insights: string[] = [];

  // Success rate insight
  if (successRate >= 0.8) {
    insights.push(`High confidence COA with ${(successRate * 100).toFixed(0)}% success rate`);
  } else if (successRate >= 0.5) {
    insights.push(`Moderate risk COA with ${(successRate * 100).toFixed(0)}% success rate - consider mitigation measures`);
  } else {
    insights.push(`High risk COA with only ${(successRate * 100).toFixed(0)}% success rate - significant revision recommended`);
  }

  // Top failure mode insight
  if (failureModes.length > 0 && failureModes[0].frequency > 0.3) {
    insights.push(`Primary failure mode: ${failureModes[0].description} (${(failureModes[0].frequency * 100).toFixed(0)}% of failures)`);
  }

  // Analyze time/stall-related failures specifically with detailed breakdown
  // Includes: time_limit (explicit), prolonged_engagement, logistics_failure, stalled
  const timeRelatedConditions = ['time_limit', 'prolonged_engagement', 'logistics_failure', 'stalled'];
  const timeRelatedFailures = runs.filter(r =>
    !r.outcome.success && timeRelatedConditions.includes(r.outcome.endCondition)
  );
  if (timeRelatedFailures.length > runs.length * 0.1) {
    const failureRate = (timeRelatedFailures.length / runs.length * 100).toFixed(0);

    // Count by specific type for better insight
    const byType = {
      time_limit: timeRelatedFailures.filter(r => r.outcome.endCondition === 'time_limit').length,
      prolonged_engagement: timeRelatedFailures.filter(r => r.outcome.endCondition === 'prolonged_engagement').length,
      logistics_failure: timeRelatedFailures.filter(r => r.outcome.endCondition === 'logistics_failure').length,
      stalled: timeRelatedFailures.filter(r => r.outcome.endCondition === 'stalled').length,
    };

    // Generate header based on primary failure type
    if (byType.time_limit > 0 && byType.time_limit >= timeRelatedFailures.length * 0.5) {
      insights.push(`⏱️ TIME ANALYSIS: ${failureRate}% of runs exceeded time limit`);
    } else if (byType.prolonged_engagement > 0 && byType.prolonged_engagement >= timeRelatedFailures.length * 0.3) {
      insights.push(`⚔️ COMBAT STALL: ${failureRate}% of runs stalled due to prolonged engagements`);
    } else if (byType.logistics_failure > 0 && byType.logistics_failure >= timeRelatedFailures.length * 0.3) {
      insights.push(`📦 LOGISTICS FAILURE: ${failureRate}% of runs failed waiting for resupply`);
    } else {
      insights.push(`🛑 MISSION STALLED: ${failureRate}% of runs could not reach objectives`);
    }

    // Detailed time breakdown from unitTimeTracking
    const timeBreakdown = analyzeTimeBreakdown(timeRelatedFailures);
    if (timeBreakdown) {
      if (timeBreakdown.avgCombatTime > 0) {
        const combatPct = (timeBreakdown.avgCombatTime / timeBreakdown.avgTotalTime * 100).toFixed(0);
        insights.push(`  → Combat time: avg ${timeBreakdown.avgCombatTime.toFixed(1)}h (${combatPct}% of mission time) across ${timeBreakdown.avgEngagements.toFixed(1)} engagements`);
      }
      if (timeBreakdown.avgResupplyWaitTime > 0) {
        const resupplyPct = (timeBreakdown.avgResupplyWaitTime / timeBreakdown.avgTotalTime * 100).toFixed(0);
        insights.push(`  → Resupply delays: avg ${timeBreakdown.avgResupplyWaitTime.toFixed(1)}h (${resupplyPct}% of mission time) - ${timeBreakdown.avgResupplyRequests.toFixed(1)} requests/run`);
      }
      if (timeBreakdown.avgConsolidationTime > 0) {
        const consolidationPct = (timeBreakdown.avgConsolidationTime / timeBreakdown.avgTotalTime * 100).toFixed(0);
        insights.push(`  → Consolidation: avg ${timeBreakdown.avgConsolidationTime.toFixed(1)}h (${consolidationPct}% of mission time)`);
      }

      // Identify primary time sink
      if (timeBreakdown.avgCombatTime > timeBreakdown.avgResupplyWaitTime && timeBreakdown.avgCombatTime > timeBreakdown.avgConsolidationTime) {
        if (timeBreakdown.avgEngagements > 2) {
          insights.push(`  ⚠️ Primary bottleneck: Multiple engagements (${timeBreakdown.avgEngagements.toFixed(1)} avg) - consider bypassing or additional fire support`);
        } else {
          insights.push(`  ⚠️ Primary bottleneck: Prolonged combat - enemy stronger than expected or insufficient combat power`);
        }
      } else if (timeBreakdown.avgResupplyWaitTime > timeBreakdown.avgCombatTime) {
        insights.push(`  ⚠️ Primary bottleneck: Logistics delays - plan forward resupply points or reduce route distance`);
      }
    }

    // Analyze where failures occurred
    const failureLocations = new Map<string, number>();
    for (const run of timeRelatedFailures) {
      if (run.failureLocation?.nodeName) {
        const count = failureLocations.get(run.failureLocation.nodeName) || 0;
        failureLocations.set(run.failureLocation.nodeName, count + 1);
      }
    }

    if (failureLocations.size > 0) {
      const topLocation = Array.from(failureLocations.entries())
        .sort((a, b) => b[1] - a[1])[0];
      const locationRate = (topLocation[1] / timeRelatedFailures.length * 100).toFixed(0);
      insights.push(`  → Stall point: ${topLocation[0]} (${locationRate}% of failures)`);
    }

    // Analyze unit status at failure
    const statusBreakdown = analyzeFailureStatus(timeRelatedFailures);
    if (statusBreakdown.engaged > 0.3) {
      insights.push(`  → ${(statusBreakdown.engaged * 100).toFixed(0)}% of units stuck in combat when mission ended`);
    }
    if (statusBreakdown.awaitingResupply > 0.2) {
      insights.push(`  → ${(statusBreakdown.awaitingResupply * 100).toFixed(0)}% of units waiting for resupply when time expired`);
    }
  }

  // Critical sensitivities
  const criticalSensitivities = sensitivities.filter(s => s.criticality === 'critical');
  if (criticalSensitivities.length > 0) {
    insights.push(`Critical dependency: ${criticalSensitivities[0].variable.replace(/_/g, ' ')} significantly impacts success`);
  }

  // Time analysis
  const successfulRuns = runs.filter(r => r.outcome.success);
  if (successfulRuns.length > 0) {
    const times = successfulRuns.map(r => r.outcome.endTime);
    const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
    const variance = calculateVariance(times);
    if (variance > avgTime * 0.3) {
      insights.push(`High timing variance - execution time is unpredictable`);
    }

    // Check if successful runs are cutting it close to typical time limits
    const maxSuccessTime = Math.max(...times);
    const minSuccessTime = Math.min(...times);
    if (maxSuccessTime > avgTime * 1.5) {
      insights.push(`Some successful runs took ${maxSuccessTime.toFixed(1)}h (${(maxSuccessTime/minSuccessTime).toFixed(1)}x slowest) - tight margin on time-critical missions`);
    }
  }

  return insights;
}

/**
 * Analyze time breakdown from failed runs using unitTimeTracking data
 */
function analyzeTimeBreakdown(failedRuns: SimulationRun[]): {
  avgCombatTime: number;
  avgResupplyWaitTime: number;
  avgConsolidationTime: number;
  avgEngagements: number;
  avgResupplyRequests: number;
  avgTotalTime: number;
} | null {
  if (failedRuns.length === 0) return null;

  let totalCombatTime = 0;
  let totalResupplyWaitTime = 0;
  let totalConsolidationTime = 0;
  let totalEngagements = 0;
  let totalResupplyRequests = 0;
  let totalMissionTime = 0;
  let runCount = 0;

  for (const run of failedRuns) {
    if (!run.unitTimeTracking) continue;

    totalMissionTime += run.outcome.endTime;
    runCount++;

    for (const unitTracking of Object.values(run.unitTimeTracking)) {
      totalCombatTime += unitTracking.totalCombatTime;
      totalResupplyWaitTime += unitTracking.totalResupplyWaitTime;
      totalConsolidationTime += unitTracking.totalConsolidationTime;
      totalEngagements += unitTracking.engagementCount;
      totalResupplyRequests += unitTracking.resupplyRequestCount;
    }
  }

  if (runCount === 0) return null;

  return {
    avgCombatTime: totalCombatTime / runCount,
    avgResupplyWaitTime: totalResupplyWaitTime / runCount,
    avgConsolidationTime: totalConsolidationTime / runCount,
    avgEngagements: totalEngagements / runCount,
    avgResupplyRequests: totalResupplyRequests / runCount,
    avgTotalTime: totalMissionTime / runCount,
  };
}

/**
 * Analyze unit status at the time of failure from event logs
 */
function analyzeFailureStatus(failedRuns: SimulationRun[]): {
  engaged: number;
  awaitingResupply: number;
  moving: number;
  other: number;
} {
  let engagedCount = 0;
  let awaitingResupplyCount = 0;
  let movingCount = 0;
  let otherCount = 0;
  let totalUnits = 0;

  for (const run of failedRuns) {
    // Look at the last events to determine unit status
    const lastEvents = run.eventLog.slice(-20); // Last 20 events

    // Check for engagement status from events
    const engagementStarts = lastEvents.filter(e => e.type === 'engagement_start').length;
    const engagementResolved = lastEvents.filter(e => e.type === 'engagement_resolved').length;
    const awaitingResupply = lastEvents.filter(e => e.type === 'awaiting_resupply').length;

    // Check TIME LIMIT friction events for detailed status
    const timeLimitEvents = run.eventLog.filter(e =>
      e.type === 'friction_event' && e.description.includes('[TIME LIMIT]')
    );

    for (const event of timeLimitEvents) {
      totalUnits++;
      if (event.description.includes('status=engaged')) {
        engagedCount++;
      } else if (event.description.includes('status=awaiting_resupply')) {
        awaitingResupplyCount++;
      } else if (event.description.includes('status=moving')) {
        movingCount++;
      } else {
        otherCount++;
      }
    }

    // If no TIME LIMIT events, estimate from regular events
    if (timeLimitEvents.length === 0) {
      totalUnits++;
      if (engagementStarts > engagementResolved) {
        engagedCount++;
      } else if (awaitingResupply > 0) {
        awaitingResupplyCount++;
      } else {
        otherCount++;
      }
    }
  }

  if (totalUnits === 0) {
    return { engaged: 0, awaitingResupply: 0, moving: 0, other: 1 };
  }

  return {
    engaged: engagedCount / totalUnits,
    awaitingResupply: awaitingResupplyCount / totalUnits,
    moving: movingCount / totalUnits,
    other: otherCount / totalUnits,
  };
}

function calculateVariance(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
  return Math.sqrt(squaredDiffs.reduce((a, b) => a + b, 0) / values.length);
}

// ============================================================
// SUCCESS ANALYSIS
// ============================================================

/**
 * Analyze what factors correlated with successful runs
 */
function analyzeSuccessFactors(
  allRuns: SimulationRun[],
  successfulRuns: SimulationRun[],
  failedRuns: SimulationRun[]
): SuccessAggregation | undefined {
  if (successfulRuns.length === 0) {
    return undefined;
  }

  const totalSuccesses = successfulRuns.length;
  const successRate = totalSuccesses / allRuns.length;

  // Time distribution for successful runs
  const successTimes = successfulRuns.map(r => r.outcome.endTime);
  const avgCompletionTime = successTimes.reduce((a, b) => a + b, 0) / successTimes.length;
  const minCompletionTime = Math.min(...successTimes);
  const maxCompletionTime = Math.max(...successTimes);
  const completionTimeStdDev = calculateVariance(successTimes);

  // Casualty distribution for successes
  const successLosses = successfulRuns.map(r => r.outcome.finalState.friendlyLosses);
  const avgLossesOnSuccess = successLosses.reduce((a, b) => a + b, 0) / successLosses.length;
  const minLossesOnSuccess = Math.min(...successLosses);
  const maxLossesOnSuccess = Math.max(...successLosses);

  // Calculate success correlations
  const successCorrelations = calculateSuccessCorrelations(allRuns, successfulRuns, failedRuns);

  // Analyze route performance
  const routeSuccessRates = analyzeRoutePerformance(allRuns);

  // Analyze node performance
  const nodePerformance = analyzeNodePerformance(allRuns, successfulRuns);

  // Calculate luck factors
  const luckFactors = calculateLuckFactors(successfulRuns, failedRuns);

  // Generate success insights
  const successInsights = generateSuccessInsights(
    successRate,
    avgCompletionTime,
    completionTimeStdDev,
    avgLossesOnSuccess,
    successCorrelations,
    luckFactors
  );

  return {
    totalSuccesses,
    successRate,
    avgCompletionTime,
    minCompletionTime,
    maxCompletionTime,
    completionTimeStdDev,
    avgLossesOnSuccess,
    minLossesOnSuccess,
    maxLossesOnSuccess,
    successCorrelations,
    routeSuccessRates,
    nodePerformance,
    successInsights,
    luckFactors,
  };
}

/**
 * Calculate correlations between various factors and mission success
 */
function calculateSuccessCorrelations(
  allRuns: SimulationRun[],
  successfulRuns: SimulationRun[],
  failedRuns: SimulationRun[]
): SuccessCorrelation[] {
  const factors: Array<{
    key: string;
    displayName: string;
    check: (r: SimulationRun) => boolean;
  }> = [
    {
      key: 'weather_clear',
      displayName: 'Clear Weather',
      check: (r) => r.initialConditions.weather === 'clear',
    },
    {
      key: 'weather_not_storm',
      displayName: 'No Storm',
      check: (r) => r.initialConditions.weather !== 'storm',
    },
    {
      key: 'low_friction',
      displayName: 'Low Friction Events',
      check: (r) => r.eventLog.filter(e => e.type === 'friction_event').length <= 1,
    },
    {
      key: 'few_engagements',
      displayName: 'Few Combat Engagements',
      check: (r) => r.eventLog.filter(e => e.type === 'engagement_start').length <= 2,
    },
    {
      key: 'no_resupply_needed',
      displayName: 'No Resupply Needed',
      check: (r) => !r.eventLog.some(e => e.type === 'awaiting_resupply' || e.type === 'emergency_resupply'),
    },
  ];

  // Add bridge-specific factors
  const bridgeNodes = new Set<string>();
  for (const run of allRuns) {
    for (const nodeId of Object.keys(run.initialConditions.bridgeIntact)) {
      bridgeNodes.add(nodeId);
    }
  }

  for (const nodeId of bridgeNodes) {
    factors.push({
      key: `bridge_intact_${nodeId}`,
      displayName: `Bridge ${nodeId} Intact`,
      check: (r) => r.initialConditions.bridgeIntact[nodeId] === true,
    });
  }

  const correlations: SuccessCorrelation[] = [];

  for (const factor of factors) {
    const successesWithFactor = successfulRuns.filter(factor.check).length;
    const failuresWithFactor = failedRuns.filter(factor.check).length;

    const presenceInSuccesses = successfulRuns.length > 0
      ? (successesWithFactor / successfulRuns.length) * 100
      : 0;
    const presenceInFailures = failedRuns.length > 0
      ? (failuresWithFactor / failedRuns.length) * 100
      : 0;

    const correlationStrength = presenceInSuccesses - presenceInFailures;

    let interpretation: SuccessCorrelation['interpretation'];
    if (correlationStrength > 20) interpretation = 'STRONGLY_FAVORS_SUCCESS';
    else if (correlationStrength > 10) interpretation = 'favors_success';
    else if (correlationStrength < -20) interpretation = 'STRONGLY_FAVORS_FAILURE';
    else if (correlationStrength < -10) interpretation = 'favors_failure';
    else interpretation = 'neutral';

    correlations.push({
      factor: factor.key,
      factorDisplayName: factor.displayName,
      presenceInSuccesses,
      presenceInFailures,
      correlationStrength,
      interpretation,
    });
  }

  // Sort by absolute correlation strength
  return correlations.sort((a, b) => Math.abs(b.correlationStrength) - Math.abs(a.correlationStrength));
}

/**
 * Analyze which routes were most successful
 */
function analyzeRoutePerformance(allRuns: SimulationRun[]): SuccessAggregation['routeSuccessRates'] {
  const routeStats = new Map<string, {
    timesUsed: number;
    successes: number;
    failures: number;
    successTimes: number[];
    successLosses: number[];
    description: string;
  }>();

  for (const run of allRuns) {
    // Create a route key from the first unit's path (main effort typically)
    const unitPaths = Object.values(run.unitPaths);
    if (unitPaths.length === 0) continue;

    const mainPath = unitPaths[0];
    if (mainPath.length < 2) continue;

    const routeKey = mainPath.join('->');
    const routeDescription = mainPath.join(' → ');

    if (!routeStats.has(routeKey)) {
      routeStats.set(routeKey, {
        timesUsed: 0,
        successes: 0,
        failures: 0,
        successTimes: [],
        successLosses: [],
        description: routeDescription,
      });
    }

    const stats = routeStats.get(routeKey)!;
    stats.timesUsed++;

    if (run.outcome.success) {
      stats.successes++;
      stats.successTimes.push(run.outcome.endTime);
      stats.successLosses.push(run.outcome.finalState.friendlyLosses);
    } else {
      stats.failures++;
    }
  }

  // Convert to array and calculate rates
  const results: SuccessAggregation['routeSuccessRates'] = [];
  for (const [routeKey, stats] of routeStats) {
    if (stats.timesUsed < 2) continue; // Skip routes used only once

    const avgTimeWhenSuccessful = stats.successTimes.length > 0
      ? stats.successTimes.reduce((a, b) => a + b, 0) / stats.successTimes.length
      : 0;
    const avgLossesWhenSuccessful = stats.successLosses.length > 0
      ? stats.successLosses.reduce((a, b) => a + b, 0) / stats.successLosses.length
      : 0;

    results.push({
      routeDescription: stats.description,
      routeKey,
      timesUsed: stats.timesUsed,
      successesViaRoute: stats.successes,
      failuresViaRoute: stats.failures,
      successRate: (stats.successes / stats.timesUsed) * 100,
      avgTimeWhenSuccessful,
      avgLossesWhenSuccessful,
    });
  }

  // Sort by success rate (descending)
  return results.sort((a, b) => b.successRate - a.successRate);
}

/**
 * Analyze performance at each node
 */
function analyzeNodePerformance(
  allRuns: SimulationRun[],
  _successfulRuns: SimulationRun[]
): SuccessAggregation['nodePerformance'] {
  const nodeStats = new Map<string, {
    timesReached: number;
    reachedInSuccesses: number;
    totalTimeToReach: number;
    totalLossesAtReach: number;
    enemyPresentCount: number;
  }>();

  // Track node visits
  for (const run of allRuns) {
    const nodesVisited = new Set<string>();

    for (const path of Object.values(run.unitPaths)) {
      for (const nodeId of path) {
        if (nodesVisited.has(nodeId)) continue;
        nodesVisited.add(nodeId);

        if (!nodeStats.has(nodeId)) {
          nodeStats.set(nodeId, {
            timesReached: 0,
            reachedInSuccesses: 0,
            totalTimeToReach: 0,
            totalLossesAtReach: 0,
            enemyPresentCount: 0,
          });
        }

        const stats = nodeStats.get(nodeId)!;
        stats.timesReached++;

        if (run.outcome.success) {
          stats.reachedInSuccesses++;
        }

        // Check if enemy was present at this node
        const engagementAtNode = run.eventLog.find(
          e => e.type === 'engagement_start' && e.nodeId === nodeId
        );
        if (engagementAtNode) {
          stats.enemyPresentCount++;
        }
      }
    }
  }

  // Convert to results
  const results: SuccessAggregation['nodePerformance'] = [];
  for (const [nodeId, stats] of nodeStats) {
    if (stats.timesReached < 3) continue; // Skip rarely visited nodes

    results.push({
      nodeId,
      nodeName: nodeId, // Would need scenario context to get actual name
      timesReached: stats.timesReached,
      avgTimeToReach: stats.totalTimeToReach / stats.timesReached,
      avgLossesAtNode: stats.totalLossesAtReach / stats.timesReached,
      enemyPresentRate: (stats.enemyPresentCount / stats.timesReached) * 100,
      successRateAfterReaching: (stats.reachedInSuccesses / stats.timesReached) * 100,
    });
  }

  // Sort by success rate after reaching (descending)
  return results.sort((a, b) => b.successRateAfterReaching - a.successRateAfterReaching);
}

/**
 * Identify low-probability events that occurred more often in successes (luck factors)
 */
function calculateLuckFactors(
  successfulRuns: SimulationRun[],
  failedRuns: SimulationRun[]
): SuccessAggregation['luckFactors'] {
  const factors: SuccessAggregation['luckFactors'] = [];

  // Enemy absence luck (low presence probability enemies that weren't there)
  const enemyAbsenceInSuccesses = successfulRuns.filter(r => {
    // Check if any expected enemy was absent (would need more data to fully implement)
    const engagementCount = r.eventLog.filter(e => e.type === 'engagement_start').length;
    return engagementCount === 0;
  }).length;

  const enemyAbsenceInFailures = failedRuns.filter(r => {
    const engagementCount = r.eventLog.filter(e => e.type === 'engagement_start').length;
    return engagementCount === 0;
  }).length;

  if (successfulRuns.length > 0 && failedRuns.length > 0) {
    const successNoContact = (enemyAbsenceInSuccesses / successfulRuns.length) * 100;
    const failureNoContact = (enemyAbsenceInFailures / failedRuns.length) * 100;

    if (successNoContact > failureNoContact + 10) {
      factors.push({
        factor: 'no_enemy_contact',
        description: 'No enemy contact encountered',
        baseProbability: 0.3, // Estimate
        occurrenceRateInSuccesses: successNoContact,
        occurrenceRateInFailures: failureNoContact,
        luckContribution: successNoContact - failureNoContact,
      });
    }
  }

  // Low friction luck
  const lowFrictionInSuccesses = successfulRuns.filter(r =>
    r.eventLog.filter(e => e.type === 'friction_event').length === 0
  ).length;

  const lowFrictionInFailures = failedRuns.filter(r =>
    r.eventLog.filter(e => e.type === 'friction_event').length === 0
  ).length;

  if (successfulRuns.length > 0 && failedRuns.length > 0) {
    const successNoFriction = (lowFrictionInSuccesses / successfulRuns.length) * 100;
    const failureNoFriction = (lowFrictionInFailures / failedRuns.length) * 100;

    if (successNoFriction > failureNoFriction + 5) {
      factors.push({
        factor: 'no_friction',
        description: 'No friction events occurred',
        baseProbability: 0.25,
        occurrenceRateInSuccesses: successNoFriction,
        occurrenceRateInFailures: failureNoFriction,
        luckContribution: successNoFriction - failureNoFriction,
      });
    }
  }

  // Sort by luck contribution
  return factors.sort((a, b) => b.luckContribution - a.luckContribution);
}

/**
 * Generate insights about what drives success
 */
function generateSuccessInsights(
  successRate: number,
  avgCompletionTime: number,
  completionTimeStdDev: number,
  avgLossesOnSuccess: number,
  correlations: SuccessCorrelation[],
  luckFactors: SuccessAggregation['luckFactors']
): string[] {
  const insights: string[] = [];

  // Time consistency insight
  if (completionTimeStdDev < avgCompletionTime * 0.2) {
    insights.push(`✅ Consistent execution: successful runs complete in ${avgCompletionTime.toFixed(1)}h ± ${completionTimeStdDev.toFixed(1)}h`);
  } else {
    insights.push(`⚠️ Variable execution: completion times range significantly (std dev: ${completionTimeStdDev.toFixed(1)}h)`);
  }

  // Casualty insight
  if (avgLossesOnSuccess < 20) {
    insights.push(`✅ Low-cost victories: average ${avgLossesOnSuccess.toFixed(0)}% losses when successful`);
  } else if (avgLossesOnSuccess > 40) {
    insights.push(`⚠️ Pyrrhic victories: even successes average ${avgLossesOnSuccess.toFixed(0)}% losses`);
  }

  // Key success factor insight
  const strongCorrelations = correlations.filter(c => c.interpretation === 'STRONGLY_FAVORS_SUCCESS');
  if (strongCorrelations.length > 0) {
    const topFactor = strongCorrelations[0];
    insights.push(`🎯 Key success factor: ${topFactor.factorDisplayName} (+${topFactor.correlationStrength.toFixed(0)}% correlation)`);
  }

  // Luck dependency insight
  const highLuckFactors = luckFactors.filter(f => f.luckContribution > 20);
  if (highLuckFactors.length > 0) {
    const factorNames = highLuckFactors.map(f => f.description.toLowerCase()).join(', ');
    insights.push(`🍀 Success often depends on: ${factorNames}`);
  }

  // Overall assessment
  if (successRate >= 0.8 && avgLossesOnSuccess < 30) {
    insights.push(`📊 Overall: Robust COA with high success rate and acceptable losses`);
  } else if (successRate >= 0.5 && strongCorrelations.length > 0) {
    insights.push(`📊 Overall: Viable COA but success depends heavily on ${strongCorrelations[0].factorDisplayName}`);
  } else if (successRate < 0.5) {
    insights.push(`📊 Overall: Success is uncertain - consider alternative approaches`);
  }

  return insights;
}
