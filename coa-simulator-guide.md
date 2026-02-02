# Monte Carlo COA Analysis Tool - Development Guide

## Executive Summary

**What we're building:** A simulation tool that allows military staff to input Courses of Action (COAs), run them through 1000+ Monte Carlo iterations against variable enemy/environmental conditions, and receive data-driven risk analysis to support commander decision-making.

**Target user:** BDE/DIV staff during MDMP (Military Decision Making Process)

**Core value proposition:** Turn intuition into data. Instead of one person wargaming one scenario, simulate thousands of variations and surface hidden risks.

---

## Part 1: Product Vision

### The Problem

| Current State | What's Broken |
|---------------|---------------|
| Staff generates 3-4 COAs | Usually biased toward S3's preference |
| 1-2 people wargame scenarios | Single point of failure for critical thinking |
| Risk matrix filled at 2am | Risks are afterthoughts, not discoveries |
| "We'll be at OBJ by 0600" | Nobody stress-tests the assumptions |
| Commander picks based on briefing quality | Not based on rigorous analysis |

### The Solution

A tool that:
1. Accepts structured COA input (nodes, routes, units, timelines)
2. Accepts enemy SITTEMP (locations, strengths, behaviors)
3. Runs N simulations with randomized variables
4. Outputs success rates, failure modes, and risk rankings
5. Compares COAs objectively

### Key Insight

The value isn't prediction accuracy—it's **forcing assumptions to be explicit** and **stress-testing them systematically**.

---

## Part 2: Technical Architecture

### High-Level System Design

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React)                         │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │ Map Editor  │  │ COA Builder │  │ Results Dashboard       │ │
│  │ - Nodes     │  │ - Units     │  │ - Success rates         │ │
│  │ - Edges     │  │ - Routes    │  │ - Failure mode charts   │ │
│  │ - Terrain   │  │ - Phases    │  │ - COA comparison        │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      BACKEND (Node.js/Python)                   │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │ API Layer   │  │ Simulation  │  │ Analysis Engine         │ │
│  │ - REST/WS   │  │ Engine      │  │ - Aggregation           │ │
│  │ - Validate  │  │ - State mgmt│  │ - Correlation           │ │
│  │             │  │ - Events    │  │ - Visualization data    │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     DATA LAYER (SQLite/JSON)                    │
├─────────────────────────────────────────────────────────────────┤
│  - Unit templates library                                       │
│  - Saved scenarios                                              │
│  - Simulation results                                           │
└─────────────────────────────────────────────────────────────────┘
```

### Tech Stack (All Free/Open Source)

| Component | Technology | Rationale |
|-----------|------------|-----------|
| Frontend | React + TypeScript | Industry standard, good tooling |
| UI Components | shadcn/ui + Tailwind | Fast development, professional look |
| Map/Canvas | Konva.js or React Flow | Node-based editors, drag-drop |
| Backend | Node.js (TypeScript) | Same language as frontend |
| Simulation | TypeScript (runs in worker threads) | Parallelizable, fast enough |
| Database | SQLite (better-sqlite3) | No server needed, works offline |
| Charts | Recharts or Chart.js | React-native, good defaults |
| Desktop | Electron or Tauri | Offline-capable for TOC use |
| Export | pptxgenjs | Direct PowerPoint export |

### Directory Structure

```
coa-simulator/
├── package.json
├── tsconfig.json
├── README.md
│
├── src/
│   ├── main/                      # Electron main process
│   │   └── index.ts
│   │
│   ├── renderer/                  # React frontend
│   │   ├── App.tsx
│   │   ├── index.tsx
│   │   │
│   │   ├── components/
│   │   │   ├── MapEditor/
│   │   │   │   ├── MapCanvas.tsx      # Main canvas with nodes/edges
│   │   │   │   ├── NodePalette.tsx    # Draggable node types
│   │   │   │   ├── NodeProperties.tsx # Edit selected node
│   │   │   │   └── EdgeProperties.tsx
│   │   │   │
│   │   │   ├── COABuilder/
│   │   │   │   ├── COAPanel.tsx       # COA list and management
│   │   │   │   ├── PhaseEditor.tsx    # Define phases
│   │   │   │   ├── UnitAssignment.tsx # Assign units to routes
│   │   │   │   └── AssumptionTagger.tsx
│   │   │   │
│   │   │   ├── EnemyBuilder/
│   │   │   │   ├── EnemyPanel.tsx
│   │   │   │   ├── EnemyPlacement.tsx
│   │   │   │   └── BehaviorConfig.tsx
│   │   │   │
│   │   │   ├── Simulation/
│   │   │   │   ├── SimulationControls.tsx
│   │   │   │   ├── ProgressIndicator.tsx
│   │   │   │   └── SimulationConfig.tsx
│   │   │   │
│   │   │   ├── Results/
│   │   │   │   ├── ResultsDashboard.tsx
│   │   │   │   ├── SuccessRateCard.tsx
│   │   │   │   ├── FailureModeChart.tsx
│   │   │   │   ├── COAComparison.tsx
│   │   │   │   ├── TimelineHeatmap.tsx
│   │   │   │   └── ExportButton.tsx
│   │   │   │
│   │   │   └── common/
│   │   │       ├── UnitIcon.tsx
│   │   │       ├── Button.tsx
│   │   │       └── Modal.tsx
│   │   │
│   │   ├── hooks/
│   │   │   ├── useScenario.ts     # Scenario state management
│   │   │   ├── useSimulation.ts   # Simulation control
│   │   │   └── useResults.ts      # Results data
│   │   │
│   │   ├── store/
│   │   │   ├── index.ts           # Zustand store setup
│   │   │   ├── scenarioSlice.ts
│   │   │   ├── simulationSlice.ts
│   │   │   └── resultsSlice.ts
│   │   │
│   │   └── utils/
│   │       ├── export.ts          # PPTX export
│   │       └── validation.ts
│   │
│   ├── simulation/                # Simulation engine (runs in worker)
│   │   ├── engine.ts              # Main simulation loop
│   │   ├── state.ts               # Simulation state management
│   │   ├── events.ts              # Event system
│   │   ├── combat.ts              # Engagement resolution
│   │   ├── movement.ts            # Unit movement
│   │   ├── logistics.ts           # Fuel/ammo consumption
│   │   ├── worker.ts              # Web worker entry point
│   │   └── types.ts               # Simulation types
│   │
│   ├── data/
│   │   ├── unitTemplates.ts       # Predefined unit types
│   │   ├── terrainTypes.ts        # Terrain modifiers
│   │   ├── eventTemplates.ts      # Random events
│   │   └── defaultAssumptions.ts  # Common assumptions library
│   │
│   └── shared/
│       └── types.ts               # Shared TypeScript types
│
├── database/
│   └── schema.sql                 # SQLite schema
│
└── docs/
    └── data-sources.md            # Where planning factors come from
