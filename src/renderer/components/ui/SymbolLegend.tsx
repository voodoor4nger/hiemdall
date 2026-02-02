import { FriendlyUnitSymbol, HostileUnitSymbol, ControlMeasureSymbol } from '../symbols/MilSymbol';

interface LegendItemProps {
  label: string;
  children: React.ReactNode;
}

function LegendItem({ label, children }: LegendItemProps) {
  return (
    <div className="flex items-center gap-2 bg-slate-700/50 rounded px-2 py-1.5">
      <div className="flex-shrink-0">{children}</div>
      <span className="text-slate-300 text-xs">{label}</span>
    </div>
  );
}

interface SymbolLegendProps {
  className?: string;
  compact?: boolean;
}

/**
 * Military symbol legend showing common symbols used in the application
 */
export function SymbolLegend({ className = '', compact = false }: SymbolLegendProps) {
  const symbolSize = compact ? 20 : 25;

  return (
    <div className={`bg-slate-800 rounded-lg p-4 text-sm ${className}`}>
      <h4 className="font-semibold text-white mb-3">Symbol Legend</h4>

      <div className="space-y-4">
        {/* Control Measures */}
        <div>
          <div className="text-slate-400 text-xs mb-2 uppercase tracking-wide">Control Measures</div>
          <div className="flex flex-wrap gap-2">
            <LegendItem label="Objective">
              <ControlMeasureSymbol measureType="objective" size={symbolSize} />
            </LegendItem>
            <LegendItem label="NAI">
              <ControlMeasureSymbol measureType="nai" size={symbolSize} />
            </LegendItem>
            <LegendItem label="Assembly Area">
              <ControlMeasureSymbol measureType="assembly_area" size={symbolSize} />
            </LegendItem>
            <LegendItem label="Crossing Site">
              <ControlMeasureSymbol measureType="crossing_site" size={symbolSize} />
            </LegendItem>
            {!compact && (
              <>
                <LegendItem label="Checkpoint">
                  <ControlMeasureSymbol measureType="checkpoint" size={symbolSize} />
                </LegendItem>
                <LegendItem label="Key Terrain">
                  <ControlMeasureSymbol measureType="key_terrain" size={symbolSize} />
                </LegendItem>
              </>
            )}
          </div>
        </div>

        {/* Friendly Units */}
        <div>
          <div className="text-slate-400 text-xs mb-2 uppercase tracking-wide">Friendly Forces (Blue)</div>
          <div className="flex flex-wrap gap-2">
            <LegendItem label="Infantry">
              <FriendlyUnitSymbol unitType="infantry_company" size={symbolSize} />
            </LegendItem>
            <LegendItem label="Armor">
              <FriendlyUnitSymbol unitType="armor_company" size={symbolSize} />
            </LegendItem>
            <LegendItem label="Mech Infantry">
              <FriendlyUnitSymbol unitType="mech_infantry_company" size={symbolSize} />
            </LegendItem>
            <LegendItem label="Cavalry">
              <FriendlyUnitSymbol unitType="cavalry_troop" size={symbolSize} />
            </LegendItem>
            {!compact && (
              <>
                <LegendItem label="Artillery">
                  <FriendlyUnitSymbol unitType="artillery_battery" size={symbolSize} />
                </LegendItem>
                <LegendItem label="Engineer">
                  <FriendlyUnitSymbol unitType="engineer_company" size={symbolSize} />
                </LegendItem>
              </>
            )}
          </div>
        </div>

        {/* Enemy Units */}
        <div>
          <div className="text-slate-400 text-xs mb-2 uppercase tracking-wide">Enemy Forces (Red)</div>
          <div className="flex flex-wrap gap-2">
            <LegendItem label="Motor Rifle">
              <HostileUnitSymbol unitType="infantry_company" size={symbolSize} />
            </LegendItem>
            <LegendItem label="Tank">
              <HostileUnitSymbol unitType="armor_company" size={symbolSize} />
            </LegendItem>
            <LegendItem label="Mechanized">
              <HostileUnitSymbol unitType="mech_company" size={symbolSize} />
            </LegendItem>
            <LegendItem label="Recon">
              <HostileUnitSymbol unitType="recon_platoon" size={symbolSize} />
            </LegendItem>
            {!compact && (
              <>
                <LegendItem label="Artillery">
                  <HostileUnitSymbol unitType="artillery_battery" size={symbolSize} />
                </LegendItem>
                <LegendItem label="ADA">
                  <HostileUnitSymbol unitType="ada_battery" size={symbolSize} />
                </LegendItem>
              </>
            )}
          </div>
        </div>

        {/* Echelon Indicators */}
        {!compact && (
          <div>
            <div className="text-slate-400 text-xs mb-2 uppercase tracking-wide">Echelon Indicators</div>
            <div className="grid grid-cols-3 gap-2 text-xs text-slate-400">
              <div className="flex items-center gap-1">
                <span className="font-mono">|</span> Team
              </div>
              <div className="flex items-center gap-1">
                <span className="font-mono">||</span> Section
              </div>
              <div className="flex items-center gap-1">
                <span className="font-mono">|||</span> Platoon
              </div>
              <div className="flex items-center gap-1">
                <span className="font-mono">|</span> Company
              </div>
              <div className="flex items-center gap-1">
                <span className="font-mono">||</span> Battalion
              </div>
              <div className="flex items-center gap-1">
                <span className="font-mono">X</span> Brigade
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reference note */}
      <div className="mt-4 pt-3 border-t border-slate-700">
        <p className="text-xs text-slate-500">
          Symbols per MIL-STD-2525D / APP-6D
        </p>
      </div>
    </div>
  );
}

/**
 * Compact inline legend for use in toolbars
 */
export function CompactSymbolLegend({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 text-xs ${className}`}>
      <div className="flex items-center gap-1">
        <div className="w-3 h-3 bg-blue-500 rounded-sm" />
        <span className="text-slate-400">Friendly</span>
      </div>
      <div className="flex items-center gap-1">
        <div className="w-3 h-3 bg-red-500 transform rotate-45" />
        <span className="text-slate-400">Enemy</span>
      </div>
      <div className="flex items-center gap-1">
        <div className="w-3 h-3 border border-green-500" />
        <span className="text-slate-400">Control</span>
      </div>
    </div>
  );
}
