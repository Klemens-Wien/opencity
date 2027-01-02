/** Schlüssel und Eckdaten der frei begehbaren Häuser und Läden. Alles ergibt sich aus der Lage, daher braucht der Spielstand nur den Schlüssel. */
export interface HouseKey { shop: boolean; x: number; y: number; z: number; nx: number; nz: number; style: number; seed: number; F: number; H: number; unit: number; kind: number; w: number; /** Land, in dem das Haus steht, als Nummer */ land?: number; /** Öffentliches Gebäude: 10 Kirche … 16 Halle */ art?: number; /** Eingangshalle des Hauses */ foyer?: boolean }
import { WELT, WELTEN } from '../reise/ziel'
const D = 1800 / Math.PI
/** Häuser außerhalb Wiens tragen ihr Land in der x-Koordinate, damit derselbe Schlüssel nie zwei Orte meint */
const IDX = Math.max(0, WELTEN.findIndex(w => w.id === WELT.id)), LAND = 1e7, lx = (x: number) => Math.round(x * 10) + IDX * LAND
/** In welchem Land eine Adresse liegt */
export const landVon = (id: string): string => { const m = /^(rv|en|zh|db|ld|ny|pa|kb|lc|as|hk)_/.exec(id); if (m) return ({ rv: 'riviera', en: 'engadin', zh: 'zuerich', db: 'dubai', ld: 'london', ny: 'newyork', pa: 'paris', kb: 'kitz', lc: 'lech', as: 'aspen', hk: 'hongkong' } as Record<string, string>)[m[1]]; if (id === 'suite') return WELT.id; const h = /^[hflo]_(-?\d+)_/.exec(id); return h ? WELTEN[Math.round(+h[1] / LAND)]?.id ?? 'wien' : 'wien' }
export const houseId = (k: Omit<HouseKey, 'shop' | 'unit' | 'kind' | 'w'>, unit = 0) => ['h', lx(k.x), Math.round(k.y * 10), Math.round(k.z * 10), Math.round(Math.atan2(k.nx, k.nz) * D), k.style, k.seed, k.F, Math.round(k.H * 10), unit].join('_')
export const shopId = (k: Pick<HouseKey, 'x' | 'y' | 'z' | 'nx' | 'nz' | 'kind' | 'seed' | 'w'>) => ['l', lx(k.x), Math.round(k.y * 10), Math.round(k.z * 10), Math.round(Math.atan2(k.nx, k.nz) * D), k.kind, k.seed & 255, Math.round(k.w * 10)].join('_')
export const oeffId = (k: Pick<HouseKey, 'x' | 'y' | 'z' | 'nx' | 'nz' | 'seed' | 'H'>, art: number) => ['o', lx(k.x), Math.round(k.y * 10), Math.round(k.z * 10), Math.round(Math.atan2(k.nx, k.nz) * D), art, k.seed, Math.round(k.H * 10)].join('_')
/** Welche Art öffentliches Gebäude ist das? 0 = Wohnhaus oder Büro */
export const artOf = (style: number, art = 0) => art >= 10 && art <= 15 ? art : style === 11 ? 16 : 0
export function parseHouse(id: string): HouseKey | null {
  if (!/^([hf](_-?\d+){9}|[lo](_-?\d+){7})$/.test(id)) return null; const v = id.split('_').slice(1).map(Number), a = v[3] / D, land = Math.round(v[0] / LAND), b = { land, x: (v[0] - land * LAND) / 10, y: v[1] / 10, z: v[2] / 10, nx: Math.sin(a), nz: Math.cos(a) }
  if (id[0] === 'o') return { shop: false, ...b, style: 0, art: v[4], seed: v[5], H: v[6] / 10, F: 1, unit: 0, kind: 0, w: 0 }
  return id[0] === 'h' || id[0] === 'f' ? { foyer: id[0] === 'f', shop: false, ...b, style: v[4], seed: v[5], F: v[6], H: v[7] / 10, unit: v[8], kind: 0, w: 0 } : { shop: true, ...b, style: 0, kind: v[4], seed: v[5], w: v[6] / 10, F: 1, H: 4, unit: 0 }
}
/** Zufallsfolge, für dieselbe Wohnung immer gleich */
export const rng = (seed: number) => { let s = (Math.abs(Math.round(seed)) * 48271 + 11) % 2147483647 || 7; const f = () => (s = s * 16807 % 2147483647) / 2147483647; f(); f(); return f }
export const houseSeed = (k: HouseKey) => k.seed * 131 + k.unit * 977 + Math.round(k.x * 3 + k.z * 7)
export type Look = 'altbau' | 'gemeinde' | 'neubau' | 'haus' | 'buero'
export const lookOf = (style: number): Look => style <= 4 || style === 13 ? 'altbau' : style === 5 || style === 6 ? 'gemeinde' : style === 8 || style === 9 ? 'buero' : style === 10 ? 'haus' : 'neubau'
/** Raummaße einer Wohnung */
export function size(k: HouseKey) { const R = rng(houseSeed(k)), l = lookOf(k.style); const w = l === 'altbau' ? 8.2 + R() * 2.2 : l === 'gemeinde' ? 7.4 + R() * 1 : l === 'haus' ? 9 + R() * 1.6 : l === 'buero' ? 10.6 : 8 + R() * 2, d = l === 'altbau' ? 10.6 + R() * 1.8 : l === 'gemeinde' ? 9.6 + R() : l === 'buero' ? 9.6 : 9.8 + R() * 1.6; return { w: Math.round(w * 10) / 10, d: Math.round(d * 10) / 10, h: l === 'altbau' ? 3.5 : l === 'buero' ? 3 : 2.75 } }
/** Kaufpreis: Größe, Lage zum Zentrum, Stockwerk und Baualter */
export function housePrice(k: HouseKey) { const s = size(k), m2 = Math.round(s.w * s.d * .92), c = Math.hypot(k.x, k.z), l = lookOf(k.style), q = 4300 + 11500 * Math.exp(-((c / 2600) ** 2)); return { m2, price: Math.round(m2 * q * (l === 'altbau' ? 1.12 : l === 'gemeinde' ? .8 : l === 'haus' ? 1.3 : 1) * (1 + k.unit * .02) * ([1, 2.4, 1.9, 1.6, .9][k.land ?? IDX] ?? 1) / 1000) * 1000 } }
const NAMES = ['Gruber', 'Huber', 'Wagner', 'Pichler', 'Steiner', 'Novak', 'Yılmaz', 'Berger', 'Leitner', 'Jovanović', 'Hofer', 'Horvath', 'Eder', 'Fuchs', 'Kovač', 'Schuster', 'Maurer', 'Brandstätter', 'Haas', 'Lehner', 'Demir', 'Winkler', 'Svoboda', 'Kratochwil', 'Petrović', 'Zauner']
export const resident = (k: HouseKey) => NAMES[Math.floor(rng(houseSeed(k) + 5)() * NAMES.length)]
export const floorName = (u: number) => u === 0 ? 'Erdgeschoß' : u + '. Stock'
/** Bis zu sechs Wohnungen je Haus; das Einfamilienhaus hat nur eine */
export const units = (k: HouseKey) => lookOf(k.style) === 'haus' ? 1 : Math.max(1, Math.min(6, k.F))