```

---

## Part 3: Data Models

### Core Types (src/shared/types.ts)

```typescript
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
  
  // Graph representation
  nodes: BattlefieldNode[];
  edges: BattlefieldEdge[];
}

export interface BattlefieldNode {
  id: string;
  type: NodeType;
  name: string;           // "NAI 3001", "OBJ LION", "PL KAREN"
  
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
  | 'nai'                 // Named Area of Interest
  | 'key_terrain'
  | 'crossing_site'       // Bridge, ford, etc.
  | 'assembly_area'
  | 'supply_point';

export type TerrainType =
  | 'unrestricted'        // Open terrain, fast movement
  | 'restricted'          // Slow movement (urban, forest)
  | 'severely_restricted' // Very slow (mountains, swamp)
  | 'impassable';

export interface NodeProperties {
  // For crossing sites
  crossingType?: 'bridge' | 'ford' | 'assault_crossing';
  crossingCapacity?: number;        // Units per hour
  destructible?: boolean;
  intactProbability?: number;       // 0-1, used in simulation
  
  // For supply points
  fuelAvailable?: number;           // Gallons
  ammoAvailable?: number;           // Abstract units
  
  // For objectives
  isEndState?: boolean;             // Taking this = mission success
  
  // Defensive value
  defensiveModifier?: number;       // Multiplier for defenders (1.0 = none, 1.5 = +50%)
}

export interface BattlefieldEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  
  // Route properties
  name?: string;                    // "ROUTE BLUE"
  distance: number;                 // Kilometers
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
  | 'highway'             // Fast, predictable
  | 'improved_road'       // Good speed
  | 'unimproved_road'     // Slower
  | 'trail'               // Slow, limited vehicles
  | 'cross_country';      // Slowest, most flexible


// ============================================================
// UNITS
// ============================================================

export interface Unit {
  id: string;
  name: string;                     // "1-87 IN", "A/1-64 AR"
  templateId: string;               // References UnitTemplate
  side: 'friendly' | 'enemy';
  
  // Current state (changes during simulation)
  currentNodeId: string;
  status: UnitStatus;
  
  // Resources
  fuelLevel: number;                // Percentage 0-100
  ammoLevel: number;                // Percentage 0-100
  strength: number;                 // Percentage 0-100 (personnel/vehicles)
  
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
  name: string;                     // "Armor Company (M1A2)"
  echelon: Echelon;
  type: UnitType;
  
  // Base combat stats
  combatPower: number;              // Abstract 0-100
  
  // Movement
  speedRoad: number;                // km/hr
  speedCrossCountry: number;        // km/hr
  speedRestricted: number;          // km/hr
  
  // Logistics
  fuelCapacityHours: number;        // Hours of movement at cruise
  fuelConsumptionMoving: number;    // Gallons per hour
  fuelConsumptionStationary: number;
  ammoLoadEngagements: number;      // Number of fights before resupply needed
  
  // Effectiveness modifiers
  vsArmor: number;                  // Multiplier vs armor (1.0 = neutral)
  vsInfantry: number;
  vsFortified: number;
  
  // Resilience
  defensiveBonus: number;           // When defending (1.0 = none)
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
  presenceProbability: number;      // 0-1
  
  // Strength estimate range
  strengthEstimate: {
    min: Echelon;                   // "At least a platoon"
    likely: Echelon;                // "Probably a company"
    max: Echelon;                   // "Could be a battalion"
    confidence: number;             // 0-1
  };
  
  // Behavior
  behavior: EnemyBehavior;
}

export type EnemyPosture = 
  | 'defend'
  | 'delay'
  | 'attack'
  | 'withdraw';

export type EnemyBehavior =
  | 'static'              // Stays in place
  | 'defend_then_withdraw'
  | 'counterattack'
  | 'reinforce_adjacent'  // Moves to support nearby units
  | 'ambush';             // Hidden until triggered

export interface ReinforcementConfig {
  enabled: boolean;
  sourceNodeId?: string;
  triggerCondition: 'time' | 'friendly_contact' | 'objective_threatened';
  triggerValue?: number;            // Hours if time-based
  reinforcementStrength: Echelon;
}


// ============================================================
// COURSE OF ACTION (COA)
// ============================================================

export interface COA {
  id: string;
  name: string;                     // "COA 1: Northern Approach"
  description: string;
  
  // Phases
  phases: Phase[];
  
  // Unit assignments
  unitAssignments: UnitAssignment[];
  
  // Explicit assumptions (for tracking)
  assumptions: Assumption[];
  
  // Decision points
  decisionPoints: DecisionPoint[];
}

export interface Phase {
  id: string;
  name: string;                     // "Phase 1: Movement to Contact"
  order: number;
  
  // Timing
  plannedStartTime: number;         // Hours from H-hour
  plannedDuration: number;          // Hours
  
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
  startTime: number;                // Hours from H-hour
}

export interface RouteSegment {
  edgeId: string;
  action: 'move' | 'assault' | 'support_by_fire' | 'occupy' | 'bypass';
  
  // Optional: pause at destination
  holdTime?: number;                // Hours
}

export interface Assumption {
  id: string;
  category: AssumptionCategory;
  description: string;              // "Bridge at NAI 3002 is intact"
  confidence: number;               // 0-1
  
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
  triggerCondition: string;         // Human readable
  options: string[];                // What commander decides between
}


// ============================================================
// ENVIRONMENT / GLOBAL VARIABLES
// ============================================================

export interface EnvironmentConfig {
  weather: WeatherConfig;
  assetAvailability: AssetAvailability;
  frictionEvents: FrictionEventConfig;
}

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
    probability: number;            // If available, chance of getting it when requested
    weatherRestricted: boolean;     // Grounded in bad weather?
  };
  artillery: {
    available: boolean;
    ammoConstraint: number;         // Missions available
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
  eventsPerHour: number;            // Average random events per hour
  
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
  iterations: number;               // Default 1000
  randomSeed?: number;              // For reproducibility
  timeStepHours: number;            // Simulation granularity (0.5 = 30 min)
  maxSimulationHours: number;       // Stop condition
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
}

export interface SimulationEvent {
  time: number;                     // Hours from H-hour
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
  | 'mission_failure';

export interface SimulationOutcome {
  success: boolean;
  endTime: number;
  
