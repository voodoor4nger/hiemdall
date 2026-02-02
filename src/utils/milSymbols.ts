import ms from 'milsymbol';

// Type alias for the Symbol class
type MilSymbol = InstanceType<typeof ms.Symbol>;

// ============================================================================
// SIDC CODE REFERENCE (MIL-STD-2525D)
// Format: SSCCCCCCCCCCCCCC (15 characters)
//
// Position 1: Coding Scheme (S = Warfighting)
// Position 2: Affiliation (F = Friendly, H = Hostile, N = Neutral, U = Unknown)
// Position 3-4: Battle Dimension (G = Ground, A = Air, S = Sea)
// Position 5: Status (P = Present, A = Anticipated)
// Position 6-11: Function ID (unit type)
// Position 12-13: Symbol Modifier
// Position 14-15: Echelon/Mobility
// ============================================================================

// --- FRIENDLY UNIT SIDCs ---
export const FRIENDLY_SIDC = {
  // Infantry
  infantry_team: 'SFGPUCI-----A',
  infantry_squad: 'SFGPUCI-----B',
  infantry_platoon: 'SFGPUCI-----C',
  infantry_company: 'SFGPUCI-----D',
  infantry_battalion: 'SFGPUCI-----E',

  // Armor
  armor_platoon: 'SFGPUCA-----C',
  armor_company: 'SFGPUCA-----D',
  armor_battalion: 'SFGPUCA-----E',

  // Mechanized Infantry
  mech_infantry_platoon: 'SFGPUCIZ----C',
  mech_infantry_company: 'SFGPUCIZ----D',
  mech_infantry_battalion: 'SFGPUCIZ----E',

  // Cavalry/Reconnaissance
  cavalry_troop: 'SFGPUCRV----D',
  cavalry_squadron: 'SFGPUCRV----E',
  recon_platoon: 'SFGPUCRR----C',

  // Artillery
  artillery_battery: 'SFGPUCF-----D',
  artillery_battalion: 'SFGPUCF-----E',

  // Engineers
  engineer_platoon: 'SFGPUCE-----C',
  engineer_company: 'SFGPUCE-----D',

  // Support
  support_company: 'SFGPUS------D',
  medical_company: 'SFGPUSM-----D',
} as const;

// --- HOSTILE/ENEMY UNIT SIDCs ---
export const HOSTILE_SIDC = {
  // Motor Rifle / Infantry
  infantry_squad: 'SHGPUCI-----B',
  infantry_platoon: 'SHGPUCI-----C',
  infantry_company: 'SHGPUCI-----D',
  infantry_battalion: 'SHGPUCI-----E',

  // Armor / Tank
  armor_platoon: 'SHGPUCA-----C',
  armor_company: 'SHGPUCA-----D',
  armor_battalion: 'SHGPUCA-----E',

  // Mechanized
  mech_platoon: 'SHGPUCIZ----C',
  mech_company: 'SHGPUCIZ----D',
  mech_battalion: 'SHGPUCIZ----E',
  mech_brigade: 'SHGPUCIZ----F',

  // Reconnaissance
  recon_team: 'SHGPUCRR----A',
  recon_platoon: 'SHGPUCRR----C',

  // Artillery
  artillery_battery: 'SHGPUCF-----D',
  mortar_platoon: 'SHGPUCFM----C',
  mortar_battery: 'SHGPUCFM----D',

  // Air Defense
  ada_platoon: 'SHGPUCD-----C',
  ada_battery: 'SHGPUCD-----D',

  // Special Operations
  spetsnaz_team: 'SHGPUCII----A',

  // Unknown strength
  unknown_unit: 'SHGPU-------',
} as const;

