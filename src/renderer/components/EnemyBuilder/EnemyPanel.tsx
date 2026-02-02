import { useState } from 'react';
import { useScenarioStore } from '../../store';
import { OPFOR_TEMPLATES, getOPFORTemplate, OPFORTemplate } from '../../../data/opforTemplates';
import { EnemyUnit, EnemyBehavior, EnemyPosture, Echelon, EnvironmentConfig, EW_PRESETS, EWEnvironment, DEFAULT_EW_CONFIG, DroneThreatLevel, DRONE_THREAT_PRESETS, DEFAULT_DRONE_THREAT_CONFIG } from '../../../shared/types';
import { Users, Plus, Trash2, ChevronDown, ChevronRight, Target, Shield, AlertTriangle, Info } from 'lucide-react';
import { HostileUnitSymbol } from '../symbols/MilSymbol';

// Environment presets for quick configuration
const ENVIRONMENT_PRESETS: Record<string, { label: string; description: string; config: Partial<EnvironmentConfig> }> = {
  optimal: {
    label: 'Optimal',
    description: 'Best conditions for friendly operations',
    config: {
      weather: {
        conditions: { clear: 0.90, overcast: 0.08, rain: 0.02, fog: 0, storm: 0 },
        changeIntervalHours: 6
      },
      assetAvailability: {
        closeAirSupport: { available: true, probability: 0.95, weatherRestricted: true },
        artillery: { available: true, ammoConstraint: 100 },
        medevac: { available: true, weatherRestricted: true },
        isr: { available: true, probability: 0.95 }
      },
      frictionEvents: { enabled: true, eventsPerHour: 0.2, eventWeights: { vehicle_breakdown: 0.3, navigation_error: 0.2, comms_failure: 0.15, fratricide: 0.05, supply_delay: 0.2, command_confusion: 0.1 } },
      electronicWarfare: { level: 'permissive', effects: EW_PRESETS.permissive }
    }
  },
  realistic: {
    label: 'Realistic',
    description: 'Balanced, typical operational conditions',
    config: {
      weather: {
        conditions: { clear: 0.50, overcast: 0.25, rain: 0.15, fog: 0.07, storm: 0.03 },
        changeIntervalHours: 4
      },
      assetAvailability: {
        closeAirSupport: { available: true, probability: 0.70, weatherRestricted: true },
        artillery: { available: true, ammoConstraint: 50 },
        medevac: { available: true, weatherRestricted: true },
        isr: { available: true, probability: 0.80 }
      },
      frictionEvents: { enabled: true, eventsPerHour: 0.5, eventWeights: { vehicle_breakdown: 0.3, navigation_error: 0.2, comms_failure: 0.15, fratricide: 0.05, supply_delay: 0.2, command_confusion: 0.1 } },
      electronicWarfare: { level: 'contested', effects: EW_PRESETS.contested }
    }
  },
  degraded: {
    label: 'Degraded',
    description: 'Challenging conditions, limited support',
    config: {
      weather: {
        conditions: { clear: 0.30, overcast: 0.30, rain: 0.25, fog: 0.10, storm: 0.05 },
        changeIntervalHours: 3
      },
      assetAvailability: {
        closeAirSupport: { available: true, probability: 0.40, weatherRestricted: true },
        artillery: { available: true, ammoConstraint: 30 },
        medevac: { available: true, weatherRestricted: true },
        isr: { available: false, probability: 0 }
      },
      frictionEvents: { enabled: true, eventsPerHour: 1.0, eventWeights: { vehicle_breakdown: 0.3, navigation_error: 0.2, comms_failure: 0.15, fratricide: 0.05, supply_delay: 0.2, command_confusion: 0.1 } },
      electronicWarfare: { level: 'contested', effects: EW_PRESETS.contested }
    }
  },
  worstCase: {
    label: 'Worst Case',
    description: 'Maximum adversity, minimal support',
    config: {
      weather: {
        conditions: { clear: 0.10, overcast: 0.20, rain: 0.35, fog: 0.20, storm: 0.15 },
        changeIntervalHours: 2
      },
      assetAvailability: {
        closeAirSupport: { available: false, probability: 0, weatherRestricted: true },
        artillery: { available: true, ammoConstraint: 20 },
        medevac: { available: false, weatherRestricted: true },
        isr: { available: false, probability: 0 }
      },
      frictionEvents: { enabled: true, eventsPerHour: 1.5, eventWeights: { vehicle_breakdown: 0.3, navigation_error: 0.2, comms_failure: 0.15, fratricide: 0.05, supply_delay: 0.2, command_confusion: 0.1 } },
      electronicWarfare: { level: 'denied', effects: EW_PRESETS.denied }
    }
  }
};

// EW environment level labels and descriptions
const EW_LEVEL_OPTIONS: { value: EWEnvironment; label: string; description: string }[] = [
  { value: 'permissive', label: 'Permissive', description: 'Minimal enemy EW capability, near-peer threat unlikely' },
  { value: 'contested', label: 'Contested', description: 'Enemy EW present, degraded comms/navigation expected' },
  { value: 'denied', label: 'Denied', description: 'Heavy enemy EW, severe degradation of electronic systems' },
];

