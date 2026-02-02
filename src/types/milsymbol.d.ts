declare module 'milsymbol' {
  interface SymbolOptions {
    size?: number;
    uniqueDesignation?: string;
    additionalInformation?: string;
    higherFormation?: string;
    staffComments?: string;
    quantity?: string;
    direction?: number;
    fill?: boolean;
    frame?: boolean;
    icon?: boolean;
    colorMode?: string;
    monoColor?: string;
    civilianColor?: boolean;
  }

  class Symbol {
    constructor(sidc: string, options?: SymbolOptions);
    asSVG(): string;
    asCanvas(ratio?: number): HTMLCanvasElement;
    getAnchor(): { x: number; y: number };
    getSize(): { width: number; height: number };
  }

  interface MS {
    Symbol: typeof Symbol;
    addIcons(icons: unknown): void;
    Path2D: unknown;
  }

  const ms: MS;
  export default ms;
  export { Symbol, SymbolOptions };
}
