import { describe, expect, it } from 'vitest'
import * as S from '../src/game/state'
import * as I from '../src/game/imperium'
import * as F from '../src/game/firmenbuero'
import { STUFEN, Takt } from '../src/render/pipeline'
const lcg = (q = 7) => () => (q = q * 16807 % 2147483647) / 2147483647
const neu = (bank = 1.5e8) => Object.assign(S.newState('Tina Test'), { bank })
const adressen = (r: () => number) => (w: (q: I.Quelle) => boolean) => { for (let n = 0; n < 60; n++) { const a = r() * 6.28, d = r() * 7000, q: I.Quelle = { x: Math.cos(a) * d, z: Math.sin(a) * d, adr: 'Testgasse ' + Math.floor(r() * 900), name: '', zeit: 1870 + Math.floor(r() * 140), stock: 1 + Math.floor(r() * 7) }; if (w(q)) return q } return null }
const tage = (s: S.State, n: number, r: () => number) => { const z = adressen(r); for (let i = 0; i < n; i++) { I.markttag(s, z, r); F.arbeitstag(s, r); s.day++; for (const [, a] of I.impNacht(s, 1, r).lines) s.bank += a } }
const mitBuero = () => { const s = neu(); expect(F.kaufen(s, 'hq1')).toMatch(/Unternehmen/); I.firmaGruenden(s, 'Test Bau'); expect(F.kaufen(s, 'hq1')).toBeNull(); return s }
describe('Firmenbüro', () => {
  it('gibt es erst mit einem Unternehmen, egal welchem', () => { const s = mitBuero(); expect(F.buero(s)!.name).toBe('Test Bau'); const t = neu(); t.biz.push({ id: S.BIZ[0].id, price: 1, staff: 1, stock: 0 } as any); expect(F.kaufen(t, 'hq2')).toBeNull(); expect(F.kaufen(t, 'hq2')).toMatch(/schon/) })
  it('kauft mit dem Budget Wohnungen und Häuser und lässt sie renovieren', () => {
    const s = mitBuero(), r = lcg(); F.einzahlen(s, 2e7); const konto = s.bank, b = F.buero(s)!; I.markttag(s, adressen(r), r); expect(s.imp!.wohn!.length).toBeGreaterThan(4); F.arbeitstag(s, r); expect(s.bank).toBe(konto); tage(s, 25, r)
    expect(b.gekauft).toBeGreaterThan(4); expect(b.saniert).toBeGreaterThan(2); expect(b.kasse).toBeGreaterThanOrEqual(0); expect(F.betreut(s).some(o => o.top)).toBe(true); expect(F.betreut(s).length).toBeLessThanOrEqual(F.kapazitaet(b)); expect(F.betreut(s).reduce((n, o) => n + o.ein, 0)).toBeGreaterThan(0)
    const w = F.betreut(s).reduce((n, o) => n + I.wert(o, 1), 0), k = F.betreut(s).reduce((n, o) => n + o.kauf + (o.inv ?? 0), 0); expect(w).toBeGreaterThan(k * .95)
  })
  it('verkauft auf Wunsch weiter und macht im Schnitt Gewinn', () => { let g = 0, v = 0; for (const q of [3, 11, 29, 71]) { const s = mitBuero(), b = F.buero(s)!; F.einstellen(s, 'verkauf', 1); F.einstellen(s, 'einkauf', 1); b.ziel = 'drehen'; F.einzahlen(s, 3e7); tage(s, 40, lcg(q)); g += b.gewinn; v += b.verkauft } expect(v).toBeGreaterThan(12); expect(g).toBeGreaterThan(0) })
  it('hält sich an Vorgaben, Pause und Höchstpreis', () => { const s = mitBuero(), b = F.buero(s)!, r = lcg(5); F.einzahlen(s, 4e7); b.an = false; tage(s, 4, r); expect(b.gekauft).toBe(0); b.an = true; b.art = 'wohnung'; b.lage = 'zentrum'; b.max = 900_000; tage(s, 25, r); expect(b.gekauft).toBeGreaterThan(0); for (const o of F.betreut(s)) { expect(o.top).toBeTruthy(); expect(o.kauf).toBeLessThanOrEqual(900_000); expect(Math.hypot(o.x, o.z)).toBeLessThan(3300) } })
  it('arbeitet nur einmal am Tag und nie über das Budget', () => { const s = mitBuero(), b = F.buero(s)!, r = lcg(9); F.einzahlen(s, 1e6); I.markttag(s, adressen(r), r); F.arbeitstag(s, r); const n = b.gekauft; F.arbeitstag(s, r); expect(b.gekauft).toBe(n); expect(b.kasse).toBeGreaterThanOrEqual(0) })
  it('gibt Budget und Büro wieder her, die Objekte bleiben', () => { const s = mitBuero(), r = lcg(4); F.einzahlen(s, 2e7); tage(s, 8, r); const n = s.imp!.obj.length, v = S.wealth(s); expect(n).toBeGreaterThan(0); expect(F.schliessen(s)).toBeNull(); expect(F.buero(s)).toBeUndefined(); expect(s.imp!.obj.length).toBe(n); expect(Math.abs(S.wealth(s) - v)).toBeLessThan(5) })
  it('teilt sich kein Büro mit einem Startup und zieht um', () => { const s = mitBuero(); s.startups = [{ name: 'Funke', sitz: 'hq2' } as any]; expect(F.kaufen(s, 'hq2')).toMatch(/Funke/); expect(F.kaufen(s, 'hq3')).toBeNull(); expect(F.buero(s)!.sitz).toBe('hq3'); expect(F.aushang(s, 'hq3')!.L).toHaveLength(3) })
  it('einzelne Wohnungen kann man auch selbst kaufen und renovieren', () => { const s = neu(), r = lcg(6); I.markttag(s, adressen(r), r); const m = s.imp!.wohn![0], o = I.kaufe(s, m, m.f) as I.Objekt; expect(o.top).toBe(m.top); expect(o.einh).toBe(1); expect(o.m2).toBeLessThan(170); expect(s.imp!.wohn!.some(q => q.id === m.id)).toBe(false); for (const v of ['fassade', 'dach', 'lift', 'energie', 'hof']) expect(I.vorhaben(v).wenn(o)).toBe(false); expect(I.umwidmen(s, o.id, 'hotel')).toBeTruthy() })
})
describe('Flüssiges Bild', () => {
  it('nimmt bei Ruckeln Stufen weg und pendelt nicht', () => { const t = new Takt(); for (let i = 0; i < 40; i++) t.messen(t.stufe < 4 ? 30 : 60); const a = t.stufe; let w = 0; for (let i = 0; i < 60; i++) if (t.messen(t.stufe < 4 ? 30 : 60)) w++; expect(a).toBeGreaterThan(0); expect(w).toBeLessThanOrEqual(2); expect(t.stufe).toBeLessThan(STUFEN.length) })
  it('gibt einem schnellen Gerät die volle Qualität zurück', () => { const t = new Takt(3); for (let i = 0; i < 60; i++) t.messen(60); expect(t.stufe).toBe(0) })
})
