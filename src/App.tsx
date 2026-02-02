import { useState } from 'react';
import { MapEditor } from './renderer/components/MapEditor/MapCanvas';
import { COAPanel } from './renderer/components/COABuilder/COAPanel';
import { EnemyPanel } from './renderer/components/EnemyBuilder/EnemyPanel';
import { SimulationControls } from './renderer/components/Simulation/SimulationControls';
import { ResultsDashboard } from './renderer/components/Results/ResultsDashboard';
import { ScenarioManager } from './renderer/components/common/ScenarioManager';
import { Map, Users, Target, Play, BarChart3 } from 'lucide-react';

type Tab = 'map' | 'coa' | 'enemy' | 'simulate' | 'results';

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('map');

  const tabs = [
    { id: 'map' as Tab, label: 'Battlefield', icon: Map },
    { id: 'coa' as Tab, label: 'COA Builder', icon: Target },
    { id: 'enemy' as Tab, label: 'Enemy SITTEMP', icon: Users },
    { id: 'simulate' as Tab, label: 'Simulate', icon: Play },
    { id: 'results' as Tab, label: 'Results', icon: BarChart3 },
  ];

  return (
    <div className="flex flex-col h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold text-white">COA Simulator</h1>
            <ScenarioManager />
          </div>
          <span className="text-sm text-slate-400">Monte Carlo Analysis Tool</span>
        </div>
      </header>

      {/* Tab Navigation */}
      <nav className="bg-slate-800 border-b border-slate-700">
        <div className="flex">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-6 py-3 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'text-blue-400 border-b-2 border-blue-400 bg-slate-700/50'
                    : 'text-slate-400 hover:text-white hover:bg-slate-700/30'
                }`}
              >
                <Icon size={18} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden">
        {activeTab === 'map' && <MapEditor />}
        {activeTab === 'coa' && <COAPanel />}
        {activeTab === 'enemy' && <EnemyPanel />}
        {activeTab === 'simulate' && <SimulationControls />}
        {activeTab === 'results' && <ResultsDashboard />}
      </main>
    </div>
  );
}

export default App;
