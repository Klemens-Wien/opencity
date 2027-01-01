import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { leinwand } from './leinwand'
leinwand()
import '../src/interior/orte'
import { kamel } from '../src/fun/kamel'
import * as S from '../src/game/state'
import { landVon } from '../src/game/houseid'
import HAFEN from '../src/reise/hafen.json'
import ORTE from '../src/reise/orte.json'
import WZ from '../src/reise/wahrzeichen.json'
const m = JSON.parse(readFileSync('public/dubai/meta.json', 'utf8')), O = (ORTE as unknown as Record<string, Record<string, { x: number; z: number; nx: number; nz: number }>>).dubai, drin = (x: number, z: number) => x > m.cx0 * m.chunk && x < m.cx1 * m.chunk && z > m.cz0 * m.chunk && z < m.cz1 * m.chunk
describe('Dubai', () => {
  it('Alle Orte liegen auf der Karte und haben eine Tür nach außen', () => { for (const [k, p] of Object.entries(O)) { expect(drin(p.x, p.z), k).toBe(true); expect(Math.hypot(p.nx, p.nz), k).toBeCloseTo(1, 1) } })
  it('Jede Wohnadresse hat einen Platz und gehört zu Dubai', () => { const H = S.PROPS?.filter?.((h: { id: string }) => h.id.startsWith('db_')) ?? []; expect(H.length).toBe(6); for (const h of H) { expect(O[h.id], h.id).toBeTruthy(); expect(landVon(h.id)).toBe('dubai'); expect(h.price).toBeGreaterThan(1e6) } })
  it('Liegeplätze für alle Yachtgrößen, keiner doppelt', () => { const L = Object.values((HAFEN as unknown as Record<string, Record<string, [string, number, number][]>>).dubai).flat(); for (const k of ['giga', 'mega', 'sport', 'klein']) expect(L.filter(l => l[0] === k).length, k).toBeGreaterThan(2); expect(new Set(L.map(l => l[1] + ',' + l[2])).size).toBe(L.length); for (const l of L) expect(drin(l[1], l[2])).toBe(true) })
  it('Wahrzeichen sind vollständig', () => { expect(WZ.burj.length).toBeGreaterThan(30); expect(WZ.royal.length).toBeGreaterThan(10); expect(WZ.atlantis.length).toBe(2) })
  it('Das Kamel ist eine geschlossene Haut und steht auf dem Boden', () => { for (const l of [false, true]) { const g = (kamel(l).children[0] as unknown as { geometry: { index: { array: ArrayLike<number> }; computeBoundingBox(): void; boundingBox: { min: { y: number }; max: { y: number } } } }).geometry, I = g.index.array, E = new Map<string, number>(); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + (k + 1) % 3], s = a < b ? a + ',' + b : b + ',' + a; E.set(s, (E.get(s) ?? 0) + 1) } expect([...E.values()].filter(n => n % 2).length).toBe(0); g.computeBoundingBox(); expect(Math.abs(g.boundingBox.min.y)).toBeLessThan(.06); expect(g.boundingBox.max.y).toBeGreaterThan(l ? 1.3 : 2.1) } })
})
