import type { State } from './state'
import * as S from './state'
/** Börse: erfundene Unternehmen, Kurse ziehen stündlich weiter. Reine Rechnung ohne Oberfläche.
 *  Jeder Titel hat einen inneren Wert, dem der Kurs langsam folgt. Das Potenzial ist eine Schätzung dieses Werts mit Irrtum. */
export interface Firma { id: string; name: string; br: string; text: string; p: number; /** Aktien in Millionen */ n: number; /** Tagesschwankung */ vol: number; /** Trend pro Tag */ mu: number; /** Dividende pro Tag, Anteil am Kurs */ div: number }
export const FIRMEN: Firma[] = [
  { id: 'donst', name: 'Donaustrom AG', br: 'Energie', text: 'Wasserkraft und Windparks. Schwankt wenig, zahlt brav.', p: 64, n: 180, vol: .011, mu: .0008, div: .0006 },
  { id: 'ringb', name: 'Ringbank', br: 'Bank', text: 'Filialen im ganzen Land, solide Kredite.', p: 38, n: 320, vol: .013, mu: .0008, div: .0007 },
  { id: 'melan', name: 'Melange & Co', br: 'Kaffeehäuser', text: 'Hundert Kaffeehäuser und ein Tortenversand.', p: 21, n: 90, vol: .014, mu: .0012, div: .0004 },
  { id: 'praeh', name: 'Prater Holding', br: 'Freizeit', text: 'Fahrgeschäfte, Hotels, viel Zuckerwatte.', p: 47, n: 60, vol: .019, mu: .0014, div: .0003 },
  { id: 'isarw', name: 'Isarwerke', br: 'Autos', text: 'Limousinen und Sportwagen, neuerdings elektrisch.', p: 92, n: 210, vol: .017, mu: .001, div: .0004 },
  { id: 'wolke', name: 'Wolke Neun', br: 'Software', text: 'Rechenzentren und Büroprogramme.', p: 184, n: 140, vol: .024, mu: .0024, div: 0 },
  { id: 'robin', name: 'Robinia Robotik', br: 'Roboter', text: 'Greifarme, die auch Strudel ausrollen können.', p: 73, n: 45, vol: .034, mu: .003, div: 0 },
  { id: 'medva', name: 'Medvara', br: 'Gesundheit', text: 'Medikamente und Labore, lange Zulassungen.', p: 126, n: 95, vol: .021, mu: .0017, div: .0002 },
  { id: 'immov', name: 'Immovia', br: 'Immobilien', text: 'Wohnhäuser und Büros, ein wenig träge.', p: 29, n: 240, vol: .012, mu: .0006, div: .0009 },
  { id: 'austw', name: 'Alpenwind Air', br: 'Luftfahrt', text: 'Fliegt pünktlich, wenn der Treibstoff billig ist.', p: 12.4, n: 150, vol: .029, mu: .0008, div: 0 },
  { id: 'pixel', name: 'Pixelkeller', br: 'Spiele', text: 'Ein Welterfolg, seither warten alle auf den zweiten.', p: 33, n: 70, vol: .036, mu: .0022, div: 0 },
  { id: 'greis', name: 'Greißler Märkte', br: 'Handel', text: 'Lebensmittel braucht man immer.', p: 55, n: 130, vol: .01, mu: .0007, div: .0007 },
  { id: 'steyr', name: 'Bergstahl', br: 'Industrie', text: 'Schienen, Brücken, Seilbahnen.', p: 41, n: 110, vol: .018, mu: .0009, div: .0005 },
  { id: 'funkl', name: 'Funkloch Mobil', br: 'Telekom', text: 'Der Name war ein Scherz, das Netz ist gut.', p: 9.8, n: 500, vol: .013, mu: .0005, div: .0008 },
  { id: 'orbit', name: 'Orbit Wien', br: 'Raumfahrt', text: 'Kleine Satelliten, große Pläne, wenig Gewinn.', p: 6.2, n: 80, vol: .052, mu: .0032, div: 0 },
  { id: 'gruen', name: 'Grünschnabel', br: 'Agrartechnik', text: 'Salat aus dem Hochhaus.', p: 17.5, n: 55, vol: .041, mu: .0026, div: 0 },
  { id: 'kristb', name: 'Kristallbank', br: 'Bank', text: 'Vermögensverwaltung mit Stuck an der Decke.', p: 88, n: 75, vol: .015, mu: .001, div: .0006 },
  { id: 'taler', name: 'Talerflink', br: 'Bank', text: 'Bezahlen mit dem Handy, wächst schneller als der Gewinn.', p: 24.5, n: 130, vol: .038, mu: .0026, div: 0 },
  { id: 'gipfv', name: 'Gipfel Versicherung', br: 'Bank', text: 'Versichert Skier, Häuser und Hochzeiten.', p: 52, n: 160, vol: .011, mu: .0007, div: .0008 },
  { id: 'sonnh', name: 'Sonnhang Solar', br: 'Energie', text: 'Solardächer und Speicher für Einfamilienhäuser.', p: 14.8, n: 120, vol: .036, mu: .0023, div: 0 },
  { id: 'tiefw', name: 'Tiefenwärme', br: 'Energie', text: 'Heizt halbe Bezirke mit heißem Wasser aus der Erde.', p: 27, n: 85, vol: .02, mu: .0015, div: .0003 },
  { id: 'chipl', name: 'Karinthia Chips', br: 'Technik', text: 'Halbleiter für Autos und Kühlschränke, stark schwankende Nachfrage.', p: 148, n: 110, vol: .031, mu: .0024, div: .0001 },
  { id: 'schild', name: 'Schildwall', br: 'Software', text: 'Schützt Firmen vor Datendieben.', p: 96, n: 60, vol: .03, mu: .0025, div: 0 },
  { id: 'denkw', name: 'Denkwerk', br: 'Software', text: 'Künstliche Intelligenz für Ämter und Spitäler. Große Hoffnungen, großes Risiko.', p: 84, n: 125, vol: .046, mu: .0034, div: 0 },
  { id: 'aurio', name: 'Aurion Motoren', br: 'Autos', text: 'Baut die teuersten Zwölfzylinder und jetzt auch leise.', p: 155, n: 80, vol: .022, mu: .0014, div: .0003 },
  { id: 'akkub', name: 'Akkubär', br: 'Autos', text: 'Ladesäulen an jeder zweiten Raststation.', p: 11.6, n: 180, vol: .042, mu: .0024, div: 0 },
  { id: 'herzk', name: 'Herzklang', br: 'Gesundheit', text: 'Winzige Geräte, die auf das Herz aufpassen.', p: 67, n: 70, vol: .026, mu: .0021, div: 0 },
  { id: 'kurba', name: 'Kurbad Gruppe', br: 'Gesundheit', text: 'Thermen und Rehabilitation von Baden bis Bregenz.', p: 34, n: 90, vol: .013, mu: .0009, div: .0006 },
  { id: 'valdo', name: 'Maison Valdoré', br: 'Luxus', text: 'Haute Couture, deren Wartelisten länger werden als die Schleppen.', p: 265, n: 65, vol: .019, mu: .0015, div: .0003 },
  { id: 'aurel', name: 'Aurelio & Söhne', br: 'Luxus', text: 'Uhren und Juwelen, seit vier Generationen.', p: 174, n: 35, vol: .018, mu: .0012, div: .0004 },
  { id: 'kaise', name: 'Kaiserstern Hotels', br: 'Freizeit', text: 'Grandhotels in elf Städten, im Winter ausgebucht.', p: 58, n: 80, vol: .021, mu: .0012, div: .0004 },
  { id: 'schne', name: 'Schneekönig Lifte', br: 'Freizeit', text: 'Seilbahnen und Hütten. Ohne Schnee wird es still.', p: 19.5, n: 100, vol: .028, mu: .0009, div: .0006 },
  { id: 'hoch3', name: 'Hoch Drei Bau', br: 'Immobilien', text: 'Türme, Tunnel und die Baustelle vor deiner Tür.', p: 36, n: 105, vol: .022, mu: .0011, div: .0005 },
  { id: 'paket', name: 'Flinkpost', br: 'Handel', text: 'Pakete bis zur Wohnungstür, meistens beim ersten Versuch.', p: 31, n: 140, vol: .02, mu: .0013, div: .0003 },
  { id: 'alles', name: 'Allesda', br: 'Handel', text: 'Riesiger Internethandel mit kleiner Gewinnspanne.', p: 142, n: 190, vol: .025, mu: .0019, div: 0 },
  { id: 'zweig', name: 'Zweigelt Weingüter', br: 'Lebensmittel', text: 'Weinberge, Heurige und ein Keller voller Geduld.', p: 43, n: 30, vol: .014, mu: .0009, div: .0006 }
]
/** Fonds: ein Korb aus vielen Aktien, schwankt weniger als einzelne Titel */
export interface Fonds { id: string; name: string; text: string; wer: string[]; div: number }
export const FONDS: Fonds[] = [
  { id: 'f_wien', name: 'Wien-Korb', text: 'Ein Anteil an allen Firmen der Börse. Guter Anfang, wenn du nicht wählen willst.', wer: FIRMEN.map(f => f.id), div: .0003 },
  { id: 'f_div', name: 'Zinsbaum', text: 'Nur Firmen mit hoher Dividende: Energie, Banken, Immobilien, Handel.', wer: FIRMEN.filter(f => f.div >= .0006).map(f => f.id), div: .0007 },
  { id: 'f_neu', name: 'Morgenluft', text: 'Junge Technikfirmen. Viel Trend, viel Risiko.', wer: FIRMEN.filter(f => f.mu >= .0021).map(f => f.id), div: 0 }
]
const korb = (b: Boerse, f: Fonds, k: 'p' | 'w') => rund(f.wer.reduce((n, i) => n + b.k[i][k] / FIRMEN.find(q => q.id === i)!.p, 0) / f.wer.length * 100)
/** Branchen als Filter */
export const SPARTEN: [string, string, string[]][] = [['fonds', 'Fonds', ['Fonds']], ['geld', 'Banken und Immobilien', ['Bank', 'Immobilien']], ['technik', 'Technik', ['Software', 'Roboter', 'Spiele', 'Technik', 'Telekom', 'Raumfahrt', 'Agrartechnik']], ['energie', 'Energie und Industrie', ['Energie', 'Industrie']], ['auto', 'Autos und Luftfahrt', ['Autos', 'Luftfahrt']], ['leben', 'Handel, Luxus, Freizeit', ['Handel', 'Lebensmittel', 'Kaffeehäuser', 'Luxus', 'Freizeit']], ['med', 'Gesundheit', ['Gesundheit']]]
/** Kursstand eines Titels: Kurs, innerer Wert, Schätzfehler, Verlauf heute (stündlich) und je Tag */
export interface Kurs { p: number; w: number; f: number; h: number[]; d: number[] }
/** Eigenes Papier an der Börse */
export interface Eigen { name: string; br: string; n: number; vol: number; div: number; d: number }
export interface Boerse { t: number; k: Record<string, Kurs>; dep: Record<string, { n: number; ein: number }>; news: { d: number; id: string; t: string; g: number }[]; eigen: Record<string, Eigen>; divs: number; real: number; /** Kursaufträge und täglicher Sparplan */ auf?: Auftrag[]; plan?: { id: string; a: number } }
export interface Auftrag { id: string; art: 'kauf' | 'verkauf'; k: number; n: number }
export const GEB = .002, STD = 24, TAGE = 60
type R = () => number
const N = (r: R) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()), rund = (v: number) => +v.toPrecision(6), klemm = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const GUT = ['meldet ein starkes Quartal', 'gewinnt einen Großauftrag', 'überrascht mit einem neuen Produkt', 'hebt die Prognose an', 'übernimmt einen Mitbewerber'], SCHLECHT = ['senkt die Prognose', 'kämpft mit Lieferproblemen', 'verliert einen wichtigen Kunden', 'muss ein Produkt zurückrufen', 'wechselt überraschend die Führung']
const info = (b: Boerse, id: string) => { const f = FIRMEN.find(q => q.id === id); if (f) return f; const o = FONDS.find(q => q.id === id); if (o) return { id, name: o.name, br: 'Fonds', text: o.text, p: 100, n: 400, vol: o.id === 'f_neu' ? .016 : .008, mu: .0012, div: o.div } as Firma; const e = b.eigen[id]; return { id, name: e.name, br: e.br, text: 'Dein eigenes Unternehmen.', p: 0, n: e.n, vol: e.vol, mu: 0, div: e.div } as Firma }
export const titel = info
export const ids = (b: Boerse) => [...Object.keys(b.eigen), ...FONDS.map(f => f.id), ...FIRMEN.map(f => f.id)]
const FID = new Set(FONDS.map(f => f.id))
/** Eine Stunde Handel für alle Titel */
export function stunde(b: Boerse, tag: number, r: R = Math.random) {
  b.t++; const m = N(r) * .0016, neu = b.t % STD === 0
  for (const id of ids(b)) {
    if (FID.has(id)) continue
    const f = info(b, id), k = b.k[id], e = !!b.eigen[id], s = f.vol / Math.sqrt(STD); if (!e) k.w *= Math.exp(f.mu / STD + N(r) * s * .55)
    k.p = rund(Math.max(.05, k.p * Math.exp(klemm(Math.log(k.w / k.p) * .0045, -.03, .03) + N(r) * s * .8 + m))); k.h.push(k.p); if (k.h.length > STD + 1) k.h.shift()
    if (neu) { k.f = k.f * .85 + N(r) * f.vol * 1.6; k.d.push(k.p); if (k.d.length > TAGE) k.d.shift(); if (!e && r() < .07) { const g = r() < .54 ? 1 : -1, a = f.vol * (2 + r() * 4); k.w *= Math.exp(g * a); k.p = rund(k.p * Math.exp(g * a * .45)); melde(b, tag, id, `${f.name} ${(g > 0 ? GUT : SCHLECHT)[Math.floor(r() * 5)]}.`, g) } k.w = rund(k.w) }
  }
  for (const f of FONDS) { const k = b.k[f.id]; if (!k) continue; k.p = korb(b, f, 'p'); k.w = korb(b, f, 'w'); k.f = 0; k.h.push(k.p); if (k.h.length > STD + 1) k.h.shift(); if (neu) { k.d.push(k.p); if (k.d.length > TAGE) k.d.shift() } }
}
export const melde = (b: Boerse, d: number, id: string, t: string, g: number) => { b.news.unshift({ d, id, t, g }); if (b.news.length > 12) b.news.length = 12 }
export function neueBoerse(r: R = Math.random): Boerse {
  const b: Boerse = { t: 0, k: {}, dep: {}, news: [], eigen: {}, divs: 0, real: 0 }; for (const f of FIRMEN) { const a = Math.exp(N(r) * .16); b.k[f.id] = { p: rund(f.p), w: f.p * a, f: 0, h: [], d: [] } } for (const f of FONDS) b.k[f.id] = { p: 100, w: 100, f: 0, h: [], d: [] }; for (let i = 0; i < 45 * STD; i++) stunde(b, 0, r); b.news = b.news.slice(0, 4).map(n => ({ ...n, d: 0 })); b.t = 0; return b
}
/** Börse der Spielfigur, beim ersten Zugriff eröffnet. `jetzt` in Spielstunden seit Tag 1. */
export const uhr = (s: State, hour = s.hour) => (s.day - 1) * STD + Math.floor(hour)
export function boerse(s: State): Boerse { if (!s.boerse) { s.boerse = neueBoerse(); s.boerse.t = uhr(s) } const b = s.boerse; if (FIRMEN.some(f => !b.k[f.id]) || FONDS.some(f => !b.k[f.id])) { const n = neueBoerse(); for (const f of FIRMEN) b.k[f.id] ??= n.k[f.id]; for (const f of FONDS) b.k[f.id] ??= { p: korb(b, f, 'p'), w: korb(b, f, 'w'), f: 0, h: [korb(b, f, 'p')], d: [korb(b, f, 'p')] } } return b }
export function handel(s: State, hour = s.hour, r: R = Math.random) { const b = boerse(s), z = uhr(s, hour); if (z - b.t > STD * 40) b.t = z - STD * 40; while (b.t < z) { stunde(b, Math.floor((b.t + 1) / STD) + 1, r); if (b.auf?.length) auftraege(s, b) } return b }
/** Kursaufträge ausführen, sobald der Kurs die Grenze erreicht */
function auftraege(s: State, b: Boerse) { for (const a of [...b.auf!]) { const p = b.k[a.id]?.p; if (p === undefined) { b.auf = b.auf!.filter(q => q !== a); continue } if (a.art === 'kauf' ? p > a.k : p < a.k) continue; const n = a.art === 'verkauf' ? Math.min(a.n, b.dep[a.id]?.n ?? 0) : a.n, e = n > 0 ? a.art === 'kauf' ? kaufe(s, a.id, n) : verkaufe(s, a.id, n) : 'leer'; b.auf = b.auf!.filter(q => q !== a); melde(b, s.day, a.id, e ? `Dein Auftrag für ${info(b, a.id).name} konnte nicht ausgeführt werden.` : `Dein Auftrag ist erledigt: ${n.toLocaleString('de-AT')} × ${info(b, a.id).name} ${a.art === 'kauf' ? 'gekauft' : 'verkauft'}.`, e ? -1 : 1) } }
export const MAXAUF = 6
export function auftrag(s: State, a: Auftrag): string | null { const b = boerse(s); a.n = Math.floor(a.n); if (!(a.n > 0) || !(a.k > 0)) return 'Bitte Stückzahl und Kurs angeben.'; if (a.art === 'verkauf' && a.n > (b.dep[a.id]?.n ?? 0)) return 'So viele Aktien hast du nicht.'; if ((b.auf ??= []).length >= MAXAUF) return 'Mehr als sechs offene Aufträge gehen nicht.'; if (a.art === 'kauf' ? a.k >= b.k[a.id].p : a.k <= b.k[a.id].p) return a.art === 'kauf' ? 'Die Grenze muss unter dem jetzigen Kurs liegen.' : 'Die Grenze muss über dem jetzigen Kurs liegen.'; b.auf.push(a); return null }
/** Sparplan: jede Nacht ein fester Betrag */
export function sparen(s: State): string | null { const b = s.boerse, p = b?.plan; if (!b || !p || !b.k[p.id]) return null; const n = stueck(b, p.id, Math.min(p.a, S.money(s))); if (n < 1 || kaufe(s, p.id, n)) return `Sparplan ${info(b, p.id).name}: heute nicht ausgeführt.`; return null }
/** Geschätztes Potenzial auf ein Jahr: innerer Wert mit Irrtum plus Trend */
export function potenzial(b: Boerse, id: string) { const k = b.k[id], f = info(b, id); return klemm(k.w * Math.exp(k.f) / k.p * (1 + (b.eigen[id] ? .04 : f.mu * 60)) - 1, -.6, 1.5) }
export const urteil = (p: number): [string, number] => p > .3 ? ['Sehr hoch', 5] : p > .15 ? ['Hoch', 4] : p > .04 ? ['Mittel', 3] : p > -.06 ? ['Gering', 2] : ['Eher fallend', 1]
export const risiko = (v: number) => v < .0145 ? 'niedrig' : v < .026 ? 'mittel' : 'hoch'
export const heute = (k: Kurs) => k.h.length > 1 ? k.p / k.h[0] - 1 : 0
export const index = (b: Boerse) => FIRMEN.reduce((n, f) => n + b.k[f.id].p / f.p, 0) / FIRMEN.length * 1000
export const aktien = (b: Boerse, id: string) => info(b, id).n * 1e6
export const depotwert = (s: State) => s.boerse ? Object.entries(s.boerse.dep).reduce((n, [id, d]) => n + d.n * s.boerse!.k[id].p, 0) : 0
/** Höchstens ein Viertel einer fremden Firma, das eigene Papier ganz */
export const frei = (b: Boerse, id: string) => Math.max(0, Math.floor(aktien(b, id) * (b.eigen[id] ? 1 : .25)) - (b.dep[id]?.n ?? 0))
/** Große Aufträge bewegen den Kurs. Liefert den Durchschnittspreis je Aktie samt Gebühr. */
export const druck = (b: Boerse, id: string, n: number) => .5 * n / aktien(b, id)
export const kaufkosten = (b: Boerse, id: string, n: number) => n * b.k[id].p * (1 + druck(b, id, n) / 2) * (1 + GEB)
export const erloes = (b: Boerse, id: string, n: number) => n * b.k[id].p * (1 - druck(b, id, n) / 2) * (1 - GEB)
/** Stückzahl für einen Betrag */
export function stueck(b: Boerse, id: string, euro: number) { let n = Math.floor(euro / (b.k[id].p * (1 + GEB))); while (n > 0 && kaufkosten(b, id, n) > euro) n = Math.min(n - 1, Math.floor(n * euro / kaufkosten(b, id, n))); return Math.max(0, Math.min(n, frei(b, id))) }
export function kaufe(s: State, id: string, n: number): string | null { const b = boerse(s); n = Math.floor(n); if (!(n > 0)) return 'Bitte mindestens eine Aktie wählen.'; if (n > frei(b, id)) return b.eigen[id] ? 'So viele Aktien gibt es nicht.' : 'Mehr als ein Viertel der Firma darfst du nicht halten.'; const k = kaufkosten(b, id, n); if (!S.pay(s, k, `Kauf ${n.toLocaleString('de-AT')} × ${info(b, id).name}`)) return 'Dafür reicht dein Guthaben nicht.'; const d = b.dep[id] ??= { n: 0, ein: 0 }; d.n += n; d.ein += k; b.k[id].p = rund(b.k[id].p * (1 + druck(b, id, n))); return null }
export function verkaufe(s: State, id: string, n: number): string | null { const b = boerse(s), d = b.dep[id]; n = Math.floor(n); if (!d || !(n > 0) || n > d.n) return 'So viele Aktien hast du nicht.'; const e = erloes(b, id, n), a = d.ein * n / d.n; S.gain(s, e, `Verkauf ${n.toLocaleString('de-AT')} × ${info(b, id).name}`); b.real += e - a; d.n -= n; d.ein -= a; if (!d.n) delete b.dep[id]; b.k[id].p = rund(Math.max(.05, b.k[id].p * (1 - druck(b, id, n)))); return null }
/** Dividenden über Nacht */
export function dividende(s: State): number { const b = s.boerse; if (!b) return 0; let a = 0; for (const [id, d] of Object.entries(b.dep)) a += d.n * b.k[id].p * info(b, id).div; a = Math.round(a); b.divs += a; return a }
/** Eigenes Papier einführen: `wert` ist der Firmenwert, `halte` der eigene Anteil danach */
export function einfuehren(s: State, id: string, e: Omit<Eigen, 'd'>, preis: number, wert: number, halte: number, hype: number) { const b = boerse(s), p = rund(preis * (1 + hype)); b.eigen[id] = { ...e, d: s.day }; b.k[id] = { p, w: wert / (e.n * 1e6), f: 0, h: [rund(preis), p], d: [rund(preis), p] }; const n = Math.round(e.n * 1e6 * halte); if (n > 0) b.dep[id] = { n, ein: 0 }; melde(b, s.day, id, `${e.name} geht an die Börse und startet mit ${hype >= 0 ? '+' : '−'}${Math.abs(hype * 100).toFixed(0)} %.`, hype >= 0 ? 1 : -1) }
export function streichen(s: State, id: string) { const b = s.boerse; if (!b) return; delete b.eigen[id]; delete b.k[id]; delete b.dep[id]; b.news = b.news.filter(n => n.id !== id) }
