import { useState, useRef } from 'react';
import { useScenarioStore } from '../../store';
import {
  Save,
  FolderOpen,
  FilePlus,
  Download,
  Upload,
  Trash2,
  ChevronDown,
  Play,
} from 'lucide-react';
import { loadDemoScenario, hasExistingScenario } from '../../../utils/loadDemoScenario';

export function ScenarioManager() {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showSavedList, setShowSavedList] = useState(false);
  const [showDemoConfirm, setShowDemoConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    scenario,
    savedScenarios,
    createNewScenario,
    loadScenario,
    saveCurrentScenario,
    deleteScenario,
    exportScenario,
    importScenario,
  } = useScenarioStore();

  const handleNew = () => {
    const name = prompt('Enter scenario name:', 'New Scenario');
    if (name) {
      createNewScenario(name);
    }
    setShowDropdown(false);
  };

  const handleSave = () => {
    saveCurrentScenario();
    setShowDropdown(false);
  };

  const handleExport = () => {
    const json = exportScenario();
    if (!json) return;

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scenario?.name || 'scenario'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowDropdown(false);
  };

  const handleImport = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const json = event.target?.result as string;
      const success = importScenario(json);
      if (!success) {
        alert('Failed to import scenario. Invalid format.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
    setShowDropdown(false);
  };

  const handleLoad = (s: typeof savedScenarios[0]) => {
    loadScenario(s);
    setShowSavedList(false);
    setShowDropdown(false);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Delete this scenario?')) {
      deleteScenario(id);
    }
  };

  const handleLoadDemo = () => {
    if (hasExistingScenario()) {
      setShowDemoConfirm(true);
    } else {
      loadDemoScenario();
      setShowDropdown(false);
    }
  };

  const confirmLoadDemo = () => {
    loadDemoScenario();
    setShowDemoConfirm(false);
    setShowDropdown(false);
  };

  return (
    <div className="relative">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".json"
        className="hidden"
      />

      <button
        onClick={() => setShowDropdown(!showDropdown)}
        className="flex items-center gap-2 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-sm text-white"
      >
        <span className="max-w-[200px] truncate">{scenario?.name || 'No Scenario'}</span>
        <ChevronDown size={16} />
      </button>

      {showDropdown && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => {
              setShowDropdown(false);
              setShowSavedList(false);
            }}
          />
          <div className="absolute top-full left-0 mt-1 w-56 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-50 py-1">
            <button
              onClick={handleNew}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700"
            >
              <FilePlus size={16} />
              New Scenario
            </button>

            <button
              onClick={handleSave}
              disabled={!scenario}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700 disabled:opacity-50"
            >
              <Save size={16} />
              Save
            </button>

            <div className="relative">
              <button
                onClick={() => setShowSavedList(!showSavedList)}
                className="w-full flex items-center justify-between px-4 py-2 text-sm text-slate-300 hover:bg-slate-700"
              >
                <span className="flex items-center gap-3">
                  <FolderOpen size={16} />
                  Open Saved
                </span>
                <span className="text-xs text-slate-500">{savedScenarios.length}</span>
              </button>

              {showSavedList && savedScenarios.length > 0 && (
                <div className="absolute left-full top-0 ml-1 w-64 bg-slate-800 border border-slate-700 rounded-lg shadow-xl py-1 max-h-64 overflow-y-auto">
                  {savedScenarios.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => handleLoad(s)}
                      className="flex items-center justify-between px-4 py-2 text-sm text-slate-300 hover:bg-slate-700 cursor-pointer"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="truncate">{s.name}</div>
                        <div className="text-xs text-slate-500">
                          {new Date(s.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <button
                        onClick={(e) => handleDelete(s.id, e)}
                        className="p-1 hover:bg-red-600 rounded ml-2"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-slate-700 my-1" />

            <button
              onClick={handleExport}
              disabled={!scenario}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700 disabled:opacity-50"
            >
              <Download size={16} />
              Export to File
            </button>

            <button
              onClick={handleImport}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700"
            >
              <Upload size={16} />
              Import from File
            </button>

            <div className="border-t border-slate-700 my-1" />

            <button
              onClick={handleLoadDemo}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-purple-300 hover:bg-purple-900/30"
            >
              <Play size={16} />
              Load Demo Scenario
            </button>
          </div>
        </>
      )}

      {/* Demo Confirmation Modal */}
      {showDemoConfirm && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-50"
            onClick={() => setShowDemoConfirm(false)}
          />
          <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-50 p-6 w-96">
            <h3 className="text-lg font-semibold text-white mb-2">Load Demo Scenario?</h3>
            <p className="text-sm text-slate-400 mb-4">
              This will replace your current scenario with "Operation Iron Hammer", a
              pre-built Brigade attack scenario for testing and demonstration.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDemoConfirm(false)}
                className="px-4 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded"
              >
                Cancel
              </button>
              <button
                onClick={confirmLoadDemo}
                className="px-4 py-2 text-sm bg-purple-600 hover:bg-purple-700 text-white rounded"
              >
                Load Demo
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