  // Why it ended
  endCondition: 'objective_taken' | 'time_limit' | 'force_destroyed' | 'culmination';
  
  // If failed, what caused it
  failureCause?: FailureCause;
  
  // Final state
  finalState: {
    friendlyLosses: number;         // Percentage
    enemyLosses: number;
    nodesControlled: string[];
    objectiveTaken: boolean;
  };
}

export interface FailureCause {
  primary: string;                  // Main reason
  contributingFactors: string[];    // Other factors
  criticalEvent?: SimulationEvent;  // The event that sealed failure
}


// ============================================================
// ANALYSIS RESULTS
// ============================================================

export interface AnalysisResults {
  coaId: string;
  iterations: number;
  
  // Overall metrics
  successRate: number;              // 0-1
  avgCompletionTime: number;        // Hours (when successful)
  avgFriendlyLosses: number;        // Percentage
  
  // Failure analysis
  failureModes: FailureMode[];
  
  // Sensitivity analysis
  sensitivities: SensitivityResult[];
  
  // Key insights (auto-generated)
  insights: string[];
  
  // For comparison
  comparisonMetrics: {
    robustness: number;             // How often it succeeds under stress
    ceiling: number;                // Best-case performance
    floor: number;                  // Worst-case performance
    variance: number;               // How consistent
  };
}

export interface FailureMode {
  description: string;              // "Bridge destroyed at NAI 3002"
  frequency: number;                // 0-1, how often this caused failure
  avgTimeToFailure: number;         // When in timeline this typically happens
  associatedVariables: string[];    // What correlates with this failure
}

export interface SensitivityResult {
  variable: string;                 // "bridge_intact_NAI3002"
  successRateWhenTrue: number;
  successRateWhenFalse: number;
  impact: number;                   // Difference
  criticality: 'low' | 'medium' | 'high' | 'critical';
}
```

---

## Part 4: Unit Templates Library

### src/data/unitTemplates.ts

```typescript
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
    fuelConsumptionMoving: 800,      // ~56 gal/hr x 14 tanks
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
    
    fuelCapacityHours: 6,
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
    
    fuelCapacityHours: 8,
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
    
    speedRoad: 4,        // On foot
    speedCrossCountry: 3,
    speedRestricted: 2,
    
    fuelCapacityHours: 999,  // No vehicles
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
    
    fuelCapacityHours: 10,
    fuelConsumptionMoving: 500,
    fuelConsumptionStationary: 100,
    ammoLoadEngagements: 3,
    
    vsArmor: 0.7,
    vsInfantry: 1.0,
    vsFortified: 0.6,
    
    defensiveBonus: 1.1,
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
];

// Helper to get template by ID
export function getUnitTemplate(id: string): UnitTemplate | undefined {
  return UNIT_TEMPLATES.find(t => t.id === id);
}

// Get templates by type
export function getTemplatesByType(type: string): UnitTemplate[] {
  return UNIT_TEMPLATES.filter(t => t.type === type);
}

// Get templates by echelon
export function getTemplatesByEchelon(echelon: string): UnitTemplate[] {
  return UNIT_TEMPLATES.filter(t => t.echelon === echelon);
}
```

---

## Part 5: Simulation Engine

### src/simulation/engine.ts

```typescript
import { 
  Scenario, 
  COA, 
  SimulationConfig, 
  SimulationRun, 
  SimulationOutcome,
  SimulationEvent,
  Unit,
  BattlefieldNode,
  EnemyUnit,
  UnitStatus
} from '../shared/types';
import { getUnitTemplate } from '../data/unitTemplates';
import { resolveCombat, CombatResult } from './combat';
import { calculateMovementTime, moveUnit } from './movement';
import { consumeFuel, consumeAmmo, checkLogistics } from './logistics';
import { rollWeather, rollFrictionEvent, rollEnemyStrength, rollAssetAvailability } from './events';

// ============================================================
// MAIN SIMULATION LOOP
// ============================================================

export interface SimulationState {
  currentTime: number;              // Hours from H-hour
  weather: string;
  
  // Unit states (keyed by unit ID)
  units: Map<string, UnitState>;
  
  // Node control
  nodeControl: Map<string, 'friendly' | 'enemy' | 'neutral'>;
  
  // Rolled conditions (fixed at start)
  bridgeStatus: Map<string, boolean>;
  enemyStrengths: Map<string, string>;  // Unit ID -> actual echelon
  
  // Event log
  events: SimulationEvent[];
  
  // Status
  missionComplete: boolean;
  missionSuccess: boolean;
  failureReason?: string;
}

interface UnitState {
  unit: Unit;
  currentNodeId: string;
  status: UnitStatus;
  fuelLevel: number;
  ammoLevel: number;
  strength: number;
  
  // Movement tracking
  movingToNodeId?: string;
  arrivalTime?: number;
  
  // Route tracking
  currentRouteIndex: number;
}

export function runSimulation(
  scenario: Scenario,
  coa: COA,
  config: SimulationConfig,
  runNumber: number
): SimulationRun {
  // Initialize random seed for reproducibility
  const seed = config.randomSeed 
    ? config.randomSeed + runNumber 
    : Date.now() + runNumber;
  const rng = createRNG(seed);
  
  // Initialize state
  const state = initializeState(scenario, coa, rng);
  
  // Record initial conditions
  const initialConditions = {
    weather: state.weather,
    bridgeIntact: Object.fromEntries(state.bridgeStatus),
    enemyStrengths: Object.fromEntries(state.enemyStrengths),
    assetAvailability: {} // Rolled per-request during simulation
  };
  
  // Main loop
  while (!state.missionComplete && state.currentTime < config.maxSimulationHours) {
    simulateTimeStep(state, scenario, coa, config, rng);
    state.currentTime += config.timeStepHours;
  }
  
  // Determine outcome
  const outcome = determineOutcome(state, coa);
  
  return {
    runNumber,
    randomSeed: seed,
    initialConditions,
    eventLog: state.events,
    outcome
  };
}

