// Zeichenfläche für Bilder und Tafeln: hier zählt nur die Begehbarkeit
const ctx: any = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? (_a: number, _b: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'canvas' ? {} : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
/** Erst nach den Importen rufen, sonst hält sich das Spiel für eine Webseite */
export const leinwand = () => { (globalThis as any).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) } }
