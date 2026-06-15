import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import {
  Scenario,
  BattlefieldNode,
  BattlefieldEdge,
  COA,
  Unit,
  EnemyUnit,
  EnemySituation,
  EnvironmentConfig,
  SimulationRun,
  AnalysisResults,
  NodeType,
  RouteType,
} from '../../shared/types';
import {
  calculateAllMovementTimes,
  estimateDistance,
} from '../utils/movement';

// ============================================================
// SCENARIO STORE
// ============================================================

interface ScenarioState {
  scenario: Scenario | null;
  savedScenarios: Scenario[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  selectedCoaId: string | null;

  // Actions
  createNewScenario: (name: string) => void;
  loadScenario: (scenario: Scenario) => void;
  saveCurrentScenario: () => void;
  deleteScenario: (id: string) => void;
  exportScenario: () => string;
  importScenario: (json: string) => boolean;

  // Node actions
  addNode: (
    type: NodeType,
    position: { x: number; y: number },
    name?: string
  ) => void;
  updateNode: (nodeId: string, updates: Partial<BattlefieldNode>) => void;
  deleteNode: (nodeId: string) => void;
  selectNode: (nodeId: string | null) => void;

  // Edge actions
  addEdge: (sourceNodeId: string, targetNodeId: string) => void;
  updateEdge: (edgeId: string, updates: Partial<BattlefieldEdge>) => void;
  deleteEdge: (edgeId: string) => void;
  selectEdge: (edgeId: string | null) => void;

  // COA actions
  addCOA: (name: string) => void;
  updateCOA: (coaId: string, updates: Partial<COA>) => void;
  deleteCOA: (coaId: string) => void;
  selectCOA: (coaId: string | null) => void;

  // Friendly unit actions
  addFriendlyUnit: (unit: Omit<Unit, 'id'>, id?: string) => void;
  updateFriendlyUnit: (unitId: string, updates: Partial<Unit>) => void;
  deleteFriendlyUnit: (unitId: string) => void;

  // Enemy actions
  addEnemyUnit: (unit: Omit<EnemyUnit, 'id'>) => void;
  updateEnemyUnit: (unitId: string, updates: Partial<EnemyUnit>) => void;
  deleteEnemyUnit: (unitId: string) => void;
  updateEnemySituation: (updates: Partial<EnemySituation>) => void;

  // Environment
  updateEnvironment: (updates: Partial<EnvironmentConfig>) => void;

  // Battlefield
  setBackgroundImage: (imageData: string | undefined) => void;
  setMapScale: (pixelsPerKm: number) => void;
  getMapScale: () => number;
}

const defaultEnvironmentConfig: EnvironmentConfig = {
  weather: {
    conditions: {
      clear: 0.5,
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
      probability: 0.7,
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
      probability: 0.8,
    },
  },
  frictionEvents: {
    enabled: true,
    eventsPerHour: 0.1,
    eventWeights: {
      vehicle_breakdown: 0.3,
      navigation_error: 0.2,
      comms_failure: 0.15,
      fratricide: 0.05,
      supply_delay: 0.2,
      command_confusion: 0.1,
    },
  },
  electronicWarfare: {
    level: 'permissive',
    effects: {
      commsJamming: 0.02,
      gpsJamming: 0.01,
      radarDegradation: 0.05,
      droneVulnerability: 0.05,
      fireControlDegradation: 0.05,
    },
  },
  droneThreats: {
    enabled: false,
    level: 'none',
    fpv: {
      attacksPerHour: 0,
      hitProbability: 0,
      damagePerHit: 0,
    },
    isr: {
      coverage: 0,
      detectionToFireTime: 2,
      artilleryDamage: 0,
    },
    loiteringMunitions: {
      attacksPerHour: 0,
      accuracy: 0,
      damagePerHit: 0,
    },
    countermeasures: {
      shoradAvailable: false,
      shoradCoverage: 0,
      shoradEffectiveness: 0,
      electronicJammers: false,
      jammerEffectiveness: 0,
    },
  },
};

export const useScenarioStore = create<ScenarioState>()(
  persist(
    (set, get) => ({
      scenario: null,
      savedScenarios: [],
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedCoaId: null,

      createNewScenario: (name: string) => {
        const scenario: Scenario = {
          id: uuidv4(),
          name,
          description: '',
          createdAt: new Date(),
          updatedAt: new Date(),
          battlefield: {
            nodes: [],
            edges: [],
          },
          friendlyUnits: [],
          enemySituation: {
            units: [],
            overallPosture: 'defend',
            reinforcementConfig: {
              enabled: false,
              triggerCondition: 'time',
              reinforcementStrength: 'company',
            },
          },
          coas: [],
          environmentConfig: defaultEnvironmentConfig,
        };
        set({ scenario, selectedNodeId: null, selectedEdgeId: null, selectedCoaId: null });
      },

      saveCurrentScenario: () => {
        const { scenario, savedScenarios } = get();
        if (!scenario) return;

        const updatedScenario = { ...scenario, updatedAt: new Date() };
        const existingIndex = savedScenarios.findIndex((s) => s.id === scenario.id);

        if (existingIndex >= 0) {
          const updated = [...savedScenarios];
          updated[existingIndex] = updatedScenario;
          set({ savedScenarios: updated, scenario: updatedScenario });
        } else {
          set({
            savedScenarios: [...savedScenarios, updatedScenario],
            scenario: updatedScenario,
          });
        }
      },

      deleteScenario: (id: string) => {
        const { savedScenarios, scenario } = get();
        set({
          savedScenarios: savedScenarios.filter((s) => s.id !== id),
          scenario: scenario?.id === id ? null : scenario,
        });
      },

      exportScenario: () => {
        const { scenario } = get();
        if (!scenario) return '';
        return JSON.stringify(scenario, null, 2);
      },

      importScenario: (json: string) => {
        try {
          const imported = JSON.parse(json) as Scenario;
          // Validate basic structure
          if (!imported.id || !imported.battlefield || !imported.coas) {
            return false;
          }
          // Assign new ID to avoid conflicts
          imported.id = uuidv4();
          imported.createdAt = new Date();
          imported.updatedAt = new Date();
          set({ scenario: imported });
          return true;
        } catch {
          return false;
        }
      },

  loadScenario: (scenario: Scenario) => {
    // Migrate COAs without victoryConditions (backward compatibility)
    const objectiveNodes = scenario.battlefield.nodes.filter(
      (n) => n.type === 'objective' || n.properties.isEndState
    );
    const migratedCoas = scenario.coas.map((coa) => {
      if (!coa.victoryConditions) {
        return {
          ...coa,
          victoryConditions: {
            requiredObjectives: objectiveNodes.map((n) => n.id),
            conditionType: 'all' as const,
            timeLimit: null, // No time limit by default
          },
        };
      }
      // Migrate COAs with old default timeLimit of 24 to null
      // This handles COAs created before the default was changed
      if (coa.victoryConditions.timeLimit === 24) {
        return {
          ...coa,
          victoryConditions: {
            ...coa.victoryConditions,
            timeLimit: null,
          },
        };
      }
      return coa;
    });

    set({
      scenario: { ...scenario, coas: migratedCoas },
      selectedNodeId: null,
      selectedEdgeId: null,
    });
  },

  addNode: (type, position, name) => {
    const { scenario } = get();
    if (!scenario) return;

    const nodeCount = scenario.battlefield.nodes.length;
    const newNode: BattlefieldNode = {
      id: uuidv4(),
      type,
      name: name || `${type.toUpperCase()} ${nodeCount + 1}`,
      position,
      terrainType: 'unrestricted',
      controlledBy: type === 'objective' ? 'enemy' : 'neutral',
      properties: {},
    };

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        battlefield: {
          ...scenario.battlefield,
          nodes: [...scenario.battlefield.nodes, newNode],
        },
      },
      selectedNodeId: newNode.id,
    });
  },

  updateNode: (nodeId, updates) => {
    const { scenario } = get();
    if (!scenario) return;

    // Get the map scale (default 10 pixels per km)
    const pixelsPerKm = scenario.battlefield.mapScale?.pixelsPerKm ?? 10;

    // Update the node
    const updatedNodes = scenario.battlefield.nodes.map((node) =>
      node.id === nodeId ? { ...node, ...updates } : node
    );

    // If position changed, recalculate distances for connected edges
    let updatedEdges = scenario.battlefield.edges;
    if (updates.position) {
      const updatedNode = updatedNodes.find(n => n.id === nodeId);
      if (updatedNode) {
        updatedEdges = scenario.battlefield.edges.map((edge) => {
          // Check if this edge is connected to the moved node
          if (edge.sourceNodeId !== nodeId && edge.targetNodeId !== nodeId) {
            return edge;
          }

          // Find the other node
          const otherNodeId = edge.sourceNodeId === nodeId ? edge.targetNodeId : edge.sourceNodeId;
          const otherNode = updatedNodes.find(n => n.id === otherNodeId);

          if (!otherNode) return edge;

          // Recalculate distance using calibrated scale
          const newDistance = Math.max(1, estimateDistance(updatedNode.position, otherNode.position, pixelsPerKm));
          const newMovementTimes = calculateAllMovementTimes(newDistance, edge.routeType);

          return {
            ...edge,
            distance: newDistance,
            movementTimeByUnitType: newMovementTimes,
          };
        });
      }
    }

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        battlefield: {
          ...scenario.battlefield,
          nodes: updatedNodes,
          edges: updatedEdges,
        },
      },
    });
  },

  deleteNode: (nodeId) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        battlefield: {
          ...scenario.battlefield,
          nodes: scenario.battlefield.nodes.filter((node) => node.id !== nodeId),
          // Also remove edges connected to this node
          edges: scenario.battlefield.edges.filter(
            (edge) =>
              edge.sourceNodeId !== nodeId && edge.targetNodeId !== nodeId
          ),
        },
      },
      selectedNodeId: null,
    });
  },

  selectNode: (nodeId) => {
    set({ selectedNodeId: nodeId, selectedEdgeId: null });
  },

  addEdge: (sourceNodeId, targetNodeId) => {
    const { scenario } = get();
    if (!scenario) return;

    // Don't create duplicate edges
    const exists = scenario.battlefield.edges.some(
      (e) =>
        (e.sourceNodeId === sourceNodeId && e.targetNodeId === targetNodeId) ||
        (e.sourceNodeId === targetNodeId && e.targetNodeId === sourceNodeId)
    );
    if (exists) return;

    // Get the map scale (default 10 pixels per km)
    const pixelsPerKm = scenario.battlefield.mapScale?.pixelsPerKm ?? 10;

    // Find source and target nodes to calculate distance
    const sourceNode = scenario.battlefield.nodes.find(n => n.id === sourceNodeId);
    const targetNode = scenario.battlefield.nodes.find(n => n.id === targetNodeId);

    // Estimate distance from canvas positions using calibrated scale
    const distance = sourceNode && targetNode
      ? Math.max(1, estimateDistance(sourceNode.position, targetNode.position, pixelsPerKm))
      : 10;

    const routeType: RouteType = 'improved_road';
    const movementTimes = calculateAllMovementTimes(distance, routeType);

    const newEdge: BattlefieldEdge = {
      id: uuidv4(),
      sourceNodeId,
      targetNodeId,
      distance,
      routeType,
      movementTimeByUnitType: movementTimes,
    };

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        battlefield: {
          ...scenario.battlefield,
          edges: [...scenario.battlefield.edges, newEdge],
        },
      },
      selectedEdgeId: newEdge.id,
    });
  },

  updateEdge: (edgeId, updates) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        battlefield: {
          ...scenario.battlefield,
          edges: scenario.battlefield.edges.map((edge) => {
            if (edge.id !== edgeId) return edge;

            const updatedEdge = { ...edge, ...updates };

            // Recalculate movement times if distance or route type changed
            if (updates.distance !== undefined || updates.routeType !== undefined) {
              updatedEdge.movementTimeByUnitType = calculateAllMovementTimes(
                updatedEdge.distance,
                updatedEdge.routeType
              );
            }

            return updatedEdge;
          }),
        },
      },
    });
  },

  deleteEdge: (edgeId) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        battlefield: {
          ...scenario.battlefield,
          edges: scenario.battlefield.edges.filter((edge) => edge.id !== edgeId),
        },
      },
      selectedEdgeId: null,
    });
  },

  selectEdge: (edgeId) => {
    set({ selectedEdgeId: edgeId, selectedNodeId: null });
  },

  addCOA: (name) => {
    const { scenario } = get();
    if (!scenario) return;

    // Get all objective nodes for default victory conditions
    const objectiveNodes = scenario.battlefield.nodes.filter(
      (n) => n.type === 'objective' || n.properties.isEndState
    );

    const newCOA: COA = {
      id: uuidv4(),
      name,
      description: '',
      phases: [],
      unitAssignments: [],
      assumptions: [],
      decisionPoints: [],
      // Default victory conditions: all objectives must be captured (no time limit)
      victoryConditions: {
        requiredObjectives: objectiveNodes.map((n) => n.id),
        conditionType: 'all',
        timeLimit: null, // No time limit by default - user can enable if needed
      },
    };

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        coas: [...scenario.coas, newCOA],
      },
      selectedCoaId: newCOA.id,
    });
  },

  updateCOA: (coaId, updates) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        coas: scenario.coas.map((coa) =>
          coa.id === coaId ? { ...coa, ...updates } : coa
        ),
      },
    });
  },

  deleteCOA: (coaId) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        coas: scenario.coas.filter((coa) => coa.id !== coaId),
      },
      selectedCoaId: null,
    });
  },

  selectCOA: (coaId) => {
    set({ selectedCoaId: coaId });
  },

  addFriendlyUnit: (unit, id) => {
    const { scenario } = get();
    if (!scenario) return;

    const newUnit: Unit = {
      ...unit,
      id: id || uuidv4(),
    };

    // Handle legacy scenarios that don't have friendlyUnits array
    const existingUnits = scenario.friendlyUnits || [];

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        friendlyUnits: [...existingUnits, newUnit],
      },
    });
  },

  updateFriendlyUnit: (unitId, updates) => {
    const { scenario } = get();
    if (!scenario) return;

    const existingUnits = scenario.friendlyUnits || [];

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        friendlyUnits: existingUnits.map((unit) =>
          unit.id === unitId ? { ...unit, ...updates } : unit
        ),
      },
    });
  },

  deleteFriendlyUnit: (unitId) => {
    const { scenario } = get();
    if (!scenario) return;

    const existingUnits = scenario.friendlyUnits || [];

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        friendlyUnits: existingUnits.filter((unit) => unit.id !== unitId),
      },
    });
  },

  addEnemyUnit: (unit) => {
    const { scenario } = get();
    if (!scenario) return;

    const newUnit: EnemyUnit = {
      ...unit,
      id: uuidv4(),
    };

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        enemySituation: {
          ...scenario.enemySituation,
          units: [...scenario.enemySituation.units, newUnit],
        },
      },
    });
  },

  updateEnemyUnit: (unitId, updates) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        enemySituation: {
          ...scenario.enemySituation,
          units: scenario.enemySituation.units.map((unit) =>
            unit.id === unitId ? { ...unit, ...updates } : unit
          ),
        },
      },
    });
  },

  deleteEnemyUnit: (unitId) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        enemySituation: {
          ...scenario.enemySituation,
          units: scenario.enemySituation.units.filter(
            (unit) => unit.id !== unitId
          ),
        },
      },
    });
  },

  updateEnemySituation: (updates) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        enemySituation: {
          ...scenario.enemySituation,
          ...updates,
        },
      },
    });
  },

  updateEnvironment: (updates) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        environmentConfig: {
          ...scenario.environmentConfig,
          ...updates,
        },
      },
    });
  },

  setBackgroundImage: (imageData) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        battlefield: {
          ...scenario.battlefield,
          backgroundImage: imageData,
        },
      },
    });
  },

  setMapScale: (pixelsPerKm) => {
    const { scenario } = get();
    if (!scenario) return;

    set({
      scenario: {
        ...scenario,
        updatedAt: new Date(),
        battlefield: {
          ...scenario.battlefield,
          mapScale: {
            pixelsPerKm,
            calibratedAt: new Date(),
          },
        },
      },
    });
  },

  getMapScale: () => {
    const { scenario } = get();
    // Default: 10 pixels per km if not calibrated
    return scenario?.battlefield.mapScale?.pixelsPerKm ?? 10;
  },
    }),
    {
      name: 'coa-simulator-storage',
      partialize: (state) => ({
        scenario: state.scenario,
        savedScenarios: state.savedScenarios,
      }),
    }
  )
);

