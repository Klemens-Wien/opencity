import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { leinwand } from './leinwand'
leinwand()
import { GEGNER, PI, Serie, WCP, flugzeit, gelaender, grabWahl, kante, kicker, landung, rangliste, werte } from '../src/fun/freestyle'
import { BEWERBE, PARKS } from '../src/fun/snowpark'
import { RENNEN } from '../src/fun/ski'
import type { Piste } from '../src/fun/skigebiet'
const J = JSON.parse(readFileSync('public/engadin/ski.json', 'utf8')) as { pisten: Piste[] }, nix = { spin: 0, flip: 0, grab: 0, art: 0, zeit: 1 }
describe('Freestyle', () => {
  it('Tricks heißen richtig und schwerere bringen mehr', () => {
    expect(werte({ ...nix, zeit: .3 })).toBeNull(); expect(werte({ ...nix, spin: 2 * PI + .2 })!.n).toBe('360'); expect(werte({ ...nix, flip: -2 * PI })!.n).toBe('Backflip'); expect(werte({ ...nix, flip: 4 * PI, spin: -PI })!.n).toBe('Doppelter Frontflip 180'); expect(werte({ ...nix, grab: .5, art: 4 })!.n).toBe('Tail Grab')
    const p = [1, 2, 3, 4].map(n => werte({ ...nix, spin: n * PI })!.p); for (let i = 1; i < 4; i++) expect(p[i]).toBeGreaterThan(p[i - 1]); expect(werte({ ...nix, spin: PI, grab: .8 })!.p).toBeGreaterThan(p[0])
  })
  it('Griffe folgen der Richtung', () => expect([[0, 0], [-1, 0], [1, 0], [0, 1], [0, -1]].map(([x, y]) => grabWahl(x, y))).toEqual([0, 1, 2, 3, 4]))
  it('Landung: quer, halber Überschlag und harter Aufprall führen zum Sturz', () => { expect(landung(0, 0, 4)).toBe(1.2); expect(landung(1.2, 0, 4)).toBe(0); expect(landung(0, 2, 4)).toBe(0); expect(landung(0, 0, 14)).toBe(0); expect(landung(.8, 0, 4)).toBe(.7) })
  it('Serie steigert, Wiederholung und Pause nicht', () => { const s = new Serie(); expect(s.dazu('A', 100)).toBe(100); expect(s.dazu('B', 100)).toBe(125); expect(s.dazu('A', 100)).toBe(90); s.tick(8); expect(s.n).toBe(0); expect(s.dazu('C', 100)).toBe(100); expect(s.summe).toBe(415); expect(s.best.p).toBe(125) })
  it('Rangliste ist sortiert und vergibt Punkte für alle Plätze', () => { expect(WCP.length).toBe(GEGNER.length + 1); const a = rangliste(1000, 1e6, true), b = rangliste(60, 1, false), c = rangliste(1000, 0, true); expect(a[0].ich).toBe(true); expect(b[0].ich).toBe(true); expect(c[9].ich).toBe(true); for (let i = 1; i < 10; i++) expect(a[i - 1].v).toBeGreaterThanOrEqual(a[i].v) })
})
describe('Snowparks', () => {
  it('liegen auf vorhandenen Pisten, Hindernisse passen hinein und überlappen nicht', () => {
    for (const P of PARKS) { const q = J.pisten.filter(p => p.n === P.piste).sort((a, b) => b.l - a.l)[0]; expect(q, P.piste).toBeTruthy(); expect(q.l, P.id).toBeGreaterThan(P.s0 + P.len); const B = P.E.map(e => { const l = e.k === 'kicker' ? e.R! + e.T! + e.La! : 3.2 + e.L!, w = e.k === 'kicker' ? e.W! / 2 + 1.7 : 1.3; expect(e.s + l, P.id).toBeLessThan(P.len); expect(Math.abs(e.o) + w, `${P.id} ${e.s}`).toBeLessThan(q.b / 2 + 3); return [e.s, e.s + l, e.o - w, e.o + w] }); B.forEach((a, i) => B.forEach((b, j) => { if (i < j) expect(a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3], `${P.id} ${i}/${j}`).toBe(false) })) }
  })
  it('Kicker: stetig, höchster Punkt an der Kante', () => { for (const P of PARKS) for (const e of P.E) { if (e.k !== 'kicker') { expect(gelaender(e, .5)).toBeGreaterThan(.3); continue } let m = 0, um = 0, v = 0; for (let u = -1; u < e.R! + e.T! + e.La! + 1; u += .05) { const h = kicker(e, u, 0); expect(Math.abs(h - v)).toBeLessThan(.12); v = h; if (h > m) { m = h; um = u } } expect(Math.abs(um - e.R!)).toBeLessThan(.15); expect(m).toBeCloseTo(e.H!, 1); expect(kicker(e, e.R!, e.W! / 2 + 2)).toBe(0); expect(kante(e)).toBeLessThan(.75); expect(flugzeit(e)).toBeGreaterThan(.9) } })
  it('Bewerbe liegen in einem Park', () => { for (const b of BEWERBE) { const P = PARKS.find(p => p.id === b.park)!; expect(P).toBeTruthy(); expect(b.bis).toBeLessThanOrEqual(P.len); expect(b.zaehlt).toBeLessThanOrEqual(b.versuche) } expect(RENNEN.some(r => r.art === 'Super-G')).toBe(true) })
})
