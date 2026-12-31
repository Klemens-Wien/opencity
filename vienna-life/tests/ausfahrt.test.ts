import { expect, test } from 'vitest'
import * as M from '../src/game/liebe'
import * as S from '../src/game/state'
import { SEHENS, TOUREN } from '../src/game/ausfahrt'
import { viersitzig } from '../src/game/fahrt'
import { SITES } from '../src/interior/sites'
import '../src/interior/orte'
import { TISCHE } from '../src/interior/luxus'
test('Jede Station einer Runde gibt es, mit Blickpunkt vor dem Bauwerk und vollständigen Texten', () => {
  expect(new Set(SEHENS.map(q => q.id)).size).toBe(SEHENS.length); for (const t of TOUREN) { expect(t.S.length, t.id).toBeGreaterThan(1); for (const id of t.S) expect(SEHENS.some(q => q.id === id), id).toBe(true) }
  for (const q of SEHENS) { const d = Math.hypot(q.vx - q.x, q.vz - q.z); expect(d, q.id).toBeGreaterThan(20); expect(d, q.id).toBeLessThan(130); expect(q.h).toBeGreaterThan(15); for (const t of [q.nah, q.ort, q.mehr, ...q.paar]) { expect(t.length, q.id).toBeGreaterThan(12); expect(/[.!?]$/.test(t), t).toBe(true) } }
})
test('Die Stretchlimousine hat hinten Platz, ein Zweisitzer nicht', () => { expect(viersitzig('belvedere')).toBe(true); expect(viersitzig('saetta')).toBe(false) })
test('Das Dachrestaurant gehört zum Grand Hotel und hat drei Fenstertische', () => { const D = SITES.find(s => s.id === 'kaiserblick')!; expect(D.place).toBe('grandhotel'); expect(TISCHE).toHaveLength(3); for (const [x, z] of TISCHE) { expect(Math.abs(x)).toBeLessThan(D.w / 2 - 1); expect(z).toBeLessThan(D.d / 2) } })
test('Als Paar wohnt ihr sofort zusammen, wenn es ein Zuhause gibt', () => { const s = S.newState('T'); s.home = 'start'; M.gegen(s); const b = M.herz(s, 'amelie', () => 0)!; b.sym = 80; M.zusammen(s, b); expect(b.wohnt).toBe(true); expect(M.partner(s)?.id).toBe('amelie'); const o = S.newState('T'); o.home = ''; const c = M.herz(o, 'amelie', () => 0)!; M.zusammen(o, c); expect(c.wohnt).toBeFalsy() })
test('Plaudern: Fragen zu jeder Person, Zuneigung höchstens viermal am Tag', () => {
  const s = S.newState('T'), b = M.herz(s, 'amelie', () => 0)!; b.sym = 40; for (let i = 0; i < 40; i++) { const q = M.plauderei(b); expect(q.t.length).toBeGreaterThan(5); expect(q.O.length).toBeGreaterThan(1) }
  let n = b.sym; for (let i = 0; i < 4; i++) { expect(M.geplaudert(s, b, 6)).toBeGreaterThan(0); expect(b.sym).toBeGreaterThan(n); n = b.sym } expect(M.geplaudert(s, b, 6)).toBe(0); expect(b.sym).toBe(n); s.day++; expect(M.geplaudert(s, b, 6)).toBeGreaterThan(0)
})
