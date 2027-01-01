import { expect, test } from 'vitest'
import { leinwand } from './leinwand'
leinwand()
import '../src/interior/orte'
import { Site } from '../src/interior/build'
import { SITES, makeSite, siteDef } from '../src/interior/sites'
import { TYPEN, bauen, gangway } from '../src/fun/yachtbau'
import * as S from '../src/game/state'
import HAFEN from '../src/reise/hafen.json'
for (const T of TYPEN) test(`${T.name}: alle Plätze an Bord sind begehbar, das Schiff bleibt in seinen Maßen`, () => {
  const s = new Site('probe', 100, 50, 200, .7); bauen(s, T, T.farben[0], 'Probe'); expect(s.marks.in).toBeTruthy(); expect(s.uses.some(u => u.arg === 'steuer')).toBe(true); for (const u of s.uses) { const [x, z] = s.toWorld(u.x, u.z), y = s.y + (u.y ?? 0); const h = s.height(x, z, y + .3); expect(h, u.label).not.toBeNull(); expect(Math.abs(h! - y), u.label).toBeLessThan(1.3) }
  const { g } = s.merged(); g!.computeBoundingBox(); const b = g!.boundingBox!; expect(b.max.x).toBeLessThan(T.B / 2 + 1.6); expect(b.min.x).toBeGreaterThan(-T.B / 2 - 1.6); expect(b.max.z).toBeLessThan(T.L / 2 + 1.5); expect(b.min.z).toBeGreaterThan(-T.L / 2 - 2.5)
  const q = new Site('steg', 0, 0, 0, 0); gangway(q, T, 1.5); expect(q.floors[0].y).toBe(1.5)
})
test('Jede Klasse hat genug Liegeplätze', () => { const n: Record<string, number> = {}; for (const L of Object.values(HAFEN.riviera)) for (const p of L as unknown as [string][]) n[p[0]] = (n[p[0]] ?? 0) + 1; for (const k of ['klein', 'sport', 'mega', 'giga']) expect(n[k], k).toBeGreaterThan(3) })
test('Yachtgeschäft: Beratung zu jedem Modell, Bar und Ausgang', () => { const D = siteDef('yachthaus'); expect(SITES.includes(D)).toBe(true); const s = makeSite(D); for (const t of ['etoile', 'serenata', 'tramontana', 'aurelia', undefined]) expect(s.uses.some(u => u.act === 'yachthaus' && u.arg === t), String(t)).toBe(true); expect(s.uses.some(u => u.act === 'exit')).toBe(true); expect(s.npc.length).toBeGreaterThan(3) })
test('Charter endet von selbst, eigene Yachten kosten täglich und zählen zum Vermögen', () => { const s = S.newState('T'); for (const T of TYPEN) S.WERT.boot[T.id] = T.price; const w = S.wealth(s); s.yacht = [{ uid: 1, id: 'serenata', color: 0, name: 'A', welt: 'riviera', platz: 1, bis: s.day }, { uid: 2, id: 'aurelia', color: 0, name: 'B', welt: 'riviera', platz: 2 }]; expect(S.wealth(s) - w).toBeCloseTo(690000 * .8, -2); expect(S.yachtKosten(s.yacht[0])).toBe(0); expect(S.yachtKosten(s.yacht[1])).toBeGreaterThan(50); S.nextDay(s); S.nextDay(s); expect(s.yacht.map(y => y.uid)).toEqual([2]) })
