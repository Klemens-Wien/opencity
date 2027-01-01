import { describe, expect, it } from 'vitest'
import { leinwand } from './leinwand'
leinwand()
import '../src/interior/orte'
import { makeSite, siteDef } from '../src/interior/sites'
import { PROPS } from '../src/game/state'
import { CRAFT, FARBNAMEN } from '../src/air/data'
import { ownLivery, staticCraft } from '../src/air/model'
describe('Helikopterplätze', () => {
  for (const p of PROPS.filter(p => p.price > 2e6 && !/_apart$/.test(p.id)) /* Etagenwohnungen in fremden Häusern haben kein eigenes Dach */) it(`${p.id}: Landeplatz frei und begehbar`, () => {
    const D = siteDef(p.site), s = makeSite(D), m = s.marks.pad; expect(m).toBeTruthy(); expect(p.text).toMatch(/Helikopterplatz/); const y = m.y!, [x, z] = s.toWorld(m.x, m.z)
    expect(s.height(x, z, s.y + y + .5)! - s.y).toBeCloseTo(y, 2); expect(s.uses.some(u => u.act === 'heliheim')).toBe(true)
    // Kein festes Hindernis im Rotorkreis
    for (const q of s.coll) { if (q.y1 < y + .3 || q.y0 > y + 6) continue; const dx = Math.max(q.x0 - m.x, 0, m.x - q.x1), dz = Math.max(q.z0 - m.z, 0, m.z - q.z1); expect(Math.hypot(dx, dz), JSON.stringify(q)).toBeGreaterThan(5.2) }
    // Obere Plätze sind mit dem Lift erreichbar, in beide Richtungen
    if (y > 2) { const L = s.uses.filter(u => u.act === 'heben' && /Glaslift/.test(u.label)); expect(L.length).toBe(2); for (const u of L) { const a = u.arg, [X, Z] = s.toWorld(a.x, a.z); expect(Math.abs(s.height(X, Z, s.y + a.y + .3)! - s.y - a.y), u.label).toBeLessThan(.25); expect(s.coll.some(q => a.x > q.x0 - .25 && a.x < q.x1 + .25 && a.z > q.z0 - .25 && a.z < q.z1 + .25 && q.y0 < a.y + 1.5 && q.y1 > a.y + .3), u.label + ' frei').toBe(false) } }
  })
  it('Alle Muster lassen sich bauen und jede Farbe hat einen Namen', () => { for (const m of CRAFT) { expect(staticCraft(m, ownLivery(m, m.col[0], 'OE-TST')).children.length).toBeGreaterThan(0); for (const c of m.col) expect(FARBNAMEN[c], m.id).toBeTruthy() } })
  it('Der Rotorsalon stellt VIP-Muster aus und hat einen Landeplatz', () => { const s = makeSite(siteDef('heli1')); expect(s.marks.pad).toBeTruthy(); for (const a of ['helikauf', 'heliprobe', 'bar', 'sit']) expect(s.uses.some(u => u.act === a), a).toBe(true) })
})