function initializeState(
  scenario: Scenario,
  coa: COA,
  rng: () => number
): SimulationState {
  const state: SimulationState = {
    currentTime: 0,
    weather: rollWeather(scenario.environmentConfig.weather, rng),
    units: new Map(),
    nodeControl: new Map(),
    bridgeStatus: new Map(),
    enemyStrengths: new Map(),
    events: [],
    missionComplete: false,
    missionSuccess: false
  };
  
  // Initialize node control
  for (const node of scenario.battlefield.nodes) {
    state.nodeControl.set(node.id, node.controlledBy);
    
    // Roll bridge status for crossing sites
    if (node.type === 'crossing_site' && node.properties.destructible) {
      const intact = rng() < (node.properties.intactProbability ?? 0.8);
      state.bridgeStatus.set(node.id, intact);
      
      if (!intact) {
        state.events.push({
          time: 0,
          type: 'friction_event',
          description: `${node.name} is destroyed`,
          nodeId: node.id,
          impact: 'Crossing not available'
        });
      }
    }
  }
  
  // Initialize friendly units from COA assignments
  for (const assignment of coa.unitAssignments) {
    const unit = scenario.coas
      .flatMap(c => c.unitAssignments)
      .find(a => a.unitId === assignment.unitId);
    
    // Find the unit definition (would come from scenario)
    // For now, create from assignment
    const startNode = assignment.route[0]?.edgeId 
      ? getEdgeSource(scenario, assignment.route[0].edgeId)
      : null;
    
    if (startNode) {
      state.units.set(assignment.unitId, {
        unit: {
          id: assignment.unitId,
          name: assignment.unitId, // Would be populated from scenario
          templateId: 'us_mech_company', // Default, would come from scenario
          side: 'friendly',
          currentNodeId: startNode,
          status: 'ready',
          fuelLevel: 100,
          ammoLevel: 100,
          strength: 100
        },
        currentNodeId: startNode,
        status: 'ready',
        fuelLevel: 100,
        ammoLevel: 100,
        strength: 100,
        currentRouteIndex: 0
      });
    }
  }
  
  // Initialize enemy units with rolled strengths
  for (const enemyUnit of scenario.enemySituation.units) {
    // Roll if enemy is actually present
    if (rng() < enemyUnit.presenceProbability) {
      // Roll actual strength
      const actualStrength = rollEnemyStrength(enemyUnit.strengthEstimate, rng);
      state.enemyStrengths.set(enemyUnit.id, actualStrength);
      
      state.units.set(enemyUnit.id, {
        unit: {
          ...enemyUnit,
          status: 'ready',
          fuelLevel: 100,
          ammoLevel: 100,
          strength: 100
        },
        currentNodeId: enemyUnit.currentNodeId,
        status: 'ready',
        fuelLevel: 100,
        ammoLevel: 100,
        strength: 100,
        currentRouteIndex: 0
      });
    }
  }
  
  return state;
}

function simulateTimeStep(
  state: SimulationState,
  scenario: Scenario,
  coa: COA,
  config: SimulationConfig,
  rng: () => number
): void {
  // 1. Check for weather changes
  if (shouldWeatherChange(scenario.environmentConfig.weather, config.timeStepHours, rng)) {
    const newWeather = rollWeather(scenario.environmentConfig.weather, rng);
    if (newWeather !== state.weather) {
      state.weather = newWeather;
      state.events.push({
        time: state.currentTime,
        type: 'weather_change',
        description: `Weather changed to ${newWeather}`,
        impact: getWeatherImpact(newWeather)
      });
    }
  }
  
  // 2. Check for random friction events
  if (scenario.environmentConfig.frictionEvents.enabled) {
    const frictionEvent = rollFrictionEvent(
      scenario.environmentConfig.frictionEvents,
      config.timeStepHours,
      rng
    );
    if (frictionEvent) {
      applyFrictionEvent(state, frictionEvent, rng);
    }
  }
  
  // 3. Process unit actions
  for (const [unitId, unitState] of state.units) {
    if (unitState.unit.side !== 'friendly') continue;
    if (unitState.status === 'destroyed' || unitState.status === 'combat_ineffective') continue;
    
    // Get this unit's assignment
    const assignment = coa.unitAssignments.find(a => a.unitId === unitId);
    if (!assignment) continue;
    
    // Check if unit should start moving
    if (unitState.status === 'ready' && state.currentTime >= assignment.startTime) {
      startUnitMovement(state, unitState, assignment, scenario, coa);
    }
    
    // Process movement
    if (unitState.status === 'moving' && unitState.arrivalTime && state.currentTime >= unitState.arrivalTime) {
      completeMovement(state, unitState, scenario);
      
      // Check for enemy at this location
      const enemiesHere = getEnemiesAtNode(state, unitState.currentNodeId);
      if (enemiesHere.length > 0) {
        // Resolve combat
        for (const enemy of enemiesHere) {
          const combatResult = resolveCombat(unitState, enemy, state, rng);
          applyCombatResult(state, unitState, enemy, combatResult);
        }
      }
      
      // Continue to next route segment if able
      advanceRoute(state, unitState, assignment, scenario, coa);
    }
    
    // Consume logistics
    consumeFuel(unitState, config.timeStepHours, state.weather);
    
    // Check for logistics failures
    const logStatus = checkLogistics(unitState);
    if (logStatus.fuelCritical && !state.events.some(e => 
      e.type === 'fuel_critical' && e.involvedUnits?.includes(unitId)
    )) {
      state.events.push({
        time: state.currentTime,
        type: 'fuel_critical',
        description: `${unitState.unit.name} is BLACK on fuel`,
        involvedUnits: [unitId],
        impact: 'Unit cannot move'
      });
      unitState.status = 'combat_ineffective';
    }
  }
  
  // 4. Check victory conditions
  checkVictoryConditions(state, coa);
}

function checkVictoryConditions(state: SimulationState, coa: COA): void {
  // Check if all objectives are taken
  const objectives = coa.phases
    .flatMap(p => p.successCriteria)
    .filter(c => c.type === 'control_node' && c.targetNodeId);
  
  const allObjectivesTaken = objectives.every(obj => 
    state.nodeControl.get(obj.targetNodeId!) === 'friendly'
  );
  
  if (allObjectivesTaken) {
    state.missionComplete = true;
    state.missionSuccess = true;
    state.events.push({
      time: state.currentTime,
      type: 'mission_success',
      description: 'All objectives secured',
      impact: 'Mission complete'
    });
    return;
  }
  
  // Check if force is combat ineffective
  const friendlyUnits = Array.from(state.units.values())
    .filter(u => u.unit.side === 'friendly');
  const effectiveUnits = friendlyUnits.filter(u => 
    u.status !== 'destroyed' && u.status !== 'combat_ineffective'
  );
  
  if (effectiveUnits.length === 0) {
    state.missionComplete = true;
    state.missionSuccess = false;
    state.failureReason = 'All friendly forces combat ineffective or destroyed';
    state.events.push({
      time: state.currentTime,
      type: 'mission_failure',
      description: 'Friendly force culminated',
      impact: 'Cannot continue mission'
    });
  }
}

