/** Gemeinsame Konstanten von Weltcompiler, Worker und Laufzeit. */
export const CH = 256, Q = 50, GRID = 8
/** Ausdehnung der geladenen Welt in Chunks; Reiseziele setzen sie vor allem anderen über setFormat */
export let CX0 = -55, CX1 = 72, CZ0 = -35, CZ1 = 56, HW = 4065, HH = 2913; export const RG = 8
/** Höhenstufe in Metern und Teiler für Haus- und Brückenhöhen */
export let HS = .01, HY = 50, WIEN = true, MEER = false, FLUSS = 0
/** Wasserspiegel: am Meer bleibt er bis an die Kaimauer waagrecht. Maßgeblich ist das tiefste Gelände der Umgebung, damit das Wasser an Steilufern nicht mit dem Hang ansteigt; Bäche im Hinterland folgen dem Gelände */
export const spiegel = (T: (x: number, z: number) => number, x: number, z: number) => { let h = T(x, z); if (!MEER) { if (h < FLUSS) for (const r of [10, 18]) for (let i = 0; i < 8; i++) h = Math.min(h, T(x + Math.cos(i * .7854) * r, z + Math.sin(i * .7854) * r)); return h - 1.1 } if (h > 121) for (const r of [24, 48]) for (let i = 0; i < 8; i++) h = Math.min(h, T(x + Math.cos(i * .7854) * r, z + Math.sin(i * .7854) * r)); const d = h - 120; return d >= 6 ? h - 1.1 : 118.9 + Math.max(0, d - 2) * 1.5 }
export interface Format { cx0: number; cx1: number; cz0: number; cz1: number; hs: number; hy: number; wien: boolean; meer?: boolean; /** Stadtfluss zwischen Kaimauern: Spiegel bis zur Mauer waagrecht. Wert: Höhe, über der nur noch Brunnen und Teiche liegen */ fluss?: number }
export function setFormat(f: Format) { CX0 = f.cx0; CX1 = f.cx1; CZ0 = f.cz0; CZ1 = f.cz1; HS = f.hs; HY = f.hy; WIEN = f.wien; MEER = !!f.meer; FLUSS = f.fluss ?? 0; HW = (CX1 - CX0) * CH / GRID + 1; HH = (CZ1 - CZ0) * CH / GRID + 1 }
export const CURB = 0.13
/** Rand des Höhenausschnitts, den ein Worker je Chunk bekommt (in Gitterzellen) */
/** Dachhöhen: Raster von 2 m, um 64 m über den Chunk hinaus */
export const TM = 64, TN = (CH + 2 * TM) / 2
export const HM = 56, HN = CH / GRID + 1 + 2 * HM
export const FAC = ['rich_g','rich_p0','rich_p1','rich_u','rich_t','plain_g','plain_u','plain_t','bar_g','bar_p','bar_u','bied_u','jug_g','jug_u','post_u','gem_u','mod_u0','mod_u1','off_g','off_u','cur_u','shop0','shop1','shop2','door0','door1','house_u','ind0','ind1','shed','ash','lancet','blind','green'] as const
export const ROOF0 = FAC.length            // Dachlayer folgen auf die Fassadenlayer
export const L = Object.fromEntries(FAC.map((n, i) => [n, i])) as Record<(typeof FAC)[number], number>
export const enum Surf { Asphalt, Setts, Slabs, Side, Grass, Forest, Gravel, Water, Field, Sand, Pitch, Vine, Ballast, Tarmac, Apron, Fels, Eis, Piste }
export interface Buf { [k: string]: ArrayBufferView }
export interface ChunkOut {
  /** Dachhöhe über 100 m in cm, 0 = frei */ tops?: Uint16Array
  /** 0 voll, 1 mittel, 2 fern, 3 wie 1 mit Boden für den Blick aus der Luft */
  cx: number; cz: number; lod: number
  wall?: Buf; ground?: Buf; mark?: Buf; rail?: Buf; water?: Buf
  surf?: Uint8Array; props?: Float32Array; edges?: Float32Array; decks?: { w: number; c: number; p: Float32Array }[]
  /** Wandstücke für plastische Fassadenteile, siehe facade.ts */ fac?: Float32Array
  shops?: Float32Array; /** Haustore: x, y, z, Normale x/z, Stil, Zahl, Geschoße, Höhe, Art des Hauses */ doors?: Float32Array; /** Schutzwege: x, z, Fahrtrichtung x/z, Breite */ zebra?: Float32Array; trees?: Float32Array; ms: number
}
