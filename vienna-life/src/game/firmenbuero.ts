import type { State } from './state'
import * as S from './state'
import * as I from './imperium'
/** Firmenbüro: Angestellte mit eigenem Budget kaufen Wohnungen und Häuser am Markt, lassen sie renovieren, vermieten oder verkaufen sie weiter. Reine Rechnung ohne Oberfläche. */
export type Rolle = 'einkauf' | 'planung' | 'verwaltung' | 'verkauf'
export const ROLLEN: { id: Rolle; name: string; lohn: number; text: string }[] = [
  { id: 'einkauf', name: 'Einkauf', lohn: 380, text: 'Durchsucht den Markt und verhandelt. Jede Person schafft einen Kauf am Tag.' },
  { id: 'planung', name: 'Bauplanung', lohn: 420, text: 'Beauftragt Renovierungen. Drei Baustellen je Person, und die Baukosten sinken.' },
  { id: 'verwaltung', name: 'Vermietung', lohn: 290, text: 'Betreut zwölf Objekte je Person, ohne Verwaltungsgebühr.' },
  { id: 'verkauf', name: 'Verkauf', lohn: 360, text: 'Bringt fertige Objekte an den Mann oder die Frau, zu besseren Preisen.' }
]
export interface Sitz { id: string; name: string; kauf: number; betrieb: number; plaetze: number; text: string }
export const SITZE: Sitz[] = [
  { id: 'hq1', name: 'Firmenloft Neubau', kauf: 2_400_000, betrieb: 600, plaetze: 8, text: 'Ziegel, Eiche, lange Tische. Der richtige Anfang.' },
  { id: 'hq2', name: 'Firmensitz am Ring', kauf: 6_800_000, betrieb: 1500, plaetze: 16, text: 'Stuck und Marmor gleich bei der Oper.' },
  { id: 'hq3', name: 'Firmenzentrale Donau City', kauf: 14_500_000, betrieb: 3200, plaetze: 30, text: 'Eine ganze Etage im Hochhaus mit Blick über die Donau.' }
]
export const sitz = (id: string) => SITZE.find(q => q.id === id)!
export interface Buero {
  sitz: string; name: string; seit: number; leute: Record<Rolle, number>; /** Budget, über das die Angestellten verfügen */ kasse: number; /** insgesamt eingezahlt minus entnommen */ ein: number
  an: boolean; ziel: 'halten' | 'drehen'; art: 'alles' | 'wohnung' | 'haus'; lage: 'alle' | 'zentrum' | 'aussen'; /** Höchstpreis je Objekt */ max: number; /** Verkaufserlöse bleiben im Budget */ wieder: boolean
  tag: number; buch: { d: number; t: string; a: number }[]; gekauft: number; saniert: number; verkauft: number; gewinn: number
}
export const buero = (s: State) => s.imp?.buero
export const kopf = (b: Buero) => ROLLEN.reduce((n, r) => n + b.leute[r.id], 0)
export const kostenTag = (b: Buero) => sitz(b.sitz).betrieb + ROLLEN.reduce((n, r) => n + b.leute[r.id] * r.lohn, 0)
export const betreut = (s: State) => s.imp?.obj.filter(o => o.amt) ?? []
export const kapazitaet = (b: Buero) => b.leute.verwaltung * 12
/** Name der eigenen Firma, oder leer, wenn es noch keine gibt */
export function firma(s: State): string { return s.imp?.firma?.name ?? s.startups?.[0]?.name ?? (s.biz.length ? S.BIZ.find(b => b.id === s.biz[0].id)!.name : '') }
const eintrag = (b: Buero, d: number, t: string, a = 0) => { b.buch.unshift({ d, t, a: Math.round(a) }); if (b.buch.length > 40) b.buch.length = 40 }
export function kaufen(s: State, id: string): string | null {
  const q = sitz(id), i = I.imp(s), n = firma(s); if (!q) return 'Dieses Büro gibt es nicht.'; if (!n) return 'Zuerst brauchst du ein Unternehmen.'; if (i.buero?.sitz === id) return 'Dieses Büro gehört dir schon.'
  const st = s.startups?.find(u => u.sitz === id); if (st) return `Hier arbeitet schon ${st.name}.`; const alt = i.buero, rest = alt ? Math.round(sitz(alt.sitz).kauf * .95) : 0; if (alt && kopf(alt) > q.plaetze) return 'Für dein Team ist dieses Büro zu klein.'
  if (S.money(s) + rest < q.kauf) return 'Dafür reicht dein Geld nicht.'; if (alt) S.gain(s, rest, 'Verkauf ' + sitz(alt.sitz).name); if (!S.pay(s, q.kauf, 'Bürokauf ' + q.name)) return 'Dafür reicht dein Geld nicht.'
  if (alt) { alt.sitz = id; eintrag(alt, s.day, `Umzug: ${q.name}`) } else { i.buero = { sitz: id, name: n, seit: s.day, leute: { einkauf: 1, planung: 1, verwaltung: 1, verkauf: 0 }, kasse: 0, ein: 0, an: true, ziel: 'halten', art: 'alles', lage: 'alle', max: 0, wieder: true, tag: 0, buch: [], gekauft: 0, saniert: 0, verkauft: 0, gewinn: 0 }; eintrag(i.buero, s.day, `Eröffnung: ${q.name}`) } return null
}
export function einstellen(s: State, r: Rolle, d: 1 | -1): string | null { const b = buero(s)!; if (d > 0 && kopf(b) >= sitz(b.sitz).plaetze) return 'Alle Schreibtische sind besetzt. Ein größeres Büro hat mehr Platz.'; if (d < 0 && !b.leute[r]) return null; if (d > 0 && !S.pay(s, 1500, 'Personalsuche Büro')) return 'Dafür reicht dein Geld nicht.'; b.leute[r] += d; return null }
export function einzahlen(s: State, n: number): string | null { const b = buero(s)!; n = Math.floor(n); if (n <= 0) return 'Gib einen Betrag an.'; if (!S.pay(s, n, 'Budget Firmenbüro')) return 'Dafür reicht dein Geld nicht.'; b.kasse += n; b.ein += n; eintrag(b, s.day, 'Neues Budget von der Chefetage', n); return null }
export function entnehmen(s: State, n = Infinity): number { const b = buero(s)!, a = Math.floor(Math.min(b.kasse, n)); if (a <= 0) return 0; b.kasse -= a; b.ein -= a; S.gain(s, a, 'Rückzahlung Firmenbüro'); eintrag(b, s.day, 'Budget entnommen', -a); return a }
export function schliessen(s: State): string | null { const i = I.imp(s), b = i.buero; if (!b) return 'Du hast kein Büro.'; entnehmen(s); S.gain(s, Math.round(sitz(b.sitz).kauf * .95), 'Verkauf ' + sitz(b.sitz).name); for (const o of i.obj) if (o.amt) { o.amt = undefined; o.verw = true } i.buero = undefined; return null }
// ---------- Entscheidungen der Angestellten ----------
const PLAN = { halten: ['kern', 'luxus', 'fassade', 'energie', 'lift', 'balkon', 'dach'], drehen: ['kern', 'luxus', 'fassade'] }
interface Schritt { art: string; wer: string; kosten: number; nach: I.Objekt; plus: number }
/** Welche Renovierung bringt am meisten für ihr Geld? */
export function planen(s: State, o: I.Objekt): Schritt | null {
  const i = I.imp(s), b = i.buero!, rab = 1 - Math.min(.12, b.leute.planung * .03); let best: Schritt | null = null, k = .06
  for (const art of PLAN[b.ziel]) { const v = I.vorhaben(art); if (v.mal && o.aus.includes(art) || !v.wenn(o)) continue; const a = v.arbeit(o), eigen = !!i.firma && Object.keys(a).every(g => i.firma!.trupps[g as I.Gewerk]), K = Math.round((eigen ? v.kosten(o) : I.angebotBau(o, v, I.BAUFIRMEN[1]).kosten) * rab), nach: I.Objekt = { ...o, aus: [...o.aus] }; v.fertig(nach); if (v.mal) nach.aus.push(art); nach.verm = Math.round(nach.einh * I.belegung(nach)); const vor = { ...o, verm: Math.round(o.einh * I.belegung(o)) }, plus = I.wert(nach, i.idx) - I.wert(o, i.idx) + (b.ziel === 'halten' ? (I.netto(nach) - I.netto(vor)) * 90 : 0) - K; if (plus / K > k) { k = plus / K; best = { art, wer: eigen ? 'eigen' : I.BAUFIRMEN[1].id, kosten: K, nach, plus } } }
  return best
}
export interface Kalkulation { m: I.Angebot; o: I.Objekt; preis: number; bau: number; plus: number; rendite: number }
/** Rechnet ein Angebot samt Renovierung durch */
export function kalkuliere(s: State, m: I.Angebot): Kalkulation { const i = I.imp(s), b = i.buero!, o = I.objektVon(m), p = Math.round(I.preis(i, o, m.f) * (1 - Math.min(.08, .015 + b.leute.einkauf * .012)) / 1000) * 1000; let bau = 0, q = o; for (let n = 0; n < 2; n++) { const w = planen(s, q); if (!w) break; bau += w.kosten; q = w.nach } q.verm = Math.round(q.einh * I.belegung(q)); const plus = I.wert(q, i.idx) * (b.ziel === 'drehen' ? .97 : 1) - p - bau + (b.ziel === 'halten' ? I.netto(q) * 60 : 0); return { m, o, preis: p, bau, plus, rendite: plus / (p + bau) } }
export const passt = (b: Buero, m: I.Angebot) => { const d = Math.hypot(m.q.x, m.q.z); return (b.art === 'alles' || (b.art === 'wohnung') === !!m.top) && (b.lage === 'alle' || (b.lage === 'zentrum') === d < 3300) }
/** Ein Arbeitstag im Büro: verkaufen, renovieren, einkaufen. Braucht die Angebote des Tages. */
export function arbeitstag(s: State, r = Math.random): string[] {
  const i = s.imp, b = i?.buero; if (!i || !b || b.tag === s.day) return []; b.tag = s.day; if (!b.an) return []; const N: string[] = [], kasse: I.Kasse = n => { if (b.kasse < n) return false; b.kasse -= n; return true }, mio = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2).replace('.', ',') + ' Mio €' : Math.round(n).toLocaleString('de-AT') + ' €'
  if (b.ziel === 'drehen' && b.leute.verkauf) { let n = b.leute.verkauf; for (const o of [...i.obj]) { if (!n) break; if (!o.amt || o.bau || o.seit >= s.day || planen(s, o)) continue; const e = Math.round(I.wert(o, i.idx) * (.95 + .012 * Math.min(4, b.leute.verkauf) + r() * .04) / 1000) * 1000, g = e - o.kauf - (o.inv ?? 0); i.obj.splice(i.obj.indexOf(o), 1); if (b.wieder) b.kasse += e; else S.gain(s, e, 'Büro verkauft ' + o.adr); b.verkauft++; b.gewinn += g; i.verk += g; n--; eintrag(b, s.day, `Verkauft: ${o.adr}, Gewinn ${mio(g)}`, e); N.push(`${o.adr} verkauft, ${g >= 0 ? 'Gewinn' : 'Verlust'} ${mio(Math.abs(g))}`) } }
  let frei = b.leute.planung * 3 - i.obj.filter(o => o.amt && o.bau).length; const bauen = (o: I.Objekt) => { if (frei <= 0) return false; const w = planen(s, o); if (!w || w.kosten > b.kasse) return false; if (I.renoviere(s, o.id, w.art, w.wer, kasse, w.kosten)) return false; o.inv = (o.inv ?? 0) + w.kosten; frei--; eintrag(b, s.day, `Baubeginn: ${I.vorhaben(w.art).name}, ${o.adr}`, -w.kosten); N.push(`${I.vorhaben(w.art).name} in ${o.adr}`); return true }
  for (const o of i.obj) if (o.amt && !o.bau) bauen(o)
  const A = [...(i.wohn ?? []), ...i.markt].filter(m => passt(b, m)).map(m => kalkuliere(s, m)).filter(q => q.rendite > .03 && (!b.max || q.preis <= b.max)).sort((p, q) => q.rendite - p.rendite); let n = b.leute.einkauf
  for (const q of A) { if (!n || betreut(s).length >= kapazitaet(b)) break; if (q.preis + q.bau * .6 > b.kasse) continue; const o = I.kaufe(s, q.m, q.preis, kasse); if (typeof o === 'string') continue; o.amt = true; o.verw = true; b.gekauft++; n--; eintrag(b, s.day, `Gekauft: ${o.adr}`, -q.preis); N.unshift(`${o.adr} um ${mio(q.preis)} gekauft`); bauen(o) }
  if (!N.length) eintrag(b, s.day, betreut(s).length >= kapazitaet(b) ? 'Die Vermietung ist ausgelastet. Ohne mehr Leute kaufen wir nichts dazu.' : b.kasse < 150_000 ? 'Das Budget reicht heute für kein Angebot.' : 'Heute war kein Angebot gut genug.')
  return N
}
/** Fertige Bauarbeiten kommen ins Büchlein des Büros statt in deine Nachrichten */
export function fertig(s: State, o: I.Objekt, t: string) { const b = buero(s); if (b) { b.saniert++; eintrag(b, s.day, `Fertig: ${t}, ${o.adr}`) } }
export const bueroWert = (s: State) => { const b = buero(s); return b ? Math.round(sitz(b.sitz).kauf * .95) + b.kasse : 0 }
/** Zahlen für den Wandschirm im Büro */
export function aushang(s: State, id: string) { const b = buero(s); if (!b || b.sitz !== id) return null; const n = betreut(s), q = sitz(b.sitz); return { n: b.name, t: kopf(b), prod: 0, k: n.length, L: [['Budget', b.ein > 0 ? Math.min(1, b.kasse / b.ein) : 0, (b.kasse / 1e6).toFixed(1).replace('.', ',') + ' Mio €'], ['Objekte', Math.min(1, n.length / Math.max(1, kapazitaet(b))), `${n.length} betreut`], ['Team', kopf(b) / q.plaetze, `${kopf(b)} von ${q.plaetze}`]] as [string, number, string][] } }