// --- CONTROL MEASURE SIDCs ---
export const CONTROL_MEASURE_SIDC = {
  // Points
  objective: 'GFGPGPO-----',
  checkpoint: 'GFGPGPPD----',
  contact_point: 'GFGPGPPK----',
  coordination_point: 'GFGPGPPC----',
  release_point: 'GFGPGPPR----',
  start_point: 'GFGPGPPS----',

  // Areas
  assembly_area: 'GFGPGPAA----',
  attack_position: 'GFGPGPAP----',
  battle_position: 'GFGPGPPB----',
  engagement_area: 'GFGPGPE-----',

  // Lines
  phase_line: 'GFGPGLP-----',

  // Key terrain / NAI
  nai: 'GFGPGPRI----',
  key_terrain: 'GFGPGPF-----',
  crossing_site: 'GFGPGPOW----',
  supply_point: 'GFGPGPPSS---',
} as const;

// ============================================================================
// SYMBOL GENERATION FUNCTIONS
// ============================================================================

export interface SymbolOptions {
  size?: number;
  designation?: string;
  info?: string;
  direction?: number;
  showFrame?: boolean;
  showFill?: boolean;
}

/**
 * Generate a friendly unit symbol
 */
export function createFriendlyUnitSymbol(
  unitType: keyof typeof FRIENDLY_SIDC,
  options: SymbolOptions = {}
): MilSymbol {
  const sidc = FRIENDLY_SIDC[unitType] || FRIENDLY_SIDC.infantry_company;

  return new ms.Symbol(sidc, {
    size: options.size || 35,
    uniqueDesignation: options.designation || '',
    additionalInformation: options.info || '',
    direction: options.direction,
    fill: options.showFill !== false,
    frame: options.showFrame !== false,
  });
}

/**
 * Generate a hostile/enemy unit symbol
 */
export function createHostileUnitSymbol(
  unitType: keyof typeof HOSTILE_SIDC,
  options: SymbolOptions = {}
): MilSymbol {
  const sidc = HOSTILE_SIDC[unitType] || HOSTILE_SIDC.infantry_company;

  return new ms.Symbol(sidc, {
    size: options.size || 35,
    uniqueDesignation: options.designation || '',
    additionalInformation: options.info || '',
    direction: options.direction,
    fill: options.showFill !== false,
    frame: options.showFrame !== false,
  });
}

/**
 * Generate a control measure symbol
 */
export function createControlMeasureSymbol(
  measureType: keyof typeof CONTROL_MEASURE_SIDC,
  options: SymbolOptions = {}
): MilSymbol {
  const sidc = CONTROL_MEASURE_SIDC[measureType] || CONTROL_MEASURE_SIDC.objective;

  return new ms.Symbol(sidc, {
    size: options.size || 40,
    uniqueDesignation: options.designation || '',
    additionalInformation: options.info || '',
    fill: options.showFill !== false,
    frame: options.showFrame !== false,
  });
}

/**
 * Create a symbol directly from SIDC
 */
export function createSymbolFromSIDC(
  sidc: string,
  options: SymbolOptions = {}
): MilSymbol {
  return new ms.Symbol(sidc, {
    size: options.size || 35,
    uniqueDesignation: options.designation || '',
    additionalInformation: options.info || '',
    direction: options.direction,
    fill: options.showFill !== false,
    frame: options.showFrame !== false,
  });
}

/**
 * Convert symbol to SVG string for React/HTML rendering
 */
export function symbolToSVG(symbol: MilSymbol): string {
  return symbol.asSVG();
}

/**
 * Convert symbol to Canvas for Konva rendering
 */
export function symbolToCanvas(symbol: MilSymbol): HTMLCanvasElement {
  return symbol.asCanvas();
}

/**
 * Get symbol anchor point (center offset)
 */
export function getSymbolAnchor(symbol: MilSymbol): { x: number; y: number } {
  return symbol.getAnchor();
}

/**
 * Get symbol dimensions
 */
export function getSymbolSize(symbol: MilSymbol): { width: number; height: number } {
  return symbol.getSize();
}

