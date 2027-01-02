import type { MK } from './build'
/** Einrichtungslinien für Wohnungen, Yachten und Jets: dieselben Möbel in anderen Stoffen, Hölzern und Steinen */
export interface Linie { id: string; n: string; x: string; /** Austausch der Werkstoffe */ t: Partial<Record<MK, MK>>; /** Leder, Boden, Holz für Flugzeugkabinen */ jet: [number, number, number]; holz: MK; wand: number }
export const LINIEN: Linie[] = [
  { id: 'werk', n: 'Originalzustand', x: 'So, wie das Haus es geplant hat', t: {}, jet: [0, 0, 0], holz: 'nuss', wand: 0 },
  { id: 'riviera', n: 'Riviera', x: 'Helles Leder, Eiche und weißer Marmor', t: { nuss: 'eiche', wenge: 'eiche', lederS: 'lederW', leder: 'lederW', samt: 'stoffC', bord: 'stoffC', stoffB: 'stoffC', stoffG: 'lederW', nero: 'marmor', teppichB: 'teppich' }, jet: [0xf2e9da, 0xcfbf9f, 0xb89468], holz: 'eiche', wand: 0xf7f3ea },
  { id: 'club', n: 'Herrenklub', x: 'Cognacleder, dunkles Holz und Messing', t: { eiche: 'nuss', lederW: 'leder', lederS: 'leder', stoffC: 'leder', stoffG: 'samt', stoffB: 'samt', marmor: 'nero', chrom: 'gold', teppich: 'teppichB' }, jet: [0x8a4f2a, 0x2c2018, 0x4a2c18], holz: 'nuss', wand: 0xe0d0b4 },
  { id: 'nacht', n: 'Mitternacht', x: 'Schwarzes Leder, Wenge und Gold', t: { eiche: 'wenge', nuss: 'wenge', lederW: 'lederS', leder: 'lederS', stoffC: 'stoffB', stoffG: 'stoffB', samt: 'stoffB', marmor: 'nero', chrom: 'gold', teppich: 'teppichB' }, jet: [0x1e1f24, 0x16181d, 0x2a1e18], holz: 'wenge', wand: 0x9aa0aa },
  { id: 'smaragd', n: 'Smaragd', x: 'Grüner Samt, Nuss und Gold', t: { wenge: 'nuss', lederS: 'samt', lederW: 'samt', leder: 'samt', stoffB: 'samt', stoffG: 'samt', stoffC: 'samt', bord: 'samt', chrom: 'gold' }, jet: [0x23493d, 0xb8a684, 0x6a4020], holz: 'nuss', wand: 0xf0e8d6 }
]
export const linieVon = (id?: string) => LINIEN.find(l => l.id === id) ?? LINIEN[0]