function determineOutcome(state: SimulationState, coa: COA): SimulationOutcome {
  const friendlyUnits = Array.from(state.units.values())
    .filter(u => u.unit.side === 'friendly');
  const enemyUnits = Array.from(state.units.values())
    .filter(u => u.unit.side === 'enemy');
  
  const friendlyLosses = friendlyUnits.length > 0
    ? friendlyUnits.reduce((sum, u) => sum + (100 - u.strength), 0) / friendlyUnits.length
    : 100;
  
  const enemyLosses = enemyUnits.length > 0
    ? enemyUnits.reduce((sum, u) => sum + (100 - u.strength), 0) / enemyUnits.length
    : 0;
  
  // Find objectives
  const objectiveNodes = coa.phases
    .flatMap(p => p.successCriteria)
    .filter(c => c.type === 'control_node')
    .map(c => c.targetNodeId!);
  
  const objectiveTaken = objectiveNodes.every(id => 
    state.nodeControl.get(id) === 'friendly'
  );
  
  let endCondition: SimulationOutcome['endCondition'];
  if (state.missionSuccess) {
    endCondition = 'objective_taken';
  } else if (state.failureReason?.includes('combat ineffective')) {
    endCondition = 'force_destroyed';
  } else if (state.failureReason?.includes('culminat')) {
    endCondition = 'culmination';
  } else {
    endCondition = 'time_limit';
  }
  
  return {
    success: state.missionSuccess,
    endTime: state.currentTime,
    endCondition,
    failureCause: state.missionSuccess ? undefined : {
      primary: state.failureReason || 'Unknown',
      contributingFactors: extractContributingFactors(state),
      criticalEvent: findCriticalEvent(state)
    },
    finalState: {
      friendlyLosses,
      enemyLosses,
      nodesControlled: Array.from(state.nodeControl.entries())
        .filter(([_, control]) => control === 'friendly')
        .map(([id, _]) => id),
      objectiveTaken
    }
  };
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function createRNG(seed: number): () => number {
  // Simple seeded RNG (Mulberry32)
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function getEdgeSource(scenario: Scenario, edgeId: string): string | null {
  const edge = scenario.battlefield.edges.find(e => e.id === edgeId);
  return edge?.sourceNodeId ?? null;
}

function getEnemiesAtNode(state: SimulationState, nodeId: string): UnitState[] {
  return Array.from(state.units.values())
    .filter(u => u.unit.side === 'enemy' && u.currentNodeId === nodeId);
}

function shouldWeatherChange(
  config: any, 
  timeStep: number, 
  rng: () => number
): boolean {
  const changeChance = timeStep / config.changeIntervalHours;
  return rng() < changeChance;
}

function getWeatherImpact(weather: string): string {
  const impacts: Record<string, string> = {
    clear: 'All assets available',
    overcast: 'ISR degraded',
    rain: 'Movement slowed, no CAS',
    fog: 'No air assets, navigation difficult',
    storm: 'All movement halted'
  };
  return impacts[weather] || 'Unknown';
}

function extractContributingFactors(state: SimulationState): string[] {
  const factors: string[] = [];
  
  // Check for bridge failures
  for (const [nodeId, intact] of state.bridgeStatus) {
    if (!intact) {
      factors.push(`Bridge destroyed at ${nodeId}`);
    }
  }
  
  // Check for fuel issues
  const fuelEvents = state.events.filter(e => e.type === 'fuel_critical');
  if (fuelEvents.length > 0) {
    factors.push('Fuel shortage affected operations');
  }
  
  // Check for weather impacts
  const weatherEvents = state.events.filter(e => e.type === 'weather_change');
  const badWeather = weatherEvents.filter(e => 
    e.description.includes('rain') || 
    e.description.includes('fog') || 
    e.description.includes('storm')
  );
  if (badWeather.length > 0) {
    factors.push('Adverse weather impacted operations');
  }
  
  return factors;
}

function findCriticalEvent(state: SimulationState): SimulationEvent | undefined {
  // Find the event that most likely caused failure
  const failureEvents = state.events.filter(e => 
    e.type === 'unit_destroyed' ||
    e.type === 'fuel_critical' ||
    e.type === 'mission_failure'
  );
  
  return failureEvents[0];
}

// Stub functions - implement these based on your needs
function startUnitMovement(state: SimulationState, unitState: UnitState, assignment: any, scenario: Scenario, coa: COA): void {
  // Implementation
}

function completeMovement(state: SimulationState, unitState: UnitState, scenario: Scenario): void {
  // Implementation
}

function advanceRoute(state: SimulationState, unitState: UnitState, assignment: any, scenario: Scenario, coa: COA): void {
  // Implementation
}

function applyFrictionEvent(state: SimulationState, event: any, rng: () => number): void {
  // Implementation
}

function applyCombatResult(state: SimulationState, attacker: UnitState, defender: UnitState, result: CombatResult): void {
  // Implementation
}
```

### src/simulation/combat.ts

```typescript
import { UnitState, SimulationState } from './engine';
import { getUnitTemplate } from '../data/unitTemplates';

export interface CombatResult {
  attackerWins: boolean;
  attackerDamage: number;      // Percentage strength loss
  defenderDamage: number;
  attackerAmmoUsed: number;    // Percentage of ammo expended
  defenderAmmoUsed: number;
  outcome: 'attacker_wins' | 'defender_wins' | 'stalemate';
  description: string;
}

/**
 * Resolve combat between two units
 * Uses a simple force ratio + modifiers + dice roll system
 */
export function resolveCombat(
  attacker: UnitState,
  defender: UnitState,
  state: SimulationState,
  rng: () => number
): CombatResult {
  const attackerTemplate = getUnitTemplate(attacker.unit.templateId);
  const defenderTemplate = getUnitTemplate(defender.unit.templateId);
  
  if (!attackerTemplate || !defenderTemplate) {
    throw new Error('Unit template not found');
  }
  
  // Calculate effective combat power
  let attackerPower = attackerTemplate.combatPower * (attacker.strength / 100);
  let defenderPower = defenderTemplate.combatPower * (defender.strength / 100);
  
  // Apply type modifiers (attacker effectiveness vs defender type)
  const typeModifier = getTypeModifier(attackerTemplate, defenderTemplate.type);
  attackerPower *= typeModifier;
  
  // Apply defensive bonus
  defenderPower *= defenderTemplate.defensiveBonus;
  
  // Apply terrain modifier
  const terrainModifier = getTerrainModifier(state, defender.currentNodeId);
  defenderPower *= terrainModifier;
  
  // Apply weather modifier
  const weatherModifier = getWeatherModifier(state.weather);
  attackerPower *= weatherModifier;
  
  // Calculate force ratio
  const forceRatio = attackerPower / Math.max(defenderPower, 1);
  
  // Roll for outcome
  const roll = rng();
  
  // Determine outcome based on force ratio and roll
  // Higher ratio = higher chance of attacker winning
  const attackerWinThreshold = calculateWinThreshold(forceRatio);
  const attackerWins = roll < attackerWinThreshold;
  
  // Calculate casualties
  // Winner takes fewer casualties, but both take some
  let attackerDamage: number;
  let defenderDamage: number;
  
  if (attackerWins) {
    // Attacker wins: defender takes heavy casualties, attacker light
    defenderDamage = 30 + (rng() * 40);  // 30-70%
    attackerDamage = 5 + (rng() * 15);   // 5-20%
  } else {
    // Defender wins: attacker takes heavy casualties
    attackerDamage = 25 + (rng() * 35);  // 25-60%
    defenderDamage = 10 + (rng() * 20);  // 10-30%
  }
  
  // Ammo consumption
  const attackerAmmoUsed = 20 + (rng() * 20);  // 20-40%
  const defenderAmmoUsed = 15 + (rng() * 15);  // 15-30%
  
  return {
    attackerWins,
    attackerDamage,
    defenderDamage,
    attackerAmmoUsed,
    defenderAmmoUsed,
    outcome: attackerWins ? 'attacker_wins' : 'defender_wins',
    description: generateCombatDescription(
      attacker.unit.name,
      defender.unit.name,
      attackerWins,
      attackerDamage,
      defenderDamage
    )
  };
}

function getTypeModifier(attacker: any, defenderType: string): number {
  switch (defenderType) {
    case 'armor':
      return attacker.vsArmor;
    case 'light_infantry':
    case 'mechanized_infantry':
      return attacker.vsInfantry;
    default:
      return 1.0;
  }
}

function getTerrainModifier(state: SimulationState, nodeId: string): number {
  // Would look up terrain type from node
  // For now, return default
  return 1.3;  // Assume some defensive terrain advantage
}

function getWeatherModifier(weather: string): number {
  const modifiers: Record<string, number> = {
    clear: 1.0,
    overcast: 0.95,
    rain: 0.8,
    fog: 0.7,
    storm: 0.5
  };
  return modifiers[weather] || 1.0;
}

function calculateWinThreshold(forceRatio: number): number {
  // Maps force ratio to probability of attacker winning
  // 1:1 = 50%, 2:1 = 70%, 3:1 = 85%, etc.
  if (forceRatio <= 0.5) return 0.2;
  if (forceRatio <= 1.0) return 0.35 + (forceRatio - 0.5) * 0.3;
  if (forceRatio <= 2.0) return 0.5 + (forceRatio - 1.0) * 0.2;
  if (forceRatio <= 3.0) return 0.7 + (forceRatio - 2.0) * 0.15;
  return Math.min(0.95, 0.85 + (forceRatio - 3.0) * 0.05);
}

function generateCombatDescription(
  attackerName: string,
  defenderName: string,
  attackerWins: boolean,
  attackerDamage: number,
  defenderDamage: number
): string {
  if (attackerWins) {
    return `${attackerName} defeated ${defenderName}. ` +
           `Attacker: ${attackerDamage.toFixed(0)}% casualties. ` +
           `Defender: ${defenderDamage.toFixed(0)}% casualties.`;
  } else {
    return `${defenderName} repulsed ${attackerName}. ` +
           `Attacker: ${attackerDamage.toFixed(0)}% casualties. ` +
           `Defender: ${defenderDamage.toFixed(0)}% casualties.`;
  }
}
```

---

## Part 6: Analysis Engine

### src/simulation/analysis.ts

```typescript
import { 
  SimulationRun, 
  AnalysisResults, 
  FailureMode, 
  SensitivityResult 
} from '../shared/types';

/**
 * Analyze results from multiple simulation runs
 */
export function analyzeResults(
  coaId: string,
  runs: SimulationRun[]
): AnalysisResults {
  const successfulRuns = runs.filter(r => r.outcome.success);
  const failedRuns = runs.filter(r => !r.outcome.success);
  
  const successRate = successfulRuns.length / runs.length;
  
  const avgCompletionTime = successfulRuns.length > 0
    ? successfulRuns.reduce((sum, r) => sum + r.outcome.endTime, 0) / successfulRuns.length
    : 0;
  
  const avgFriendlyLosses = runs.reduce(
    (sum, r) => sum + r.outcome.finalState.friendlyLosses, 0
  ) / runs.length;
  
  // Analyze failure modes
  const failureModes = analyzeFailureModes(failedRuns);
  
  // Sensitivity analysis
  const sensitivities = analyzeSensitivity(runs);
  
  // Generate insights
  const insights = generateInsights(runs, failureModes, sensitivities);
  
  // Comparison metrics
  const comparisonMetrics = calculateComparisonMetrics(runs);
  
  return {
    coaId,
    iterations: runs.length,
    successRate,
    avgCompletionTime,
    avgFriendlyLosses,
    failureModes,
    sensitivities,
    insights,
    comparisonMetrics
  };
}

function analyzeFailureModes(failedRuns: SimulationRun[]): FailureMode[] {
  if (failedRuns.length === 0) return [];
  
  // Group failures by primary cause
  const causeGroups = new Map<string, SimulationRun[]>();
  
  for (const run of failedRuns) {
    const cause = run.outcome.failureCause?.primary || 'Unknown';
    const group = causeGroups.get(cause) || [];
    group.push(run);
    causeGroups.set(cause, group);
  }
  
  // Convert to FailureMode objects
  const modes: FailureMode[] = [];
  
  for (const [cause, runs] of causeGroups) {
    const frequency = runs.length / failedRuns.length;
    const avgTime = runs.reduce((sum, r) => sum + r.outcome.endTime, 0) / runs.length;
    
    // Find associated variables
    const associatedVars = findAssociatedVariables(runs);
    
    modes.push({
      description: cause,
      frequency,
      avgTimeToFailure: avgTime,
      associatedVariables: associatedVars
    });
  }
  
  // Sort by frequency
  return modes.sort((a, b) => b.frequency - a.frequency);
}

function analyzeSensitivity(runs: SimulationRun[]): SensitivityResult[] {
  const results: SensitivityResult[] = [];
  
  // Analyze bridge status impact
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
      
      results.push({
        variable: `bridge_intact_${nodeId}`,
        successRateWhenTrue: successWithBridge,
        successRateWhenFalse: successWithoutBridge,
        impact,
        criticality: getCriticality(impact)
      });
    }
  }
  
  // Analyze weather impact
  const weatherTypes = ['clear', 'overcast', 'rain', 'fog', 'storm'];
  for (const weather of weatherTypes) {
    const withWeather = runs.filter(r => r.initialConditions.weather === weather);
    const withoutWeather = runs.filter(r => r.initialConditions.weather !== weather);
    
    if (withWeather.length > 10 && withoutWeather.length > 10) {
      const successWith = withWeather.filter(r => r.outcome.success).length / withWeather.length;
      const successWithout = withoutWeather.filter(r => r.outcome.success).length / withoutWeather.length;
      const impact = successWith - successWithout;
      
      results.push({
        variable: `weather_${weather}`,
        successRateWhenTrue: successWith,
        successRateWhenFalse: successWithout,
        impact,
        criticality: getCriticality(Math.abs(impact))
      });
    }
  }
  
  // Sort by absolute impact
  return results.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));
}