// ============================================================================
// MAPPING FUNCTIONS (connect to existing app types)
// ============================================================================

/**
 * Map OPFOR template ID to hostile SIDC type
 */
export function mapOPFORTemplateToSIDC(templateId: string): keyof typeof HOSTILE_SIDC {
  const mapping: Record<string, keyof typeof HOSTILE_SIDC> = {
    // From opforTemplates.ts
    'opfor_recon_team': 'recon_team',
    'opfor_recon_platoon': 'recon_platoon',
    'opfor_mr_squad': 'infantry_squad',
    'opfor_mr_platoon_mtz': 'infantry_platoon',
    'opfor_mr_platoon_mech': 'mech_platoon',
    'opfor_mr_company_mtz': 'infantry_company',
    'opfor_mr_company_mech': 'mech_company',
    'opfor_mr_battalion': 'mech_battalion',
    'opfor_tank_platoon': 'armor_platoon',
    'opfor_tank_company': 'armor_company',
    'opfor_mortar_battery': 'mortar_battery',
    'opfor_artillery_battery': 'artillery_battery',
    'opfor_ada_platoon': 'ada_platoon',
    'opfor_ada_battery': 'ada_battery',
    'opfor_spetsnaz_team': 'spetsnaz_team',

    // PLA templates
    'pla_combined_arms_bn': 'mech_battalion',
    'pla_combined_arms_bde': 'mech_brigade',
    'pla_armor_battalion': 'armor_battalion',

    // Legacy templates from unitTemplates.ts
    'opfor_platoon': 'infantry_platoon',
    'opfor_company': 'infantry_company',
    'opfor_battalion': 'infantry_battalion',
    'opfor_armor_company': 'armor_company',
  };

  return mapping[templateId] || 'unknown_unit';
}

/**
 * Map friendly unit template to SIDC type
 */
export function mapFriendlyTemplateToSIDC(templateId: string): keyof typeof FRIENDLY_SIDC {
  const mapping: Record<string, keyof typeof FRIENDLY_SIDC> = {
    'us_armor_company': 'armor_company',
    'us_armor_battalion': 'armor_battalion',
    'us_mech_company': 'mech_infantry_company',
    'us_mech_battalion': 'mech_infantry_battalion',
    'us_light_company': 'infantry_company',
    'us_cav_troop': 'cavalry_troop',
    'us_cav_squadron': 'cavalry_squadron',
    'us_artillery_battery': 'artillery_battery',
    'us_engineer_company': 'engineer_company',
  };

  return mapping[templateId] || 'infantry_company';
}

/**
 * Map node type to control measure SIDC type
 */
export function mapNodeTypeToSIDC(nodeType: string): keyof typeof CONTROL_MEASURE_SIDC {
  const mapping: Record<string, keyof typeof CONTROL_MEASURE_SIDC> = {
    'objective': 'objective',
    'phase_line': 'phase_line',
    'crossing_site': 'crossing_site',
    'nai': 'nai',
    'assembly_area': 'assembly_area',
    'key_terrain': 'key_terrain',
    'supply_point': 'supply_point',
    'checkpoint': 'checkpoint',
  };

  return mapping[nodeType] || 'objective';
}

/**
 * Get the raw SIDC string for a node type
 */
export function getSIDCForNodeType(nodeType: string): string {
  const measureType = mapNodeTypeToSIDC(nodeType);
  return CONTROL_MEASURE_SIDC[measureType];
}

/**
 * Get the raw SIDC string for a friendly template
 */
export function getSIDCForFriendlyTemplate(templateId: string): string {
  const unitType = mapFriendlyTemplateToSIDC(templateId);
  return FRIENDLY_SIDC[unitType];
}

/**
 * Get the raw SIDC string for an OPFOR template
 */
export function getSIDCForOPFORTemplate(templateId: string): string {
  const unitType = mapOPFORTemplateToSIDC(templateId);
  return HOSTILE_SIDC[unitType];
}
