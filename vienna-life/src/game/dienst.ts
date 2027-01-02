import * as S from './state'
/** Dienstplan, Laune und Ausbau der Personalräume. Reine Logik ohne Darstellung. */
export type Schicht = 'flex' | 'frueh' | 'spaet' | 'nacht'
export const SCHICHT: Record<Schicht, { n: string; x: string; von: number; bis: number }> = { flex: { n: 'Auf Abruf', x: 'rund um die Uhr im Haus, das macht auf Dauer müde', von: 0, bis: 24 }, frueh: { n: 'Frühdienst', x: '6 bis 14 Uhr', von: 6, bis: 14 }, spaet: { n: 'Spätdienst', x: '14 bis 22 Uhr', von: 14, bis: 22 }, nacht: { n: 'Nachtdienst', x: '22 bis 6 Uhr', von: 22, bis: 30 } }
export const TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
export const tagDerWoche = (tag: number) => (tag - 1 + 70000) % 7
export const START = .55
export interface Trakt { z: number; k: number; f: number }
export const AUSBAU: { id: keyof Trakt; n: string; x: string; stufen: [string, number][] }[] = [
  { id: 'z', n: 'Zimmer', x: 'Betten, Teppiche und Licht in den Personalzimmern', stufen: [['schlicht', 0], ['wohnlich', 45000], ['wie im Hotel', 140000]] },
  { id: 'k', n: 'Personalküche', x: 'Herd, Esstisch und Kaffeemaschine', stufen: [['Teeküche', 0], ['Wohnküche', 60000], ['Profiküche', 160000]] },
  { id: 'f', n: 'Aufenthaltsraum', x: 'Sofas, Fernseher und Billardtisch', stufen: [['leer', 0], ['gemütlich', 35000], ['mit Billard und Bar', 95000]] }
]
export const trakt = (s: S.State, haus: string): Trakt => s.trakt?.[haus] ?? { z: 0, k: 0, f: 0 }
/** Das beste Personalgeschoß unter den eigenen Villen zählt für alle */
export const bester = (s: S.State): Trakt => { const L = Object.entries(s.trakt ?? {}).filter(([id]) => S.hasHome(s, id)).map(e => e[1]); return L.sort((a, b) => b.z + b.k + b.f - a.z - a.k - a.f)[0] ?? { z: 0, k: 0, f: 0 } }
export const laune = (p: S.Angestellt) => p.laune ?? START
export const launeText = (l: number) => l > .85 ? 'begeistert' : l > .7 ? 'sehr zufrieden' : l > .5 ? 'zufrieden' : l > .35 ? 'etwas müde' : 'unzufrieden'
/** Worauf sich die Laune einpendelt */
export const ziel = (s: S.State, p: S.Angestellt) => { const t = bester(s); return Math.min(1, .34 + t.z * .09 + t.k * .07 + t.f * .06 + ((p.schicht ?? 'flex') === 'flex' ? 0 : .1) + (p.frei === undefined ? 0 : .12)) }
export const freiHeute = (p: S.Angestellt, tag: number) => p.frei !== undefined && p.frei === tagDerWoche(tag)
/** Ist die Person gerade im Dienst? */
export const imDienst = (p: S.Angestellt, tag: number, stunde: number) => { if (freiHeute(p, tag)) return false; const q = SCHICHT[p.schicht ?? 'flex'], h = (stunde % 24 + 24) % 24; return h >= q.von && h < q.bis || q.bis > 24 && h < q.bis - 24 }
export const hoch = (p: S.Angestellt, d: number) => { p.laune = Math.max(0, Math.min(1, laune(p) + d)); if (d > 0 && laune(p) > .45) delete p.weg }
/** Wirkung eines gut gelaunten Menschen: 1 normal, 1,5 begeistert, 0,5 unzufrieden */
export const schwung = (p: S.Angestellt) => { const l = laune(p); return l > .7 ? 1.5 : l > .35 ? 1 : .5 }
export const praemie = (s: S.State, p: S.Angestellt): string | null => { if (p.praemie !== undefined && s.day - p.praemie < 3) return `${p.n} hat erst vor Kurzem eine Prämie bekommen.`; if (!S.pay(s, p.lohn * 5, 'Prämie für ' + p.n)) return 'Dafür reicht dein Geld nicht.'; p.praemie = s.day; hoch(p, .2); return null }
export const erhoehung = (p: S.Angestellt) => { p.lohn = Math.round(p.lohn * 1.1 / 10) * 10; hoch(p, .16); delete p.weg }
export const ausbauen = (s: S.State, haus: string, id: keyof Trakt): string | null => { const t = trakt(s, haus), A = AUSBAU.find(a => a.id === id)!, n = A.stufen[t[id] + 1]; if (!n) return 'Hier ist schon alles ausgebaut.'; if (!S.pay(s, n[1], `${A.n}: ${n[0]}`)) return 'Dafür reicht dein Geld nicht.'; (s.trakt ??= {})[haus] = { ...t, [id]: t[id] + 1 }; for (const p of s.pers ?? []) hoch(p, .08); return null }
/** Nach jeder Nacht: Laune pendelt sich ein, Unzufriedene bekommen andere Angebote und gehen nach drei Tagen. Liefert Meldungen. */
export function nachtlaune(s: S.State, R: () => number = Math.random): string[] {
  const M: string[] = []; for (const p of [...s.pers ?? []]) { p.laune = laune(p) + (ziel(s, p) - laune(p)) * .2; if (p.weg !== undefined && s.day > p.weg) { S.entlassen(s, p.id); M.push(`${p.n} hat gekündigt und arbeitet jetzt für die Nachbarn.`); continue } if (p.weg === undefined && laune(p) < .4 && s.day - p.seit > 6 && R() < .05) { p.weg = s.day + 3; M.push(`${p.n} hat ein anderes Angebot bekommen und überlegt noch drei Tage. Eine Prämie, mehr Lohn oder ein freier Tag helfen.`) } } return M
}
