/**
 * Utility for loading the demo scenario into the application
 */

import { createDemoScenario } from '../data/demoScenario';
import { useScenarioStore, useSimulationStore } from '../renderer/store';

/**
 * Load the demo scenario into the store
 * This replaces any existing scenario data
 */
export function loadDemoScenario(): void {
  const scenarioStore = useScenarioStore.getState();
  const simulationStore = useSimulationStore.getState();

  // Reset simulation state
  simulationStore.reset();

  // Create a fresh demo scenario instance
  const demoScenario = createDemoScenario();

  // Load the scenario into the store
  scenarioStore.loadScenario(demoScenario);

  // Select the first COA by default
  if (demoScenario.coas.length > 0) {
    scenarioStore.selectCOA(demoScenario.coas[0].id);
  }

  console.log('Demo scenario loaded:', demoScenario.name);
}

/**
 * Check if a scenario is currently loaded
 */
export function hasExistingScenario(): boolean {
  const { scenario } = useScenarioStore.getState();
  return scenario !== null && scenario.battlefield.nodes.length > 0;
}

/**
 * Get the demo scenario data without loading it
 * Useful for preview or inspection
 */
export function getDemoScenarioData() {
  return createDemoScenario();
}
