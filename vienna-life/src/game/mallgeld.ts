import * as S from './state'
import * as H from './handel'
import { kat, GUETE } from './partner'
/** Dein Geschäft in der Dubai Mall und das Gold aus dem Souk */
export interface Mallshop { u: number; /** eigene Firma oder 0 mit Konzept */ k: string; seit: number; offen: number; preis: number; leute: number; werb: number; hist: number[]; summe: number; ruf: number }
export interface Mall { gold?: number; einstand?: number; shop?: Mallshop; kuer?: number; fische?: string[] }
export const MIETE = 6_500, UMBAU = 1_250_000, KAUTION = 400_000
export const KONZEPT = [{ id: 'kaffee', n: 'Kaffeehaus Ringstraße', x: 'Melange, Torten und Gebäck zum Mitnehmen', korb: 29, zug: 1.5, kost: .34, c1: 0x2f4a3c, c2: 0xe8c878 }, { id: 'kristall', n: 'Kristallwerk', x: 'Gläser und Figuren aus geschliffenem Glas', korb: 168, zug: .3, kost: .45, c1: 0x1a2c4a, c2: 0xcfe2f4 }, { id: 'tracht', n: 'Alpenliebe', x: 'Loden, Strick und Tücher aus Österreich', korb: 124, zug: .34, kost: .42, c1: 0x5a1f24, c2: 0xe8d8b8 }] as const
/** Goldpreis je Gramm in Euro: schwankt von Tag zu Tag, steigt über lange Zeit leicht */
export const gold = (tag: number) => Math.round((96 + Math.sin(tag * .31) * 5.2 + Math.sin(tag * .83 + 2) * 3.1 + Math.sin(tag * 2.3) * 1.2 + Math.min(40, tag * .035)) * 100) / 100
/** Der Händler kauft mit drei Prozent Abschlag zurück */ export const ankauf = (tag: number) => Math.round(gold(tag) * .97 * 100) / 100
/** Was im Laden steht: Konzept oder Waren der eigenen Firma */
export function sortiment(s: S.State, q: Mallshop): { korb: number; zug: number; kost: number; n: string } {
  if (!q.u) { const k = KONZEPT.find(e => e.id === q.k) ?? KONZEPT[0]; return { korb: k.korb, zug: k.zug, kost: k.kost, n: k.n } }
  const u = H.firma(s, q.u), W = u?.ware ?? []; if (!u || !W.length) return { korb: 0, zug: 0, kost: 0, n: u?.name ?? '' }; let p = 0, z = 0, c = 0, a = 0; for (const w of W) { const K = kat(w.kat), g = K.zug * (.4 + w.b * .9); p += K.vk * w.vk * GUETE[w.q].k * g; z += g; c += H.einzelkosten(s, w) * g; a += (.4 + w.b * .9) * (.5 + GUETE[w.q].q * .6) / W.length } const e = p / z, korb = Math.max(e * 1.15, Math.min(e * 5, 24)); return { korb, zug: Math.min(1.9, (.35 + a * .75 + Math.min(.4, W.length * .08)) * Math.min(1.4, 45 / korb)), kost: Math.min(.9, c / Math.max(.01, p)), n: u.name }
}
/** Ein Verkaufstag. Rund 90.000 Gäste gehen täglich vorbei */
export function tag(s: S.State, q: Mallshop, r = Math.random) { const A = sortiment(s, q), faehig = 180 * q.leute, will = 90_000 * .0062 * A.zug * Math.pow(q.preis, -1.7) * (.55 + q.ruf * .9) * (1 + Math.min(.6, Math.sqrt(q.werb / 10_000) * .3)) * (.86 + r() * .28), n = Math.round(Math.min(faehig, will)), um = Math.round(n * A.korb * q.preis), ko = Math.round(n * A.korb * A.kost + MIETE + q.leute * 210 + q.werb); return { n, um, ko, g: um - ko, voll: will > faehig * 1.05, will: Math.round(will) } }
export function mallNacht(s: S.State, r = Math.random): { lines: [string, number][]; news: string[] } {
  const q = s.mall?.shop, N: string[] = []; if (!q || q.offen > s.day) return { lines: [], news: N }; if (q.offen === s.day) N.push('Dein Geschäft in der Dubai Mall hat heute zum ersten Mal geöffnet.'); const t = tag(s, q, r); q.ruf = Math.max(.1, Math.min(1, q.ruf + (t.voll ? -.02 : .012) + (q.preis > 1.25 ? -.01 : .004))); q.hist.push(t.g); if (q.hist.length > 20) q.hist.shift(); q.summe += t.g; if (t.voll) N.push('Dubai Mall: Die Schlange vor deinem Geschäft war zu lang, mehr Personal würde sich lohnen.'); return { lines: [[`Geschäft Dubai Mall (${t.n} Verkäufe)`, t.g]], news: N }
}
export function oeffne(s: S.State, u: number, k: string): string | null { const m = s.mall ??= {}; if (m.shop) return 'Du hast hier schon ein Geschäft.'; if (S.money(s) < UMBAU + KAUTION) return 'Dafür reicht dein Geld nicht.'; if (!S.pay(s, UMBAU + KAUTION, 'Geschäft Dubai Mall')) return 'Dafür reicht dein Geld nicht.'; m.shop = { u, k, seit: s.day, offen: s.day + 1, preis: 1, leute: 3, werb: 0, hist: [], summe: 0, ruf: .5 }; return null }
export function schliesse(s: S.State) { if (!s.mall?.shop) return; s.mall.shop = undefined; s.bank += KAUTION; S.note(s, 'Kaution Dubai Mall', KAUTION) }
export function kaufeGold(s: S.State, g: number): boolean { const m = s.mall ??= {}, p = Math.round(g * gold(s.day)); if (!S.pay(s, p, `Gold, ${g} Gramm`)) return false; m.einstand = (m.einstand ?? 0) + p; m.gold = (m.gold ?? 0) + g; return true }
export function verkaufeGold(s: S.State, g: number): number { const m = s.mall ??= {}, h = m.gold ?? 0; g = Math.min(g, h); if (g <= 0) return 0; const p = Math.round(g * ankauf(s.day)); m.einstand = Math.round((m.einstand ?? 0) * (1 - g / h)); m.gold = h - g; s.bank += p; S.note(s, 'Gold verkauft', p); return p }
/** Münzen auf der Kür: je Ring, Sprung und Tempo */
export const kuerNote = (ringe: number, spruenge: number, sturz: number) => Math.max(0, Math.round((ringe * 6 + Math.min(6, spruenge) * 5 - sturz * 4) * 10) / 10)
