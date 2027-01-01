import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { leinwand } from './leinwand'
leinwand()
import { RENNEN, skiStand } from '../src/fun/ski'
import { SKI, skiArt } from '../src/fun/skifahrt'
import { Zug2, kabine, schlepp, type LiftDaten, type Piste } from '../src/fun/skigebiet'
import * as S from '../src/game/state'
const J = JSON.parse(readFileSync('public/engadin/ski.json', 'utf8')) as { pisten: Piste[]; lifte: LiftDaten[] }
describe('Skigebiet Corviglia', () => {
  it('Pisten führen bergab, Lifte bergauf', () => { expect(J.pisten.length).toBeGreaterThan(40); expect(J.lifte.length).toBeGreaterThan(15); for (const p of J.pisten) { expect(p.g).toBeGreaterThanOrEqual(0); expect(p.g).toBeLessThan(4); expect(p.h0, p.n).toBeGreaterThanOrEqual(p.h1 - 3); expect(p.p.length).toBeGreaterThan(1); expect(p.b).toBeGreaterThan(5) } for (const l of J.lifte) { expect(l.h1, l.n).toBeGreaterThanOrEqual(l.h0 - 3); expect(l.v).toBeGreaterThan(0); expect(l.v).toBeLessThan(13); expect(!(schlepp(l.k) && kabine(l.k))).toBe(true) } })
  it('Jedes Rennen liegt auf einer vorhandenen Piste, die lang genug ist', () => { expect(new Set(RENNEN.map(r => r.id)).size).toBe(RENNEN.length); for (const r of RENNEN) { const P = J.pisten.filter(p => p.n === r.piste); expect(P.length, r.piste).toBeGreaterThan(0); expect(Math.max(...P.map(p => p.l))).toBeGreaterThan(r.len); expect(r.gold).toBeGreaterThan(r.len / 45) } })
  it('Zug2 läuft gleichmäßig entlang der Strecke', () => { const z = new Zug2([[0, 0], [30, 0], [30, 40]] as never); expect(z.len).toBeCloseTo(70, 0); const a = z.at(10), b = z.at(50); expect(Math.hypot(a.x - 10, a.z)).toBeLessThan(3); expect(Math.hypot(b.x - 30, b.z - 20)).toBeLessThan(4) })
  it('Leihski sind gratis im Katalog, der Stand übersteht Speichern', () => { expect(SKI[0].preis).toBe(0); expect(skiArt('gibtsnicht')).toBe(SKI[0]); const s = S.newState('Test'); skiStand(s).km = 12; expect(skiStand(JSON.parse(JSON.stringify(s))).km).toBe(12) })
})
