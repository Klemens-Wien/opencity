import { describe, expect, it } from 'vitest'
import { leinwand } from './leinwand'
import * as S from '../src/game/state'
import * as D from '../src/game/dienst'
import * as V from '../src/game/versteigerung'
import * as M from '../src/game/mallgeld'
import * as M2 from '../src/game/liebe'
import '../src/game/kennen'
import { MOTOS } from '../src/vehicles/motodaten'
import { byId } from '../src/vehicles/data'
import { CarPhysics, type Input } from '../src/vehicles/physics'
import { profile } from '../src/vehicles/body'
import '../src/interior/orte'
import { PLACES, siteDef } from '../src/interior/sites'
import { Site } from '../src/interior/build'
import { TRAKTE, TM, ZIMMER, bettort } from '../src/interior/trakt'
leinwand()
const zufall = (n: number) => () => (n = n * 16807 % 2147483647) / 2147483647
const neu = (geld = 5e8) => { const s = S.newState('Alex'); s.bank = geld; return s }
const leute = (s: S.State) => { for (const [i, id] of (['butler', 'koch', 'putz', 'garage'] as const).entries()) S.einstellen(s, { id, n: 'P' + i, av: 'Male_Adult_03', art: 'fröhlich', lohn: 200 }); return s }
describe('Personalräume und Dienstplan', () => {
  it('Schichten und freie Tage bestimmen, wer im Dienst ist', () => { const p: S.Angestellt = { id: 'koch', n: 'A', av: '', art: '', lohn: 1, seit: 1 }; expect(D.imDienst(p, 3, 3)).toBe(true); p.schicht = 'nacht'; expect(D.imDienst(p, 3, 23)).toBe(true); expect(D.imDienst(p, 3, 2)).toBe(true); expect(D.imDienst(p, 3, 12)).toBe(false); p.schicht = 'frueh'; expect(D.imDienst(p, 3, 7)).toBe(true); p.frei = D.tagDerWoche(3); expect(D.imDienst(p, 3, 7)).toBe(false); expect(D.imDienst(p, 4, 7)).toBe(true) })
  it('alte Spielstände bleiben ohne Kündigungswelle', () => { const s = leute(neu()); for (let i = 0; i < 6; i++) { s.day++; expect(D.nachtlaune(s, () => 0)).toEqual([]) } for (const p of s.pers!) expect(D.laune(p)).toBeGreaterThan(.34) })
  it('Ausbau, feste Dienste und freie Tage machen zufrieden', () => { const a = leute(neu()), b = leute(neu()); b.own.push('villa1'); for (const t of ['z', 'k', 'f'] as const) { expect(D.ausbauen(b, 'villa1', t)).toBeNull(); expect(D.ausbauen(b, 'villa1', t)).toBeNull(); expect(D.ausbauen(b, 'villa1', t)).toBeTruthy() } for (const [i, p] of b.pers!.entries()) { p.schicht = 'frueh'; p.frei = i } for (let i = 0; i < 20; i++) for (const s of [a, b]) { s.day++; D.nachtlaune(s, () => .9) } expect(D.laune(b.pers![0])).toBeGreaterThan(.9); expect(D.laune(a.pers![0])).toBeLessThan(.4); expect(D.schwung(b.pers![0])).toBe(1.5) })
  it('Unzufriedene gehen nach drei Tagen, eine Prämie hält sie', () => { const s = leute(neu()); s.day = 20; for (const p of s.pers!) p.laune = .3; expect(D.nachtlaune(s, () => 0).length).toBe(4); expect(D.praemie(s, s.pers![0])).toBeNull(); expect(D.praemie(s, s.pers![0])).toBeTruthy(); s.day = 24; D.nachtlaune(s, () => .9); expect(s.pers!.map(p => p.n)).toEqual(['P0']) })
  it('Freier Tag: die Wirkung fällt aus', () => { const s = leute(neu()); s.food = .1; const k = S.pers(s, 'koch')!; k.frei = D.tagDerWoche(s.day + 1); S.nextDay(s); expect(s.food).toBeLessThan(.5); s.food = .1; S.nextDay(s); expect(s.food).toBeGreaterThan(.8) })
  it('jede Villa hat ein Personalgeschoß, in dem man überall stehen kann', () => { expect(TRAKTE.length).toBeGreaterThan(15); const id = 'tk_villa1', DF = siteDef(id); expect(DF.dy).toBeLessThan(-8); const s = new Site(id, 0, 0, 0, 0); DF.build(s, DF); for (const a of ['traktraus', 'traktplan', 'traktausbau', 'traktuni', 'traktessen']) expect(s.uses.some(u => u.act === a), a).toBe(true); for (const u of s.uses) { const q = { x: u.x, z: u.z }; s.push(q, .25, .05); expect(Math.hypot(q.x - u.x, q.z - u.z), u.label).toBeLessThan(u.r) } for (let i = 0; i < ZIMMER.length; i++) for (const k of [0, 1]) { const b = bettort(i, k); expect(Math.abs(b.x)).toBeLessThan(TM.w / 2 - .6); expect(b.z).toBeLessThan(TM.d) } })
})
describe('Abendauktion', () => {
  it('bringt täglich dieselben Lose und Gebote steigen', () => { const s = neu(), A = V.abend(s); expect(A.lose.length).toBeGreaterThan(5); expect(V.abend(s)).toBe(A); const l = A.lose.find(q => !q.m)!, r = zufall(7), R = V.oeffne(l, undefined, r); let p = R.preis; for (let i = 0; i < 60; i++) { V.atemzug(R, r); expect(R.preis).toBeGreaterThanOrEqual(p); p = R.preis } expect(R.wer).not.toBe('ich') })
  it('Zuschlag kostet und bringt das Stück in die Sammlung', () => { const s = neu(), l = V.abend(s).lose.find(q => !q.m && !q.eigen)!, R = V.oeffne(l, undefined, zufall(3)), g = S.money(s); V.ich(R, false, zufall(5)); R.B.forEach(b => b.max = 0); expect(R.wer).toBe('ich'); V.hammer(s, l, R); expect(S.money(s)).toBeLessThanOrEqual(g - R.preis); expect(s.gew!.samml.some(q => q.name === l.name)).toBe(true) })
})
describe('Dubai Mall', () => {
  it('Gold: Kauf und Verkauf ohne Gelddruckmaschine am selben Tag', () => { const s = neu(), g = S.money(s); expect(M.kaufeGold(s, 1000)).toBe(true); expect(s.mall!.gold).toBe(1000); M.verkaufeGold(s, 1000); expect(s.mall!.gold).toBe(0); expect(S.money(s)).toBeLessThan(g); expect(M.ankauf(s.day)).toBeLessThan(M.gold(s.day)) })
  it('eigenes Geschäft: öffnen, verdienen, schließen', () => { const s = neu(), g = S.money(s); expect(M.oeffne(s, 0, M.KONZEPT[0].id)).toBeNull(); expect(g - S.money(s)).toBe(M.UMBAU + M.KAUTION); expect(M.oeffne(s, 0, M.KONZEPT[0].id)).toBeTruthy(); const r = zufall(11); for (let i = 0; i < 12; i++) { s.day++; M.mallNacht(s, r) } expect(s.mall!.shop!.hist.length).toBeGreaterThan(3); expect(s.mall!.shop!.summe).not.toBe(0); M.schliesse(s); expect(s.mall!.shop).toBeUndefined() })
  it('Kür: Ringe und Sprünge zählen, Stürze kosten', () => { expect(M.kuerNote(10, 4, 0)).toBe(80); expect(M.kuerNote(10, 4, 2)).toBe(72); expect(M.kuerNote(0, 0, 5)).toBe(0) })
})
describe('Motorräder', () => {
  const flat = { ground: () => ({ y: 0, mu: 1, rough: 0 }), wet: 0 }, I = (o: Partial<Input> = {}): Input => ({ throttle: 0, brake: 0, steer: 0, hand: false, ...o }), mk = (id: string) => { const m = byId(id), q = profile(m.body), p = new CarPhysics(m, { zf: q.zf, zb: q.zb, R: m.body.R, L: m.body.L, W: m.body.W }); p.place(0, 0, 0, 0); p.mode = 'Sport'; for (let i = 0; i < 60; i++) p.step(1 / 60, I(), flat); return p }
  it('fahren wie im Datenblatt', () => { const A: string[] = []; for (const m of MOTOS) { const p = mk(m.id); let t100 = 0; for (let t = 0; t < 60; t += 1 / 60) { p.step(1 / 60, I({ throttle: 1 }), flat); if (!t100 && p.kmh >= 100) t100 = t } A.push(`${m.id} ${t100.toFixed(1)}/${m.a100} ${p.kmh.toFixed(0)}/${m.vmax}`); expect(p.kmh, m.id).toBeGreaterThan(m.vmax * .82); expect(p.kmh, m.id).toBeLessThan(m.vmax * 1.12); if (m.vmax > 100) { expect(t100, m.id).toBeGreaterThan(m.a100 * .6); expect.soft(t100, m.id).toBeLessThan(m.a100 * 1.5) } } console.log(A.join('\n')) })
  it('brauchen keinen Garagenplatz', () => { const s = neu(), n = S.belegt(s); expect(typeof S.buyCar(s, MOTOS[0], MOTOS[0].colors[0])).toBe('object'); expect(S.belegt(s)).toBe(n) })
  it('Zweiradhaus und Auktionshaus stehen in der Stadt', () => { expect(PLACES.moto).toBeTruthy(); expect(PLACES.auktion).toBeTruthy() })
})
describe('Dating: Auswahl', () => {
  it('bietet viele eigenständige, erwachsene Profile und jeden Tag dieselben Menschen', () => { const s = neu(), l = M2.liebe(s); l.sucht = 'f'; const V = M2.vorschlaege(s); expect(V.length).toBeGreaterThan(40); expect(new Set(V.map(p => p.id)).size).toBe(V.length); expect(new Set(V.map(p => p.n)).size).toBe(V.length); for (const p of V) { expect(p.w, p.n).toBe(true); expect(p.alter, p.n).toBeGreaterThanOrEqual(18); expect(p.ort.length, p.n).toBeGreaterThan(0); expect(p.mag, p.n).not.toContain(p.nicht) } for (const t of Object.keys(M2.THEMA) as M2.Thema[]) expect(V.filter(p => p.mag.slice(0, 2).includes(t)).length, t).toBeGreaterThan(1); l.sucht = 'm'; expect(M2.vorschlaege(s).every(p => !p.w)).toBe(true) })
  it('ein Treffer aus der großen Auswahl bleibt im Spielstand', () => { const s = neu(), l = M2.liebe(s); l.sucht = 'f'; const p = M2.vorschlaege(s).find(q => q.id.startsWith('str_'))!, b = M2.herz(s, p.id, () => 0)!; expect(b.st).toBe('match'); const t = JSON.parse(JSON.stringify(s)) as S.State; expect(M2.liebe(t).leute!.some(q => q.id === p.id)).toBe(true); expect(M2.person(p.id).n).toBe(p.n); expect(M2.vorschlaege(s).some(q => q.id === p.id)).toBe(false); expect(M2.verabreden(s, b, 'cafe', 12)).toBeNull() })
  it('nach zwei guten Treffen kann man zusammenkommen', () => { const s = neu(), b = M2.herz(s, 'hanna', () => 0)!; b.termin = { ort: 'insel', d: s.day, h: 12 }; expect(M2.abschluss(s, b, 14).reif).toBe(false); s.day++; b.termin = { ort: 'heuriger', d: s.day, h: 12 }; expect(M2.abschluss(s, b, 14).reif).toBe(true) })
})