// Drone threat level labels and descriptions
const DRONE_LEVEL_OPTIONS: { value: DroneThreatLevel; label: string; description: string }[] = [
  { value: 'none', label: 'None', description: 'No drone threat - conventional environment' },
  { value: 'low', label: 'Low', description: 'Occasional drone activity, limited ISR' },
  { value: 'moderate', label: 'Moderate', description: 'Regular drone attacks, persistent ISR' },
  { value: 'high', label: 'High', description: 'Frequent FPV/loitering attacks, high ISR coverage' },
  { value: 'extreme', label: 'Extreme', description: 'Ukraine 2024 levels - constant drone warfare' },
];

const ECHELON_OPTIONS: { value: Echelon; label: string }[] = [
  { value: 'team', label: 'Team (2-4)' },
  { value: 'squad', label: 'Squad (8-12)' },
  { value: 'platoon', label: 'Platoon (30-50)' },
  { value: 'company', label: 'Company (100-200)' },
  { value: 'battalion', label: 'Battalion (500-800)' },
];

// Map OPFOR behaviors to EnemyBehavior type
const BEHAVIOR_OPTIONS: { value: EnemyBehavior; label: string; description: string; doctrineNotes: string[] }[] = [
  {
    value: 'static',
    label: 'Static',
    description: 'Fixed position, fights in place until destroyed',
    doctrineNotes: ['Will not withdraw unless ordered', 'Maximum defensive bonus', 'Ideal for key terrain']
  },
  {
    value: 'defend_then_withdraw',
    label: 'Defend (TC 7-100.2)',
    description: 'Prepared defense with counterattack at 50% enemy strength',
    doctrineNotes: ['Withdraws at 40% strength', 'Interlocking fields of fire', 'Reserve for local counterattack']
  },
  {
    value: 'counterattack',
    label: 'Counterattack',
    description: 'Aggressive posture, attacks when enemy weakens to 60%',
    doctrineNotes: ['Time-limited to 4 hours', 'Will pursue retreating forces', 'TC 7-100.2 Chapter 5.4']
  },
  {
    value: 'reinforce_adjacent',
    label: 'Delay (TC 7-100.2)',
    description: 'Trade space for time, withdraw after 2 hours or 30% casualties',
    doctrineNotes: ['Primary mission: slow enemy', 'Will NOT become decisively engaged', 'Uses successive positions']
  },
  {
    value: 'ambush',
    label: 'Ambush',
    description: 'Hidden until triggered, then brief violent engagement',
    doctrineNotes: ['Quick strikes only', 'Excellent night capability', 'Breaks contact rapidly']
  },
];

const POSTURE_OPTIONS: { value: EnemyPosture; label: string; description: string }[] = [
  { value: 'defend', label: 'Defend', description: 'Prepared defensive positions (+30% defense)' },
  { value: 'delay', label: 'Delay', description: 'Retrograde operations (+30% movement)' },
  { value: 'attack', label: 'Attack', description: 'Offensive operations (+10% combat power)' },
  { value: 'withdraw', label: 'Withdraw', description: 'Breaking contact, minimal engagement' },
];

// Group templates by echelon
function getTemplatesGroupedByEchelon(): { echelon: string; templates: OPFORTemplate[] }[] {
  const groups: { echelon: string; templates: OPFORTemplate[] }[] = [
    { echelon: 'Squad', templates: OPFOR_TEMPLATES.filter(t => t.echelon === 'squad') },
    { echelon: 'Platoon', templates: OPFOR_TEMPLATES.filter(t => t.echelon === 'platoon') },
    { echelon: 'Company', templates: OPFOR_TEMPLATES.filter(t => t.echelon === 'company') },
    { echelon: 'Battalion', templates: OPFOR_TEMPLATES.filter(t => t.echelon === 'battalion') },
  ];
  return groups.filter(g => g.templates.length > 0);
}

