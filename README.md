# COA Monte Carlo Simulation Tool

A sophisticated military Course of Action (COA) analysis tool that uses Monte Carlo simulation to evaluate operational plans under uncertainty. Built for military staff to compare multiple COAs and identify potential failure points before execution.

## Overview

This tool enables planners to:
- **Design battlefield scenarios** with nodes, edges, and terrain
- **Create multiple COAs** with unit assignments and movement routes
- **Run Monte Carlo simulations** (100-10,000+ iterations) to evaluate outcomes
- **Analyze results** including success rates, failure locations, and risk factors
- **Compare COAs** side-by-side to identify the best operational approach

## Features

### Scenario Builder
- **Battlefield Editor**: Visual canvas for creating nodes (objectives, waypoints, assembly areas) and edges (routes)
- **Unit Management**: Define friendly and enemy units with military symbology (APP-6D compliant)
- **Terrain Modeling**: Assign terrain types affecting movement and combat
- **Background Maps**: Import tactical maps as visual reference

### COA Builder
- **Multiple COAs**: Create and compare different operational approaches
- **Unit Assignments**: Assign units to routes with phase-based movement
- **Victory Conditions**:
  - Select required objectives (all or any)
  - Optional time limits (or no time limit for open-ended missions)
  - Visual feedback showing which objectives have units assigned

### Simulation Engine
- **Monte Carlo Method**: Stochastic simulation with seeded random number generation for reproducibility
- **Unit State Machine**: Units progress through states (ready → moving → engaged → consolidating)
- **Combat Resolution**: Probabilistic engagement outcomes based on force ratios and terrain
- **Logistics Modeling**: Fuel consumption, ammunition expenditure, and supply constraints
- **Casualty Tracking**: Personnel and equipment losses affect unit effectiveness

### End Conditions
The simulation tracks multiple failure modes:
- `objectives_achieved` - Mission success
- `time_limit` - Exceeded user-defined time constraint
- `prolonged_engagement` - Units stuck in combat exceeding engagement thresholds
- `logistics_failure` - Critical supply shortages (fuel/ammo below 10%)
- `stalled` - No progress possible (units unable to advance)
- `force_destroyed` - Combat losses exceed survivability threshold
- `culmination` - Force exhaustion prevents continued operations

### Results Dashboard
- **Success Rate Analysis**: Overall mission success probability
- **Failure Location Heatmap**: Visual overlay showing where missions fail
- **Timeline Charts**: When failures occur during the operation
- **Comparative Analysis**: Side-by-side COA comparison with statistical metrics
- **Detailed Breakdowns**: Failure reasons by type and location

## Recent Changes

### Victory Conditions Improvements
- COAs now default to **no time limit** instead of 24 hours
- Failure reasons are now **specific** (`prolonged_engagement`, `logistics_failure`, `stalled`) instead of generic "time limit exceeded"
- Fixed bug where "Failed to achieve objectives within time limit" showed even when no time limit was configured
- Safety valve at 500 simulation hours now reports actual failure cause

### UI Enhancements
- Victory Conditions Editor shows warning when objectives lack unit assignments
- Clear visual distinction between time-limited and open-ended missions
- Improved summary text for mission parameters

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **State Management**: Zustand
- **Canvas Rendering**: Konva.js (react-konva)
- **Styling**: Tailwind CSS
- **Build Tool**: Vite
- **Charts**: Recharts
- **Icons**: Lucide React

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/12rpmickey-crypto/echo.git
cd echo

# Install dependencies
npm install

# Start development server
npm run dev
```

### Usage

1. **Load Demo Scenario**: Click "Load Demo" to explore a pre-configured scenario
2. **Or Create New**: Build your own scenario from scratch
3. **Configure COAs**: Set up unit assignments and victory conditions
4. **Run Simulation**: Execute Monte Carlo analysis (start with 100 iterations)
5. **Analyze Results**: Review success rates, failure points, and comparisons

## Project Structure

```
src/
├── data/
│   └── demoScenario.ts      # Pre-configured demo scenario
├── renderer/
│   ├── components/
│   │   ├── COABuilder/      # COA editing components
│   │   ├── map/             # Battlefield visualization
│   │   ├── Results/         # Analysis dashboards
│   │   └── Simulation/      # Simulation controls
│   ├── simulation/
│   │   └── engine.ts        # Monte Carlo simulation engine
│   └── store/
│       └── index.ts         # Zustand state management
├── shared/
│   └── types.ts             # TypeScript type definitions
└── utils/
    └── loadDemoScenario.ts  # Demo loading utility
```

## Simulation Details

### Monte Carlo Methodology
Each iteration runs an independent simulation with:
- Randomized combat outcomes based on probability distributions
- Stochastic movement delays from terrain and enemy contact
- Variable logistics consumption rates
- Independent random seed for reproducibility

### Unit State Machine
```
ready → moving → engaged → consolidating → ready
                    ↓
              (casualties/retreat)
```

### Combat Resolution
- Force ratio calculations (friendly vs enemy strength)
- Terrain modifiers affecting attack/defense
- Probabilistic casualty assessment
- Retreat and pursuit mechanics

## License

MIT License - See LICENSE file for details

## Contributing

Contributions welcome! Please read the contributing guidelines before submitting PRs.

---

*Built for military planning and analysis. All scenarios are fictional and for training purposes only.*