function generateInsights(
  runs: SimulationRun[],
  failureModes: FailureMode[],
  sensitivities: SensitivityResult[]
): string[] {
  const insights: string[] = [];
  const successRate = runs.filter(r => r.outcome.success).length / runs.length;
  
  // Overall success assessment
  if (successRate >= 0.8) {
    insights.push(`COA is robust with ${(successRate * 100).toFixed(0)}% success rate`);
  } else if (successRate >= 0.5) {
    insights.push(`COA has moderate risk with ${(successRate * 100).toFixed(0)}% success rate`);
  } else {
    insights.push(`COA is HIGH RISK with only ${(successRate * 100).toFixed(0)}% success rate`);
  }
  
  // Top failure mode
  if (failureModes.length > 0) {
    const topFailure = failureModes[0];
    insights.push(
      `Primary failure mode: "${topFailure.description}" ` +
      `(${(topFailure.frequency * 100).toFixed(0)}% of failures)`
    );
  }
  
  // Critical sensitivities
  const criticalVars = sensitivities.filter(s => s.criticality === 'critical');
  for (const v of criticalVars.slice(0, 2)) {
    insights.push(
      `CRITICAL: ${v.variable} changes success rate by ` +
      `${(Math.abs(v.impact) * 100).toFixed(0)} percentage points`
    );
  }
  
  // Single points of failure
  const spofs = sensitivities.filter(s => s.successRateWhenFalse < 0.2);
  if (spofs.length > 0) {
    insights.push(
      `Single points of failure identified: ${spofs.map(s => s.variable).join(', ')}`
    );
  }
  
  return insights;
}