export function EnemyPanel() {
  const {
    scenario,
    addEnemyUnit,
    updateEnemyUnit,
    deleteEnemyUnit,
    updateEnemySituation,
    updateEnvironment,
  } = useScenarioStore();

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');
  const [expandedUnitId, setExpandedUnitId] = useState<string | null>(null);
  const [showDoctrineInfo, setShowDoctrineInfo] = useState<string | null>(null);

  const templateGroups = getTemplatesGroupedByEchelon();

  if (!scenario) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500">
        Create a scenario first
      </div>
    );
  }

  const { enemySituation, environmentConfig, battlefield } = scenario;
  const nodes = battlefield.nodes;

  // Ensure electronicWarfare config exists (for scenarios created before EW feature)
  const ewConfig = environmentConfig.electronicWarfare || DEFAULT_EW_CONFIG;

  // Ensure droneThreats config exists (for scenarios created before drone feature)
  const droneConfig = environmentConfig.droneThreats || DEFAULT_DRONE_THREAT_CONFIG;

  const handleAddEnemy = () => {
    if (!selectedTemplateId || !selectedNodeId) return;

    const template = getOPFORTemplate(selectedTemplateId);
    if (!template) return;

    // Use template's combat power to set appropriate echelon estimate
    const baseEchelon = template.echelon;
    const echelonOrder: Echelon[] = ['team', 'squad', 'platoon', 'company', 'battalion', 'brigade'];
    const baseIndex = echelonOrder.indexOf(baseEchelon);

    const newEnemy: Omit<EnemyUnit, 'id'> = {
      name: template.name,
      templateId: selectedTemplateId,
      side: 'enemy',
      currentNodeId: selectedNodeId,
      status: 'ready',
      fuelLevel: 100,
      ammoLevel: 100,
      strength: 100,
      presenceProbability: 0.8,
      strengthEstimate: {
        min: echelonOrder[Math.max(0, baseIndex - 1)] || baseEchelon,
        likely: baseEchelon,
        max: echelonOrder[Math.min(echelonOrder.length - 1, baseIndex + 1)] || baseEchelon,
        confidence: 0.7,
      },
      behavior: template.defaultBehavior.type as EnemyBehavior,
    };

    addEnemyUnit(newEnemy);
    setSelectedTemplateId('');
    setSelectedNodeId('');
  };

  const handleUpdatePosture = (posture: EnemyPosture) => {
    updateEnemySituation({ overallPosture: posture });
  };

  const getNodeName = (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId);
    return node?.name || 'Unknown';
  };

  const getTemplateInfo = (templateId: string): OPFORTemplate | undefined => {
    return getOPFORTemplate(templateId);
  };

  return (
    <div className="flex h-full">
      {/* Left Panel - Enemy Units */}
      <div className="w-96 bg-slate-800 border-r border-slate-700 p-4 overflow-y-auto">
        <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
          <Users size={18} />
          OPFOR Units (TC 7-100)
        </h3>

        {/* Overall Posture */}
        <div className="mb-6">
          <label className="block text-xs text-slate-400 mb-1">
            Overall Enemy Posture
          </label>
          <select
            value={enemySituation.overallPosture}
            onChange={(e) => handleUpdatePosture(e.target.value as EnemyPosture)}
            className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm"
          >
            {POSTURE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500 mt-1">
            {POSTURE_OPTIONS.find(p => p.value === enemySituation.overallPosture)?.description}
          </p>
        </div>

        {/* Add Unit */}
        <div className="mb-6 p-3 bg-slate-700/50 rounded-lg border border-slate-600">
          <h4 className="text-xs text-slate-400 mb-3 flex items-center gap-1">
            <Plus size={14} />
            Add OPFOR Unit (TC 7-100.4)
          </h4>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Unit Type</label>
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm"
              >
                <option value="">Select template...</option>
                {templateGroups.map((group) => (
                  <optgroup key={group.echelon} label={`── ${group.echelon} ──`}>
                    {group.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (CP: {t.combatPower.likely})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* Show selected template info */}
            {selectedTemplateId && (
              <div className="p-2 bg-slate-600/50 rounded text-xs">
                {(() => {
                  const t = getTemplateInfo(selectedTemplateId);
                  if (!t) return null;
                  return (
                    <div className="flex gap-3">
                      <div className="flex-shrink-0">
                        <HostileUnitSymbol
                          templateId={selectedTemplateId}
                          size={35}
                          className="pointer-events-none"
                        />
                      </div>
                      <div className="flex-1">
                        <div className="text-slate-300 font-medium">{t.name}</div>
                        <div className="text-slate-400 mt-1">
                          Type: {t.type.replace('_', ' ')} | Combat Power: {t.combatPower.min}-{t.combatPower.max}
                        </div>
                        <div className="text-slate-400">
                          Default: {t.defaultBehavior.type} - {t.defaultBehavior.description}
                        </div>
                        <div className="mt-1">
                          {t.tactics.hasATGM && <span className="text-yellow-400 mr-2">ATGM</span>}
                          {t.tactics.hasOrganicMortars && <span className="text-orange-400 mr-2">Mortars</span>}
                          {t.tactics.hasADA && <span className="text-blue-400">ADA</span>}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">Place at Node</label>
              <select
                value={selectedNodeId}
                onChange={(e) => setSelectedNodeId(e.target.value)}
                className="w-full bg-slate-700 border border-slate-600 rounded px-3 py-2 text-white text-sm"
              >
                <option value="">Select node...</option>
                {nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.name} ({node.type})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleAddEnemy}
              disabled={!selectedTemplateId || !selectedNodeId}
              className="w-full px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded text-sm flex items-center justify-center gap-2"
            >
              <Target size={16} />
              Add OPFOR
            </button>
          </div>
        </div>

        {/* Enemy Unit List */}
        <div className="space-y-2">
          {enemySituation.units.map((unit) => {
            const template = getTemplateInfo(unit.templateId);
            return (
              <div
                key={unit.id}
                className="bg-slate-700 rounded-lg border border-slate-600 overflow-hidden"
              >
                {/* Unit Header */}
                <div
                  className="flex items-center gap-2 p-3 cursor-pointer hover:bg-slate-600/50"
                  onClick={() => setExpandedUnitId(expandedUnitId === unit.id ? null : unit.id)}
                >
                  {expandedUnitId === unit.id ? (
                    <ChevronDown size={16} className="text-slate-400" />
                  ) : (
                    <ChevronRight size={16} className="text-slate-400" />
                  )}
                  {/* Military Symbol */}
                  <div className="flex-shrink-0">
                    <HostileUnitSymbol
                      templateId={unit.templateId}
                      size={28}
                      className="pointer-events-none"
                    />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium text-white flex items-center gap-2">
                      {unit.name}
                      {template?.tactics.hasATGM && (
                        <span className="text-xs bg-yellow-900 text-yellow-300 px-1 rounded">AT</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      @ {getNodeName(unit.currentNodeId)} • {(unit.presenceProbability * 100).toFixed(0)}% • CP: {template?.combatPower.likely || '?'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteEnemyUnit(unit.id);
                    }}
                    className="p-1 hover:bg-red-600 rounded text-slate-400 hover:text-white"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {/* Expanded Details */}
                {expandedUnitId === unit.id && (
                  <div className="border-t border-slate-600 p-3 space-y-4">
                    {/* Location */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Location</label>
                      <select
                        value={unit.currentNodeId}
                        onChange={(e) =>
                          updateEnemyUnit(unit.id, { currentNodeId: e.target.value })
                        }
                        className="w-full bg-slate-600 border border-slate-500 rounded px-3 py-2 text-white text-sm"
                      >
                        {nodes.map((node) => (
                          <option key={node.id} value={node.id}>
                            {node.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Presence Probability */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Presence Probability: {(unit.presenceProbability * 100).toFixed(0)}%
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={unit.presenceProbability * 100}
                        onChange={(e) =>
                          updateEnemyUnit(unit.id, {
                            presenceProbability: parseInt(e.target.value) / 100,
                          })
                        }
                        className="w-full"
                      />
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>Unlikely</span>
                        <span>Confirmed</span>
                      </div>
                    </div>

                    {/* Strength Estimate */}
                    <div className="border border-slate-600 rounded p-3">
                      <h5 className="text-xs text-slate-400 mb-2 flex items-center gap-1">
                        <Shield size={12} />
                        Strength Estimate
                      </h5>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Min</label>
                          <select
                            value={unit.strengthEstimate.min}
                            onChange={(e) =>
                              updateEnemyUnit(unit.id, {
                                strengthEstimate: {
                                  ...unit.strengthEstimate,
                                  min: e.target.value as Echelon,
                                },
                              })
                            }
                            className="w-full bg-slate-600 border border-slate-500 rounded px-2 py-1 text-white text-xs"
                          >
                            {ECHELON_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label.split(' ')[0]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Likely</label>
                          <select
                            value={unit.strengthEstimate.likely}
                            onChange={(e) =>
                              updateEnemyUnit(unit.id, {
                                strengthEstimate: {
                                  ...unit.strengthEstimate,
                                  likely: e.target.value as Echelon,
                                },
                              })
                            }
                            className="w-full bg-slate-600 border border-slate-500 rounded px-2 py-1 text-white text-xs"
                          >
                            {ECHELON_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label.split(' ')[0]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Max</label>
                          <select
                            value={unit.strengthEstimate.max}
                            onChange={(e) =>
                              updateEnemyUnit(unit.id, {
                                strengthEstimate: {
                                  ...unit.strengthEstimate,
                                  max: e.target.value as Echelon,
                                },
                              })
                            }
                            className="w-full bg-slate-600 border border-slate-500 rounded px-2 py-1 text-white text-xs"
                          >
                            {ECHELON_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label.split(' ')[0]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="mt-2">
                        <label className="block text-xs text-slate-500 mb-1">
                          Confidence: {(unit.strengthEstimate.confidence * 100).toFixed(0)}%
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={unit.strengthEstimate.confidence * 100}
                          onChange={(e) =>
                            updateEnemyUnit(unit.id, {
                              strengthEstimate: {
                                ...unit.strengthEstimate,
                                confidence: parseInt(e.target.value) / 100,
                              },
                            })
                          }
                          className="w-full"
                        />
                      </div>
                    </div>

                    {/* Behavior with TC 7-100.2 doctrine info */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                        Behavior (TC 7-100.2)
                        <button
                          type="button"
                          onClick={() => setShowDoctrineInfo(showDoctrineInfo === unit.id ? null : unit.id)}
                          className="text-blue-400 hover:text-blue-300"
                        >
                          <Info size={12} />
                        </button>
                      </label>
                      <select
                        value={unit.behavior}
                        onChange={(e) =>
                          updateEnemyUnit(unit.id, { behavior: e.target.value as EnemyBehavior })
                        }
                        className="w-full bg-slate-600 border border-slate-500 rounded px-3 py-2 text-white text-sm"
                      >
                        {BEHAVIOR_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <p className="text-xs text-slate-500 mt-1">
                        {BEHAVIOR_OPTIONS.find((b) => b.value === unit.behavior)?.description}
                      </p>

                      {/* Doctrine notes popup */}
                      {showDoctrineInfo === unit.id && (
                        <div className="mt-2 p-2 bg-blue-900/30 border border-blue-700 rounded text-xs">
                          <div className="font-medium text-blue-300 mb-1">TC 7-100.2 Doctrine Notes:</div>
                          <ul className="space-y-1">
                            {BEHAVIOR_OPTIONS.find((b) => b.value === unit.behavior)?.doctrineNotes.map((note, i) => (
                              <li key={i} className="text-blue-200 flex items-start gap-1">
                                <span className="text-blue-400">•</span>
                                {note}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Template capabilities */}
                    {template && (
                      <div className="p-2 bg-slate-600/30 rounded text-xs">
                        <div className="text-slate-400 mb-1">Unit Capabilities:</div>
                        <div className="flex flex-wrap gap-2">
                          {template.tactics.hasOrganicMortars && (
                            <span className="bg-orange-900 text-orange-300 px-2 py-0.5 rounded">
                              Organic Mortars
                            </span>
                          )}
                          {template.tactics.hasATGM && (
                            <span className="bg-yellow-900 text-yellow-300 px-2 py-0.5 rounded">
                              ATGM
                            </span>
                          )}
                          {template.tactics.hasADA && (
                            <span className="bg-blue-900 text-blue-300 px-2 py-0.5 rounded">
                              ADA
                            </span>
                          )}
                          {template.tactics.canCallIndirectFire && (
                            <span className="bg-red-900 text-red-300 px-2 py-0.5 rounded">
                              Indirect Fire
                            </span>
                          )}
                        </div>
                        <div className="mt-2 text-slate-400">
                          Withdraw threshold: {(template.tactics.withdrawThreshold * 100).toFixed(0)}% strength
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {enemySituation.units.length === 0 && (
          <p className="text-sm text-slate-500 text-center mt-8">
            No OPFOR units placed. Add units above to build your SITTEMP.
          </p>
        )}
      </div>

      {/* Right Panel - Environment Config */}
      <div className="flex-1 p-6 h-full overflow-y-auto">
        <h3 className="text-lg font-semibold text-slate-300 mb-6">
          Environment Configuration
        </h3>

        <div className="max-w-xl space-y-6">
          {/* Environment Presets */}
          <div className="border border-slate-700 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-slate-300 mb-3">Quick Presets</h4>
            <div className="flex flex-wrap gap-2">
              {Object.entries(ENVIRONMENT_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  onClick={() => {
                    updateEnvironment(preset.config);
                  }}
                  className="px-3 py-1.5 text-xs rounded bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white transition-colors"
                  title={preset.description}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Click a preset to quickly configure all environment settings
            </p>
          </div>

          {/* Weather */}
          <div className="border border-slate-700 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-slate-300 mb-3">Weather Probabilities</h4>
            <p className="text-xs text-slate-500 mb-3">
              Set the probability of each weather condition at simulation start.
            </p>
            <div className="grid grid-cols-2 gap-4">
              {Object.entries(environmentConfig.weather.conditions).map(
                ([condition, prob]) => (
                  <div key={condition}>
                    <label className="block text-xs text-slate-400 mb-1 capitalize">
                      {condition}: {(prob * 100).toFixed(0)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={prob * 100}
                      onChange={(e) => {
                        const newConditions = {
                          ...environmentConfig.weather.conditions,
                          [condition]: parseInt(e.target.value) / 100,
                        };
                        updateEnvironment({
                          weather: {
                            ...environmentConfig.weather,
                            conditions: newConditions,
                          },
                        });
                      }}
                      className="w-full"
                    />
                  </div>
                )
              )}
            </div>
          </div>

          {/* Asset Availability */}
          <div className="border border-slate-700 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-slate-300 mb-3">
              Asset Availability
            </h4>
            <div className="space-y-4">
              {/* Close Air Support */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm text-slate-300">Close Air Support</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={environmentConfig.assetAvailability.closeAirSupport.available}
                      onChange={(e) =>
                        updateEnvironment({
                          assetAvailability: {
                            ...environmentConfig.assetAvailability,
                            closeAirSupport: {
                              ...environmentConfig.assetAvailability.closeAirSupport,
                              available: e.target.checked,
                            },
                          },
                        })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                {environmentConfig.assetAvailability.closeAirSupport.available && (
                  <div className="pl-4">
                    <label className="block text-xs text-slate-400 mb-1">
                      Probability when requested: {(environmentConfig.assetAvailability.closeAirSupport.probability * 100).toFixed(0)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={environmentConfig.assetAvailability.closeAirSupport.probability * 100}
                      onChange={(e) =>
                        updateEnvironment({
                          assetAvailability: {
                            ...environmentConfig.assetAvailability,
                            closeAirSupport: {
                              ...environmentConfig.assetAvailability.closeAirSupport,
                              probability: parseInt(e.target.value) / 100,
                            },
                          },
                        })
                      }
                      className="w-full"
                    />
                  </div>
                )}
              </div>

              {/* Artillery */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm text-slate-300">Artillery</span>
                  <p className="text-xs text-slate-500">Fire support available</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={environmentConfig.assetAvailability.artillery.available}
                    onChange={(e) =>
                      updateEnvironment({
                        assetAvailability: {
                          ...environmentConfig.assetAvailability,
                          artillery: {
                            ...environmentConfig.assetAvailability.artillery,
                            available: e.target.checked,
                          },
                        },
                      })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {/* MEDEVAC */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm text-slate-300">MEDEVAC</span>
                  <p className="text-xs text-slate-500">Medical evacuation support</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={environmentConfig.assetAvailability.medevac.available}
                    onChange={(e) =>
                      updateEnvironment({
                        assetAvailability: {
                          ...environmentConfig.assetAvailability,
                          medevac: {
                            ...environmentConfig.assetAvailability.medevac,
                            available: e.target.checked,
                          },
                        },
                      })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {/* ISR */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm text-slate-300">ISR</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={environmentConfig.assetAvailability.isr.available}
                      onChange={(e) =>
                        updateEnvironment({
                          assetAvailability: {
                            ...environmentConfig.assetAvailability,
                            isr: {
                              ...environmentConfig.assetAvailability.isr,
                              available: e.target.checked,
                            },
                          },
                        })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                {environmentConfig.assetAvailability.isr.available && (
                  <div className="pl-4">
                    <label className="block text-xs text-slate-400 mb-1">
                      Coverage probability: {(environmentConfig.assetAvailability.isr.probability * 100).toFixed(0)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={environmentConfig.assetAvailability.isr.probability * 100}
                      onChange={(e) =>
                        updateEnvironment({
                          assetAvailability: {
                            ...environmentConfig.assetAvailability,
                            isr: {
                              ...environmentConfig.assetAvailability.isr,
                              probability: parseInt(e.target.value) / 100,
                            },
                          },
                        })
                      }
                      className="w-full"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Friction Events */}
          <div className="border border-slate-700 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-slate-300 mb-3">
              Friction Events
            </h4>
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-sm text-slate-300">Enable Random Friction</span>
                <p className="text-xs text-slate-500">
                  Breakdowns, navigation errors, communication failures
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={environmentConfig.frictionEvents.enabled}
                  onChange={(e) =>
                    updateEnvironment({
                      frictionEvents: {
                        ...environmentConfig.frictionEvents,
                        enabled: e.target.checked,
                      },
                    })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            {environmentConfig.frictionEvents.enabled && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Events per hour: {environmentConfig.frictionEvents.eventsPerHour.toFixed(2)}
                </label>
                <input
                  type="range"
                  min="0"
                  max="50"
                  value={environmentConfig.frictionEvents.eventsPerHour * 100}
                  onChange={(e) =>
                    updateEnvironment({
                      frictionEvents: {
                        ...environmentConfig.frictionEvents,
                        eventsPerHour: parseInt(e.target.value) / 100,
                      },
                    })
                  }
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Low friction</span>
                  <span>High friction</span>
                </div>
              </div>
            )}
          </div>

          {/* Electronic Warfare */}
          <div className="border border-slate-700 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-slate-300 mb-3">
              Electronic Warfare Environment
            </h4>
            <p className="text-xs text-slate-500 mb-3">
              Model enemy EW effects on communications, navigation, and fire control systems.
            </p>

            {/* EW Level Selector */}
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-2">Environment Level</label>
              <div className="flex gap-2">
                {EW_LEVEL_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => updateEnvironment({
                      electronicWarfare: {
                        level: option.value,
                        effects: EW_PRESETS[option.value],
                      }
                    })}
                    className={`px-3 py-1.5 text-xs rounded transition-colors ${
                      ewConfig.level === option.value
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                    }`}
                    title={option.description}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {EW_LEVEL_OPTIONS.find(o => o.value === ewConfig.level)?.description}
              </p>
            </div>

            {/* EW Effects Detail */}
            <div className="space-y-3 border-t border-slate-700 pt-3">
              <h5 className="text-xs font-semibold text-slate-400">Effect Probabilities (per time step)</h5>

              {/* Comms Jamming */}
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Comms Jamming: {(ewConfig.effects.commsJamming * 100).toFixed(0)}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={ewConfig.effects.commsJamming * 100}
                  onChange={(e) => updateEnvironment({
                    electronicWarfare: {
                      ...ewConfig,
                      effects: {
                        ...ewConfig.effects,
                        commsJamming: parseInt(e.target.value) / 100,
                      }
                    }
                  })}
                  className="w-full"
                />
                <p className="text-xs text-slate-600">Coordination penalty, fire support delays</p>
              </div>

              {/* GPS Jamming */}
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  GPS Jamming: {(ewConfig.effects.gpsJamming * 100).toFixed(0)}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={ewConfig.effects.gpsJamming * 100}
                  onChange={(e) => updateEnvironment({
                    electronicWarfare: {
                      ...ewConfig,
                      effects: {
                        ...ewConfig.effects,
                        gpsJamming: parseInt(e.target.value) / 100,
                      }
                    }
                  })}
                  className="w-full"
                />
                <p className="text-xs text-slate-600">Navigation errors, movement delays</p>
              </div>

              {/* Radar/ISR Degradation */}
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Radar/ISR Degradation: {(ewConfig.effects.radarDegradation * 100).toFixed(0)}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={ewConfig.effects.radarDegradation * 100}
                  onChange={(e) => updateEnvironment({
                    electronicWarfare: {
                      ...ewConfig,
                      effects: {
                        ...ewConfig.effects,
                        radarDegradation: parseInt(e.target.value) / 100,
                      }
                    }
                  })}
                  className="w-full"
                />
                <p className="text-xs text-slate-600">Reduced reconnaissance effectiveness</p>
              </div>

              {/* Drone Vulnerability */}
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Drone Vulnerability: {(ewConfig.effects.droneVulnerability * 100).toFixed(0)}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={ewConfig.effects.droneVulnerability * 100}
                  onChange={(e) => updateEnvironment({
                    electronicWarfare: {
                      ...ewConfig,
                      effects: {
                        ...ewConfig.effects,
                        droneVulnerability: parseInt(e.target.value) / 100,
                      }
                    }
                  })}
                  className="w-full"
                />
                <p className="text-xs text-slate-600">Chance of losing UAS to enemy EW</p>
              </div>

              {/* Fire Control Degradation */}
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Fire Control Degradation: {(ewConfig.effects.fireControlDegradation * 100).toFixed(0)}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={ewConfig.effects.fireControlDegradation * 100}
                  onChange={(e) => updateEnvironment({
                    electronicWarfare: {
                      ...ewConfig,
                      effects: {
                        ...ewConfig.effects,
                        fireControlDegradation: parseInt(e.target.value) / 100,
                      }
                    }
                  })}
                  className="w-full"
                />
                <p className="text-xs text-slate-600">Reduced artillery/CAS accuracy</p>
              </div>
            </div>
          </div>

          {/* Drone Threats */}
          <div className="border border-slate-700 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-slate-300 mb-3">
              Drone Threat Environment
            </h4>
            <p className="text-xs text-slate-500 mb-3">
              Model enemy UAS effects: FPV kamikazes, ISR drones, and loitering munitions.
            </p>

            {/* Enable Toggle */}
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-sm text-slate-300">Enable Drone Threats</span>
                <p className="text-xs text-slate-500">
                  Simulate modern drone warfare attrition
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={droneConfig.enabled}
                  onChange={(e) =>
                    updateEnvironment({
                      droneThreats: {
                        ...droneConfig,
                        enabled: e.target.checked,
                      },
                    })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            {droneConfig.enabled && (
              <>
                {/* Threat Level Selector */}
                <div className="mb-4">
                  <label className="block text-xs text-slate-400 mb-2">Threat Level</label>
                  <div className="flex flex-wrap gap-2">
                    {DRONE_LEVEL_OPTIONS.filter(opt => opt.value !== 'none').map((option) => (
                      <button
                        key={option.value}
                        onClick={() => updateEnvironment({
                          droneThreats: {
                            ...droneConfig,
                            level: option.value,
                            fpv: DRONE_THREAT_PRESETS[option.value].fpv,
                            isr: DRONE_THREAT_PRESETS[option.value].isr,
                            loiteringMunitions: DRONE_THREAT_PRESETS[option.value].loiteringMunitions,
                          }
                        })}
                        className={`px-3 py-1.5 text-xs rounded transition-colors ${
                          droneConfig.level === option.value
                            ? 'bg-orange-600 text-white'
                            : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                        }`}
                        title={option.description}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {DRONE_LEVEL_OPTIONS.find(o => o.value === droneConfig.level)?.description}
                  </p>
                </div>

                {/* FPV Kamikaze Drones */}
                <div className="space-y-3 border-t border-slate-700 pt-3 mb-4">
                  <h5 className="text-xs font-semibold text-slate-400">FPV Kamikaze Drones</h5>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Attacks per hour: {droneConfig.fpv.attacksPerHour.toFixed(2)}
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="200"
                      value={droneConfig.fpv.attacksPerHour * 100}
                      onChange={(e) => updateEnvironment({
                        droneThreats: {
                          ...droneConfig,
                          fpv: {
                            ...droneConfig.fpv,
                            attacksPerHour: parseInt(e.target.value) / 100,
                          }
                        }
                      })}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Hit probability: {(droneConfig.fpv.hitProbability * 100).toFixed(0)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={droneConfig.fpv.hitProbability * 100}
                      onChange={(e) => updateEnvironment({
                        droneThreats: {
                          ...droneConfig,
                          fpv: {
                            ...droneConfig.fpv,
                            hitProbability: parseInt(e.target.value) / 100,
                          }
                        }
                      })}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Damage per hit: {(droneConfig.fpv.damagePerHit * 100).toFixed(0)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      value={droneConfig.fpv.damagePerHit * 100}
                      onChange={(e) => updateEnvironment({
                        droneThreats: {
                          ...droneConfig,
                          fpv: {
                            ...droneConfig.fpv,
                            damagePerHit: parseInt(e.target.value) / 100,
                          }
                        }
                      })}
                      className="w-full"
                    />
                    <p className="text-xs text-slate-600">Unit strength loss per successful attack</p>
                  </div>
                </div>

                {/* ISR Drones */}
                <div className="space-y-3 border-t border-slate-700 pt-3 mb-4">
                  <h5 className="text-xs font-semibold text-slate-400">ISR Drones (Enemy Surveillance)</h5>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Area coverage: {(droneConfig.isr.coverage * 100).toFixed(0)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={droneConfig.isr.coverage * 100}
                      onChange={(e) => updateEnvironment({
                        droneThreats: {
                          ...droneConfig,
                          isr: {
                            ...droneConfig.isr,
                            coverage: parseInt(e.target.value) / 100,
                          }
                        }
                      })}
                      className="w-full"
                    />
                    <p className="text-xs text-slate-600">Chance of detection per time step</p>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Detection to fire: {droneConfig.isr.detectionToFireTime.toFixed(1)}h
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="200"
                      value={droneConfig.isr.detectionToFireTime * 100}
                      onChange={(e) => updateEnvironment({
                        droneThreats: {
                          ...droneConfig,
                          isr: {
                            ...droneConfig.isr,
                            detectionToFireTime: parseInt(e.target.value) / 100,
                          }
                        }
                      })}
                      className="w-full"
                    />
                    <p className="text-xs text-slate-600">Time from detection to artillery fire</p>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Artillery damage: {(droneConfig.isr.artilleryDamage * 100).toFixed(0)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      value={droneConfig.isr.artilleryDamage * 100}
                      onChange={(e) => updateEnvironment({
                        droneThreats: {
                          ...droneConfig,
                          isr: {
                            ...droneConfig.isr,
                            artilleryDamage: parseInt(e.target.value) / 100,
                          }
                        }
                      })}
                      className="w-full"
                    />
                    <p className="text-xs text-slate-600">Damage from ISR-directed artillery</p>
                  </div>
                </div>

                {/* Loitering Munitions */}
                <div className="space-y-3 border-t border-slate-700 pt-3 mb-4">
                  <h5 className="text-xs font-semibold text-slate-400">Loitering Munitions (Lancet-type)</h5>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Attacks per hour: {droneConfig.loiteringMunitions.attacksPerHour.toFixed(2)}
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={droneConfig.loiteringMunitions.attacksPerHour * 100}
                      onChange={(e) => updateEnvironment({
                        droneThreats: {
                          ...droneConfig,
                          loiteringMunitions: {
                            ...droneConfig.loiteringMunitions,
                            attacksPerHour: parseInt(e.target.value) / 100,
                          }
                        }
                      })}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Accuracy: {(droneConfig.loiteringMunitions.accuracy * 100).toFixed(0)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={droneConfig.loiteringMunitions.accuracy * 100}
                      onChange={(e) => updateEnvironment({
                        droneThreats: {
                          ...droneConfig,
                          loiteringMunitions: {
                            ...droneConfig.loiteringMunitions,
                            accuracy: parseInt(e.target.value) / 100,
                          }
                        }
                      })}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Damage per hit: {(droneConfig.loiteringMunitions.damagePerHit * 100).toFixed(0)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      value={droneConfig.loiteringMunitions.damagePerHit * 100}
                      onChange={(e) => updateEnvironment({
                        droneThreats: {
                          ...droneConfig,
                          loiteringMunitions: {
                            ...droneConfig.loiteringMunitions,
                            damagePerHit: parseInt(e.target.value) / 100,
                          }
                        }
                      })}
                      className="w-full"
                    />
                    <p className="text-xs text-slate-600">Targets high-value assets (artillery, logistics)</p>
                  </div>
                </div>

                {/* Countermeasures */}
                <div className="space-y-3 border-t border-slate-700 pt-3">
                  <h5 className="text-xs font-semibold text-slate-400">Friendly Countermeasures</h5>

                  {/* SHORAD */}
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm text-slate-300">SHORAD Available</span>
                      <p className="text-xs text-slate-500">Mobile short-range air defense</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={droneConfig.countermeasures.shoradAvailable}
                        onChange={(e) =>
                          updateEnvironment({
                            droneThreats: {
                              ...droneConfig,
                              countermeasures: {
                                ...droneConfig.countermeasures,
                                shoradAvailable: e.target.checked,
                              },
                            },
                          })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
                    </label>
                  </div>

                  {droneConfig.countermeasures.shoradAvailable && (
                    <div className="pl-4 space-y-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Coverage: {(droneConfig.countermeasures.shoradCoverage * 100).toFixed(0)}%
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={droneConfig.countermeasures.shoradCoverage * 100}
                          onChange={(e) => updateEnvironment({
                            droneThreats: {
                              ...droneConfig,
                              countermeasures: {
                                ...droneConfig.countermeasures,
                                shoradCoverage: parseInt(e.target.value) / 100,
                              }
                            }
                          })}
                          className="w-full"
                        />
                        <p className="text-xs text-slate-600">Percent of force under SHORAD protection</p>
                      </div>

                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Effectiveness: {(droneConfig.countermeasures.shoradEffectiveness * 100).toFixed(0)}%
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={droneConfig.countermeasures.shoradEffectiveness * 100}
                          onChange={(e) => updateEnvironment({
                            droneThreats: {
                              ...droneConfig,
                              countermeasures: {
                                ...droneConfig.countermeasures,
                                shoradEffectiveness: parseInt(e.target.value) / 100,
                              }
                            }
                          })}
                          className="w-full"
                        />
                        <p className="text-xs text-slate-600">Chance to defeat incoming drone</p>
                      </div>
                    </div>
                  )}

                  {/* Electronic Jammers */}
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm text-slate-300">Electronic Jammers</span>
                      <p className="text-xs text-slate-500">Counter-UAS jamming systems</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={droneConfig.countermeasures.electronicJammers}
                        onChange={(e) =>
                          updateEnvironment({
                            droneThreats: {
                              ...droneConfig,
                              countermeasures: {
                                ...droneConfig.countermeasures,
                                electronicJammers: e.target.checked,
                              },
                            },
                          })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
                    </label>
                  </div>

                  {droneConfig.countermeasures.electronicJammers && (
                    <div className="pl-4">
                      <label className="block text-xs text-slate-400 mb-1">
                        Jammer effectiveness: {(droneConfig.countermeasures.jammerEffectiveness * 100).toFixed(0)}%
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={droneConfig.countermeasures.jammerEffectiveness * 100}
                        onChange={(e) => updateEnvironment({
                          droneThreats: {
                            ...droneConfig,
                            countermeasures: {
                              ...droneConfig.countermeasures,
                              jammerEffectiveness: parseInt(e.target.value) / 100,
                            }
                          }
                        })}
                        className="w-full"
                      />
                      <p className="text-xs text-slate-600">Reduces drone accuracy</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* TC 7-100 Reference */}
          <div className="border border-blue-700/50 rounded-lg p-4 bg-blue-900/20">
            <h4 className="text-sm font-semibold text-blue-300 mb-2 flex items-center gap-2">
              <AlertTriangle size={16} />
              OPFOR Data Sources
            </h4>
            <ul className="text-xs text-blue-200 space-y-1">
              <li>• TC 7-100.2 Opposing Force Tactics</li>
              <li>• TC 7-100.4 Hybrid Threat Force Structure</li>
              <li>• Worldwide Equipment Guide (WEG)</li>
            </ul>
            <p className="text-xs text-blue-300/70 mt-2">
              All data UNCLASSIFIED / APPROVED FOR PUBLIC RELEASE
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
