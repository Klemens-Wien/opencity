/** Freestyle: Namen, Wertung und Serien der Tricks. Reine Rechnung ohne Darstellung, damit sie sich prüfen lässt */
export const PI = Math.PI
export const GRABS: { id: string; n: string; taste: string }[] = [{ id: 'mute', n: 'Mute Grab', taste: 'ohne Richtung' }, { id: 'japan', n: 'Japan Grab', taste: 'mit A' }, { id: 'safety', n: 'Safety Grab', taste: 'mit D' }, { id: 'truck', n: 'Truck Driver', taste: 'mit W' }, { id: 'tail', n: 'Tail Grab', taste: 'mit S' }]
/** Wahl des Griffs nach der Richtung beim Zupacken */
export const grabWahl = (x: number, y: number) => Math.abs(x) > Math.abs(y) && Math.abs(x) > .3 ? x < 0 ? 1 : 2 : y > .3 ? 3 : y < -.3 ? 4 : 0
export interface Luft { /** Drehung um die Hochachse und Überschlag, Radiant; flip + = vorwärts */ spin: number; flip: number; /** Haltezeit und Griff */ grab: number; art: number; /** Flugzeit in Sekunden */ zeit: number }
export interface Wert { n: string; p: number; spin: number; flips: number }
const MAL = ['', '', 'Doppelter ', 'Dreifacher ', 'Vierfacher ']
export function werte(l: Luft): Wert | null {
  const spin = Math.round(Math.abs(l.spin) / PI) * 180, flips = Math.round(Math.abs(l.flip) / (2 * PI)), g = l.grab > .18 ? GRABS[l.art] : null, T: string[] = []; if (flips) T.push(`${MAL[Math.min(4, flips)]}${l.flip > 0 ? 'Frontflip' : 'Backflip'}`); if (spin) T.push(String(spin)); if (!T.length && !g && l.zeit < .65) return null
  let p = l.zeit * 60 + spin / 180 * 90 * (1 + spin / 1440) + flips * 260 * (1 + .35 * Math.max(0, flips - 1)); if (flips && spin) p *= 1.2; if (g) { p += 60 + 90 * Math.min(1, l.grab / .8); T.push((T.length ? 'mit ' : '') + g.n) } return { n: T.join(' ') || 'Gerader Sprung', p: Math.round(p), spin, flips }
}
/** Güte der Landung aus Restdrehung, Restüberschlag und Aufprall. 0 = Sturz */
export function landung(quer: number, kipp: number, prall: number) { if (kipp > .95 || quer > .95 || prall > 12.5) return 0; const s = Math.max(kipp / .95, quer / .95, Math.max(0, prall - 5) / 7.5); return s < .3 ? 1.2 : s < .68 ? 1 : .7 }
export const GUETE = (g: number) => g >= 1.2 ? 'Perfekt gelandet' : g >= 1 ? 'Sauber gelandet' : 'Gerade noch gelandet'
/** Folge von Tricks: Wer dranbleibt, sammelt mehr; Wiederholungen zählen weniger */
export class Serie { n = 0; rest = 0; da: Record<string, number> = {}; summe = 0; best: { n: string; p: number } = { n: '', p: 0 }
  tick(dt: number) { if (this.rest > 0 && (this.rest -= dt) <= 0) this.n = 0 }
  get mal() { return 1 + Math.min(4, this.n) * .25 }
  dazu(n: string, p: number) { const w = this.da[n] ?? 0; this.da[n] = w + 1; const q = Math.round(p * this.mal * (w ? w > 1 ? .4 : .6 : 1)); this.n++; this.rest = 7; this.summe += q; if (q > this.best.p) this.best = { n, p: q }; return q }
  aus() { this.n = 0; this.rest = 0 } }
// ---------- Hindernisse ----------
export type Art = 'kicker' | 'rail' | 'box' | 'rainbow' | 'tube'
export interface Element { k: Art; /** Strecke ab Parkbeginn und seitlicher Versatz */ s: number; o: number; /** Kicker: Höhe, Anlauframpe, Tisch, Landung, Breite */ H?: number; R?: number; T?: number; La?: number; W?: number; /** Länge des Geländers */ L?: number }
export const glatt = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Höhe eines Kickers über dem Schnee; u in Fahrtrichtung, w quer */
export function kicker(E: Element, u: number, w: number) { const H = E.H!, R = E.R!, T = E.T!, L = E.La!; if (u <= 0 || u >= R + T + L) return 0; const a = Math.abs(w) - E.W! / 2; if (a > 1.7) return 0; const k = 1 - glatt(0, 1.7, a), D = H * .82; let h: number; if (u < R) h = H * (u / R) ** 2; else if (u < R + T) h = D + (H - D) * (1 - glatt(0, .5, u - R)); else { const t = (u - R - T) / L; h = D * (1 - t + Math.sin(t * 2 * PI) / (2 * PI) * .8) } return h * k }
/** Steigung an der Kante des Kickers */
export const kante = (E: Element) => 2 * E.H! / E.R!
/** Flugzeit, für die ein Kicker gebaut ist */
export const flugzeit = (E: Element) => .78 + .3 * E.H!
/** Anfahrt und Höhe der Geländer über dem Schnee; u ab Beginn der Anfahrtsrampe */
export const RAMPE = 3.2
export const gelaender = (E: Element, t: number) => E.k === 'rainbow' ? .55 + 1.25 * Math.sin(t * PI) : E.k === 'tube' ? .78 : E.k === 'box' ? .5 : .62
/** Wettbewerbe */
export interface Bewerb { id: string; n: string; text: string; park: string; /** Abschnitt des Parks */ von: number; bis: number; versuche: number; /** So viele Läufe zählen */ zaehlt: number; /** nur der beste Trick zählt */ einzel?: boolean; /** Punkte, mit denen man vorne mitfährt */ stark: number; preis: number }
export const GEGNER = ['Jonas Fellrich', 'Matteo Brandis', 'Nils Hovdal', 'Luc Vernoux', 'Ryo Tanabe', 'Cole Barrington', 'Andri Camathias', 'Elias Stöckner', 'Pekka Saarnio']
export const WCP = [100, 80, 60, 50, 45, 40, 36, 32, 29, 26]
/** Rangliste: Werte der Gegner um die starke Marke herum, dazu der eigene; hoch = true, wenn mehr besser ist */
export function rangliste(stark: number, ich: number, hoch: boolean, r: () => number = Math.random) { const L = GEGNER.map((n, i) => ({ n, v: hoch ? stark * (1.08 - i * .085 + (r() - .5) * .16) : stark * (.985 + i * .032 + (r() - .5) * .05), ich: false })); L.push({ n: 'Du', v: ich, ich: true }); L.sort((a, b) => hoch ? b.v - a.v : a.v - b.v); return L }