function calculateComparisonMetrics(runs: SimulationRun[]) {
  const successRates = runs.map(r => r.outcome.success ? 1 : 0);
  const avgSuccess = successRates.reduce((a, b) => a + b, 0) / successRates.length;
  
  // Robustness: how consistent under variation
  const robustness = avgSuccess;
  
  // Ceiling: best 10% of outcomes
  const sortedByTime = [...runs]
    .filter(r => r.outcome.success)
    .sort((a, b) => a.outcome.endTime - b.outcome.endTime);
  const ceiling = sortedByTime.length > 0 
    ? sortedByTime[Math.floor(sortedByTime.length * 0.1)]?.outcome.endTime || 0
    : Infinity;
  
  // Floor: worst successful outcome
  const floor = sortedByTime.length > 0
    ? sortedByTime[sortedByTime.length - 1]?.outcome.endTime || Infinity
    : Infinity;
  
  // Variance in completion time
  const successfulTimes = runs
    .filter(r => r.outcome.success)
    .map(r => r.outcome.endTime);
  const variance = successfulTimes.length > 0
    ? calculateVariance(successfulTimes)
    : 0;
  
  return { robustness, ceiling, floor, variance };
}

function findAssociatedVariables(runs: SimulationRun[]): string[] {
  // Find which initial conditions are most common in these failures
  const vars: string[] = [];
  
  // Check bridges
  const bridgeDown = new Map<string, number>();
  for (const run of runs) {
    for (const [nodeId, intact] of Object.entries(run.initialConditions.bridgeIntact)) {
      if (!intact) {
        bridgeDown.set(nodeId, (bridgeDown.get(nodeId) || 0) + 1);
      }
    }
  }
  
  for (const [nodeId, count] of bridgeDown) {
    if (count > runs.length * 0.3) {
      vars.push(`bridge_destroyed_${nodeId}`);
    }
  }
  
  return vars;
}

function getCriticality(impact: number): 'low' | 'medium' | 'high' | 'critical' {
  const absImpact = Math.abs(impact);
  if (absImpact >= 0.4) return 'critical';
  if (absImpact >= 0.25) return 'high';
  if (absImpact >= 0.1) return 'medium';
  return 'low';
}

function calculateVariance(values: number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
  return Math.sqrt(squaredDiffs.reduce((a, b) => a + b, 0) / values.length);
}
```

---

## Part 7: MVP Implementation Roadmap

### Phase 1: Foundation (Week 1-2)

| Day | Task | Deliverable |
|-----|------|-------------|
| 1-2 | Project setup | React + TypeScript + Electron scaffolding |
| 3-4 | Data models | All TypeScript types defined |
| 5 | Unit templates | Library of US/OPFOR units |
| 6-7 | Basic canvas | Map canvas with pan/zoom |
| 8-10 | Node system | Create/edit/delete nodes on canvas |

**Milestone:** Can place nodes on a map background

### Phase 2: Graph Building (Week 3)

| Day | Task | Deliverable |
|-----|------|-------------|
| 11-12 | Edge system | Connect nodes with routes |
| 13-14 | Node properties panel | Edit node details |
| 15 | Save/load | Persist scenarios to SQLite |

**Milestone:** Can build complete battlefield graph

### Phase 3: COA Builder (Week 4)

| Day | Task | Deliverable |
|-----|------|-------------|
| 16-17 | Unit placement | Drag units onto map |
| 18-19 | Route assignment | Assign units to routes |
| 20-21 | Phase editor | Define phases and timing |

**Milestone:** Can define a complete COA

### Phase 4: Enemy Setup (Week 5)

| Day | Task | Deliverable |
|-----|------|-------------|
| 22-23 | Enemy placement | Place enemy units with uncertainty |
| 24-25 | Behavior config | Set enemy behaviors |
| 26 | Environment config | Weather, assets, friction settings |

**Milestone:** Can set up complete scenario

### Phase 5: Simulation Engine (Week 6-7)

| Day | Task | Deliverable |
|-----|------|-------------|
| 27-28 | State machine | Basic simulation loop |
| 29-30 | Movement system | Units move along routes |
| 31-32 | Combat resolution | Engagements resolve |
| 33-35 | Event system | Random events, weather changes |
| 36-37 | Web worker | Run simulation off main thread |

**Milestone:** Can run single simulation

### Phase 6: Monte Carlo (Week 8)

| Day | Task | Deliverable |
|-----|------|-------------|
| 38-39 | Batch runner | Run N simulations |
| 40-41 | Result aggregation | Compile statistics |
| 42-43 | Analysis engine | Generate insights |

**Milestone:** Can run 1000 simulations and see results

### Phase 7: Results Dashboard (Week 9)

| Day | Task | Deliverable |
|-----|------|-------------|
| 44-45 | Success rate display | Overall metrics |
| 46-47 | Failure mode charts | Pie/bar charts |
| 48-49 | Sensitivity analysis | Variable impact display |
| 50 | COA comparison | Side-by-side view |

**Milestone:** Usable results dashboard

### Phase 8: Polish & Export (Week 10)

| Day | Task | Deliverable |
|-----|------|-------------|
| 51-52 | PPTX export | One-click PowerPoint |
| 53-54 | UI polish | Loading states, error handling |
| 55-56 | Testing | End-to-end scenarios |
| 57 | Documentation | User guide |

**Milestone:** MVP complete

---

## Part 8: Getting Started

### Initial Setup Commands

```bash
# Create project
mkdir coa-simulator
cd coa-simulator

