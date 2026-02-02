import { NodeType } from '../../../shared/types';
import {
  Flag,
  Target,
  Eye,
  Mountain,
  GitBranch,
  Home,
  Package,
  MousePointer,
  Link,
} from 'lucide-react';

interface NodePaletteProps {
  selectedTool: NodeType | 'select' | 'edge';
  onSelectTool: (tool: NodeType | 'select' | 'edge') => void;
  edgeStart: string | null;
}

const NODE_TOOLS: {
  type: NodeType | 'select' | 'edge';
  label: string;
  icon: any;
  description: string;
}[] = [
  {
    type: 'select',
    label: 'Select',
    icon: MousePointer,
    description: 'Select and move nodes',
  },
  {
    type: 'edge',
    label: 'Connect',
    icon: Link,
    description: 'Connect two nodes with a route',
  },
  {
    type: 'phase_line',
    label: 'Phase Line',
    icon: Flag,
    description: 'Control measure for phasing',
  },
  {
    type: 'objective',
    label: 'Objective',
    icon: Target,
    description: 'Mission objective location',
  },
  {
    type: 'nai',
    label: 'NAI',
    icon: Eye,
    description: 'Named Area of Interest',
  },
  {
    type: 'key_terrain',
    label: 'Key Terrain',
    icon: Mountain,
    description: 'Tactically significant terrain',
  },
  {
    type: 'crossing_site',
    label: 'Crossing',
    icon: GitBranch,
    description: 'Bridge, ford, or crossing point',
  },
  {
    type: 'assembly_area',
    label: 'Assembly Area',
    icon: Home,
    description: 'Unit staging location',
  },
  {
    type: 'supply_point',
    label: 'Supply Point',
    icon: Package,
    description: 'Logistics support location',
  },
];

export function NodePalette({
  selectedTool,
  onSelectTool,
  edgeStart,
}: NodePaletteProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-300 mb-3">Tools</h3>
        <div className="grid grid-cols-2 gap-2">
          {NODE_TOOLS.slice(0, 2).map((tool) => {
            const Icon = tool.icon;
            const isActive = selectedTool === tool.type;
            return (
              <button
                key={tool.type}
                onClick={() => onSelectTool(tool.type)}
                className={`flex flex-col items-center gap-1 p-3 rounded-lg border transition-all ${
                  isActive
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-700 border-slate-600 text-slate-300 hover:bg-slate-600'
                }`}
                title={tool.description}
              >
                <Icon size={20} />
                <span className="text-xs">{tool.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-300 mb-3">Add Nodes</h3>
        <p className="text-xs text-slate-500 mb-3">
          Select a node type, then click on the map to place it.
        </p>
        <div className="space-y-2">
          {NODE_TOOLS.slice(2).map((tool) => {
            const Icon = tool.icon;
            const isActive = selectedTool === tool.type;
            return (
              <button
                key={tool.type}
                onClick={() => onSelectTool(tool.type as NodeType)}
                className={`w-full flex items-center gap-3 p-2 rounded-lg border transition-all ${
                  isActive
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-700 border-slate-600 text-slate-300 hover:bg-slate-600'
                }`}
                title={tool.description}
              >
                <Icon size={18} />
                <div className="text-left">
                  <div className="text-sm">{tool.label}</div>
                  <div className="text-xs text-slate-400">{tool.description}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {edgeStart && (
        <div className="mt-4 p-3 bg-blue-900/50 border border-blue-700 rounded-lg">
          <p className="text-sm text-blue-300">
            Click on another node to complete the connection, or press Escape to cancel.
          </p>
        </div>
      )}

      <div className="mt-6 pt-4 border-t border-slate-700">
        <h4 className="text-xs font-semibold text-slate-400 mb-2">KEYBOARD SHORTCUTS</h4>
        <div className="space-y-1 text-xs text-slate-500">
          <div>Delete - Remove selected</div>
          <div>Escape - Cancel/Deselect</div>
          <div>Scroll - Zoom in/out</div>
          <div>Drag - Pan canvas</div>
        </div>
      </div>
    </div>
  );
}
