import { expect, test } from 'vitest'
import * as S from '../src/game/state'
import * as M from '../src/game/liebe'
import * as H from '../src/game/haustier'
import * as P from '../src/game/paar'
import { Hund, BAU, type Haltung } from '../src/world/hund'
import * as THREE from 'three'
const neu = () => { const s = S.newState('Test Person'); s.bank = 1e8; M.liebe(s).sucht = 'f'; return s }
const paar = (s: S.State, id = 'hanna') => { const b = M.herz(s, id, () => 0)!; M.zusammen(s, b); b.sym = 70; return b }
test('Jede Hunderasse hat Regeln und einen Körper', () => { expect(H.RASSEN.map(r => r.id).sort()).toEqual(Object.keys(BAU).sort()); for (const r of H.RASSEN) { expect(r.preis).toBeGreaterThan(0); expect(r.namen).toHaveLength(3) } })
test('Hund: einziehen, füttern, üben, Runde drehen', () => {
  const s = neu(), t = H.einzug(s, 'golden', '  Bruno '); expect(t.n).toBe('Bruno'); expect(H.einzug(neu(), 'dackel', ' ').n).toBe('Waldi')
  t.satt = .2; expect(H.fuettern(t, 2)).toBe(true); expect(t.satt).toBe(1); expect(H.fuettern(t, 0)).toBe(false)
  expect(H.lernbar(t, 'rolle')).toBe(false); let n = 0; while (!H.ueben(t, 'sitz', .8) && n < 20) n++; expect(n).toBeLessThan(5); expect(H.gelernt(t, 'sitz')).toBe(true); expect(H.ueben(t, 'sitz', 1)).toBe(false)
  let rund = 0, fund = 0; for (let i = 0; i < 400; i++) { const o = H.laufen(s, 12, Math.random); if (o.rund) rund++; if (o.fund) fund++ } expect(rund).toBe(1); expect(fund).toBeGreaterThan(0); expect(t.km).toBeCloseTo(4.8, 3)
  const b = t.bind; for (let i = 0; i < 9; i++) H.streicheln(s, t); expect(t.bind - b).toBeLessThan(7); expect(H.eisbrecher(s)).toBeGreaterThan(.5); t.mit = false; expect(H.eisbrecher(s)).toBe(0)
})
test('Vernachlässigt: Hund leidet nie ernsthaft, Werte bleiben im Rahmen', () => { const s = neu(), t = H.einzug(s, 'husky', 'Luna'); for (let i = 0; i < 60; i++) S.nextDay(s); expect(s.hund).toBe(t); for (const w of [t.satt, t.spass]) { expect(w).toBeGreaterThanOrEqual(0); expect(w).toBeLessThanOrEqual(1) } expect(t.satt).toBeGreaterThan(0); expect(t.bind).toBeGreaterThanOrEqual(0) })
test('Streit blockiert Küsse, lässt sich immer klären und endet mit mehr Vertrauen', () => {
  for (const g of ['vergessen', 'eifersucht', 'arbeit', 'hoeren'] as P.Grund[]) { const s = neu(), b = paar(s), T = P.streitText(g); P.gesch(b).streit = { d: s.day, grund: g, n: 0 }; expect(P.streitet(b)).toBe(true); expect(T.R.length).toBeGreaterThan(1); for (const r of T.R) expect(Math.max(...r.O.map(o => o.w))).toBeGreaterThanOrEqual(2); expect(P.streitEnde(s, b, 0)).toBe(false); expect(P.streitet(b)).toBe(true); expect(P.streitEnde(s, b, T.R.reduce((a, r) => a + Math.max(...r.O.map(o => o.w)), 0))).toBe(true); expect(P.streitet(b)).toBe(false) }
})
test('Kapitel kommen von selbst, nie zwei zugleich, und nur in einer Beziehung', () => {
  const s = neu(); paar(s); const A = new Set<string>(); for (let i = 0; i < 400; i++) { s.day++; const b = M.partner(s); if (!b) break; b.k = s.day; b.sym = 70; P.paarNacht(s); const g = P.gesch(b); if (g.streit) { A.add('streit'); P.streitEnde(s, b, 99) } if (g.neu) { A.add(g.neu.art); g.neu = undefined } } expect(A.size).toBeGreaterThan(3)
  const l = neu(); for (let i = 0; i < 30; i++) { l.day++; expect(P.paarNacht(l)).toHaveLength(0) }
})
test('Familie: feste Namen, gute Antworten bringen den Segen und erleichtern den Antrag', () => {
  for (const p of M.PERSONEN) { const a = P.familie(p); expect(a).toHaveLength(3); expect(P.familie(p)).toEqual(a) }
  const s = neu(), b = paar(s), v = M.antragAb(b), Q = P.tischfragen(s, b, true); expect(Q.length).toBeGreaterThan(2); for (const q of Q) { expect(q.O.length).toBeGreaterThan(1); expect(q.wer).toBeLessThan(3) } expect(P.familienessen(s, b, Q.length * 3, Q.length * 3)).toBeGreaterThanOrEqual(55); expect(P.segen(b)).toBe(true); expect(M.antragAb(b)).toBe(v - 8); for (let i = 0; i < 9; i++) P.familienessen(s, b, 9, 9); expect(b.gesch!.fam).toBeLessThanOrEqual(100)
})
test('Geschenke und Spielstand: alles bleibt speicherbar', () => { const s = neu(), b = paar(s); H.einzug(s, 'wuschel', 'Flocke'); for (let i = 0; i < 20; i++) P.beschenkt(s, b, P.gabe(s), 3); expect(b.sym).toBeLessThanOrEqual(100); expect(JSON.parse(JSON.stringify(s)).hund.n).toBe('Flocke'); const alt = neu(); delete (alt as any).hund; expect(() => S.nextDay(alt)).not.toThrow() })
test('Hundekörper: endliche Maße, Pfoten am Boden, Ball im Maul', () => {
  const B = new THREE.Box3(); for (const r of Object.keys(BAU)) { const h = new Hund(r, 'niedrig'); for (const k of ['steh', 'sitz', 'platz', 'pfote', 'spiel', 'grab', 'fress', 'schlaf', 'rolle'] as Haltung[]) { h.haltung = k; for (let i = 0; i < 40; i++) h.update(.05); h.group.updateMatrixWorld(true); const p = h.maul.getWorldPosition(new THREE.Vector3()); expect(Number.isFinite(p.x + p.y + p.z), r + k).toBe(true); expect(p.y, r + k).toBeGreaterThan(-.05); expect(p.y).toBeLessThan(1.3); if (k === 'fress') expect(p.y, r + ' Napf').toBeLessThan(.12); if (k === 'steh') { B.setFromObject(h.group); expect(B.min.y, r).toBeGreaterThan(-.06); expect(B.min.y, r).toBeLessThan(.06) } } h.weg() }
})