# Initialize with Vite + React + TypeScript
npm create vite@latest . -- --template react-ts

# Install dependencies
npm install zustand @tanstack/react-query recharts
npm install konva react-konva  # Canvas library
npm install better-sqlite3     # Database
npm install pptxgenjs          # PowerPoint export
npm install lucide-react       # Icons
npm install tailwindcss postcss autoprefixer
npm install -D electron electron-builder

# Initialize Tailwind
npx tailwindcss init -p

# Create directory structure
mkdir -p src/{main,renderer/{components,hooks,store,utils},simulation,data,shared}
mkdir -p src/renderer/components/{MapEditor,COABuilder,EnemyBuilder,Simulation,Results,common}
mkdir -p database docs
```

### First File to Create

Start with `src/shared/types.ts` - copy the types from Part 3 above.

Then create `src/data/unitTemplates.ts` - copy from Part 4.

### First Component to Build

Start with the Map Editor:

```typescript
// src/renderer/components/MapEditor/MapCanvas.tsx
import React, { useState, useRef } from 'react';
import { Stage, Layer, Circle, Line, Image } from 'react-konva';

export function MapCanvas() {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [selectedNode, setSelectedNode] = useState(null);
  
  const handleCanvasClick = (e) => {
    // Add node at click position
    const pos = e.target.getStage().getPointerPosition();
    const newNode = {
      id: `node-${Date.now()}`,
      x: pos.x,
      y: pos.y,
      type: 'nai',
      name: `NAI ${nodes.length + 1}`
    };
    setNodes([...nodes, newNode]);
  };
  
  return (
    <Stage width={800} height={600} onClick={handleCanvasClick}>
      <Layer>
        {/* Render edges */}
        {edges.map(edge => (
          <Line
            key={edge.id}
            points={[/* source x,y, target x,y */]}
            stroke="#666"
            strokeWidth={2}
          />
        ))}
        
        {/* Render nodes */}
        {nodes.map(node => (
          <Circle
            key={node.id}
            x={node.x}
            y={node.y}
            radius={20}
            fill={selectedNode === node.id ? '#007bff' : '#28a745'}
            onClick={() => setSelectedNode(node.id)}
            draggable
          />
        ))}
      </Layer>
    </Stage>
  );
}
```

---

## Part 9: Key Success Metrics

### For MVP to be considered "done":

1. **Input:** User can create battlefield with 5+ nodes, connect with edges
2. **Input:** User can place friendly units and assign routes
3. **Input:** User can place enemy units with uncertainty
4. **Simulation:** Runs 1000 iterations in under 30 seconds
5. **Output:** Shows success rate per COA
6. **Output:** Shows top 3 failure modes
7. **Output:** Shows critical dependencies
8. **Output:** Exports to PowerPoint

### User Experience Targets:

- Full scenario input: < 15 minutes
- Simulation run: < 30 seconds
- Time to understand results: < 2 minutes
- Works offline: Yes

---

## Part 10: Prompt for Claude in VSCode

When you start building, paste this to Claude:

```
I'm building a Monte Carlo COA (Course of Action) simulation tool for military planning. I have a detailed guide document that outlines:

1. Product vision and problem statement
2. Full TypeScript data models for scenarios, battlefields, units, COAs, and simulation results
3. Unit template library with combat stats
4. Simulation engine architecture
5. Analysis engine for aggregating results
6. MVP roadmap with specific milestones

Current task: [DESCRIBE WHAT YOU'RE WORKING ON]

The tech stack is:
- React + TypeScript frontend
- Konva.js for canvas/map editor
- Zustand for state management
- SQLite for persistence
- Web Workers for simulation
- Recharts for visualization
- Electron for desktop app

Please help me implement [SPECIFIC COMPONENT/FEATURE]. Reference the data models and architecture from my guide.
```

---

## Appendix A: Data Sources for Planning Factors

| Data Type | Source | Classification |
|-----------|--------|----------------|
| Vehicle fuel consumption | TC 43-4, Vehicle TMs | UNCLASS |
| Movement rates | FM 3-90-1, FM 3-90-2 | UNCLASS |
| Planning factors | FM 5-0, Appendix A | UNCLASS |
| OPFOR organization | TC 7-100 series | UNCLASS |
| Engagement outcomes | Doctrinal estimates | UNCLASS |
| Terrain effects | MCOO products, FM 5-33 | UNCLASS |

---

## Appendix B: Glossary

| Term | Definition |
|------|------------|
| COA | Course of Action - a potential plan |
| MDMP | Military Decision Making Process |
| NAI | Named Area of Interest |
| PL | Phase Line |
| SITTEMP | Situational Template (enemy picture) |
| IPB | Intelligence Preparation of the Battlefield |
| LD | Line of Departure |
| OBJ | Objective |
| OPFOR | Opposing Force (enemy) |
| BDE | Brigade |
| DIV | Division |
| S3 | Operations Officer |
| TOC | Tactical Operations Center |

---

*Document Version: 1.0*
*Last Updated: February 2025*