// ============================================================
// SIMULATION STORE
// ============================================================

interface SimulationState {
  isRunning: boolean;
  progress: number;
  currentIteration: number;
  totalIterations: number;
  runs: SimulationRun[];
  results: Map<string, AnalysisResults>;

  // Actions
  startSimulation: (iterations: number) => void;
  updateProgress: (current: number, total: number) => void;
  addRun: (run: SimulationRun) => void;
  setResults: (coaId: string, results: AnalysisResults) => void;
  reset: () => void;
}

export const useSimulationStore = create<SimulationState>((set) => ({
  isRunning: false,
  progress: 0,
  currentIteration: 0,
  totalIterations: 0,
  runs: [],
  results: new Map(),

  startSimulation: (iterations) => {
    set({
      isRunning: true,
      progress: 0,
      currentIteration: 0,
      totalIterations: iterations,
      runs: [],
    });
  },

  updateProgress: (current, total) => {
    set({
      currentIteration: current,
      progress: (current / total) * 100,
    });
  },

  addRun: (run) => {
    set((state) => ({
      runs: [...state.runs, run],
    }));
  },

  setResults: (coaId, results) => {
    set((state) => {
      const newResults = new Map(state.results);
      newResults.set(coaId, results);
      return { results: newResults, isRunning: false };
    });
  },

  reset: () => {
    set({
      isRunning: false,
      progress: 0,
      currentIteration: 0,
      totalIterations: 0,
      runs: [],
      results: new Map(),
    });
  },
}));
