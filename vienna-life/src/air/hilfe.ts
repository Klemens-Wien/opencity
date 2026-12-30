import type { CraftModel } from './data'
import { pilot, type Flight, type Stick } from './flight'
export interface Piste { a: [number, number]; b: [number, number]; na: string; nb: string; ya: number; yb: number }
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** Landerichtung: Schwelle, Richtung, Länge, Höhe und Name */
export interface Ziel { x: number; z: number; ux: number; uz: number; L: number; y: number; n: string }
export const ziele = (R: Piste[]): Ziel[] => R.flatMap(r => { const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), ux = (r.b[0] - r.a[0]) / L, uz = (r.b[1] - r.a[1]) / L; return [{ x: r.a[0], z: r.a[1], ux, uz, L, y: r.ya, n: r.na }, { x: r.b[0], z: r.b[1], ux: -ux, uz: -uz, L, y: r.yb, n: r.nb }] })
/** Weg bis zum Aufsetzpunkt (positiv davor) und seitlicher Versatz */
export const lage = (q: Ziel, x: number, z: number) => { const ex = x - q.x, ez = z - q.z; return { d: 330 - (ex * q.ux + ez * q.uz), t: ex * -q.uz + ez * q.ux } }
const vorlauf = (m: CraftModel) => m.kind === 'prop' ? 3200 : m.kind === 'jet' ? 7000 : 8500
/** Landerichtung mit dem kürzesten Weg */
export function beste(R: Piste[], f: Flight): Ziel { const V = vorlauf(f.m), k = (q: Ziel) => { const gx = q.x - q.ux * V, gz = q.z - q.uz * V, h = Math.atan2(gx - f.p.x, gz - f.p.z), l = lage(q, f.p.x, f.p.z), drin = l.d > 1200 && Math.abs(l.t) < l.d * .25 && Math.cos(f.yaw - Math.atan2(q.ux, q.uz)) > .5; return drin ? l.d * .4 : Math.hypot(gx - f.p.x, gz - f.p.z) + Math.abs(wrap(h - Math.atan2(q.ux, q.uz))) * 2400 + Math.abs(wrap(h - f.yaw)) * 900 }; return ziele(R).sort((a, b) => k(a) - k(b))[0] }
/** Landet selbsttätig: Anflugpunkt, Gleitweg, Aufsetzen, Ausrollen */
export class Landung {
  phase: 'hin' | 'anflug' | 'rollt' | 'fertig' = 'hin'; d = 0
  constructor(public q: Ziel) {}
  step(f: Flight, s: Stick, dt: number) {
    const q = this.q, m = f.m, { d, t } = lage(q, f.p.x, f.p.z), V = vorlauf(m), kurs = Math.atan2(q.ux, q.uz), vo = m.vs * 1.32, h = f.p.y - m.cg - q.y; this.d = d; s.assist = true
    if (f.wheels && this.phase === 'anflug') this.phase = 'rollt'
    if (this.phase === 'rollt') { s.thr = 0; s.pull = f.wheels ? 0 : -.05; s.roll = 0; s.brake = f.wheels ? 1 : 0; const dy = wrap(kurs - f.yaw); s.yaw = clamp(dy * 3 + clamp(t * .01, -.12, .12) * 3, -1, 1); if (f.speed < 1.5) { this.phase = 'fertig'; s.yaw = 0 } return }
    const gut = d > 900 && Math.abs(t) < Math.max(260, d * .3) && Math.cos(f.yaw - kurs) > .4; if (this.phase === 'hin' && gut && d < V * 1.6) this.phase = 'anflug'
    if (this.phase === 'hin') { // Erst seitlich am Anflugpunkt vorbei, dann eindrehen
      const rad = m.kind === 'prop' ? 700 : 2600, vorn = d < V, sd = Math.sign(t) || 1, a = vorn ? V + rad * .6 : V * 1.05, o = vorn ? sd * Math.max(rad * 1.5, Math.min(Math.abs(t), rad * 2.4)) : 0, gx = q.x - q.ux * (a - 330) - q.uz * o, gz = q.z - q.uz * (a - 330) + q.ux * o, nah = Math.hypot(gx - f.p.x, gz - f.p.z); if (vorn && nah < rad * .7) { const X = q.x - q.ux * (V - 330), Z = q.z - q.uz * (V - 330); pilot(f, X, q.y + V * .0524 + m.cg, Z, m.vs * 1.6, s) } else pilot(f, gx, q.y + Math.max(260, V * .0524) + m.cg, gz, Math.max(m.vs * 1.6, Math.min(m.vmax * .7, nah / 45)), s); f.flapT = 0; if (nah < V * .8) { f.flapT = .334 } return
    }
    const lead = Math.max(500, Math.min(1500, d * .5)), X = q.x - q.ux * (d - lead - 330), Z = q.z - q.uz * (d - lead - 330), gl = Math.max(0, d) * .0524, vz = -f.speed * .0524, fl = m.kind === 'liner' ? 13 : m.kind === 'jet' ? 9 : 6; f.gearT = d < V * .75 ? 1 : f.gearT; f.flapT = d < V * .6 ? 1 : .667
    pilot(f, X, f.p.y, Z, vo + clamp((d - V * .6) / V, 0, 1) * m.vs * .3, s); s.roll = clamp(s.roll, -.7, .7)
    const soll = h < fl ? -Math.max(.7, h * .14 + .5) : clamp(vz + (gl - h) * .13, -f.speed * .11, 1.5), V0 = Math.max(10, f.speed); s.pull = clamp(((soll - f.v.y) / V0) * (h < fl ? 7 : 5), -.5, .75); if (h < fl) { s.thr = Math.max(0, s.thr - dt * .5); s.roll = clamp(-f.bank * 0 + clamp(wrap(kurs - f.yaw), -.1, .1) * 1.5, -.25, .25) }
  }
}
/** Einfaches Fliegen: hebt selbst ab, hält Mindestfahrt und fängt vor dem Aufsetzen ab. Verändert nur, was die Spielfigur nicht selbst vorgibt. */
export function helfer(f: Flight, s: Stick, h: number, pisteUnten: boolean, start: boolean) {
  const m = f.m; if (m.kind === 'heli') return; const V = f.speed
  if (f.wheels) { if (start && s.thr > .7 && V > m.vs * 1.14 && !s.pull) s.pull = .38; if (start && V < 4 && s.thr > .3) f.flapT = Math.max(f.flapT, .334); return }
  if (start && h < 60 && s.thr > .6 && !s.pull) { s.pull = f.pitchA > .16 ? 0 : .3; return }
  if (m.retract && start && h > 40 && f.v.y > 1) f.gearT = 0; if (start && h > 130 && V > m.vs * 1.5) f.flapT = 0
  if (V < m.vs * 1.22 && h > 14) { s.thr = Math.max(s.thr, .75); if (s.pull > 0) s.pull *= clamp((V / m.vs - 1.02) / .2, 0, 1) }
  if (pisteUnten && f.v.y < 0 && h < 220 && V < m.vs * 2 && m.retract) f.gearT = 1
  if (h < 11 && f.v.y < -1.1 && f.gear > .9 && s.pull < .5) s.pull = Math.max(s.pull, clamp((-1 - Math.max(0, h - 4) * .22 - f.v.y) * .16, 0, .6))
}
/** Nächster Handgriff in einfachen Worten */
export function tipp(f: Flight, s: Stick, h: number, start: boolean, touch: boolean, L: Landung | null, km: number, assist: boolean): [string, string] {
  const m = f.m, gas = touch ? 'Gas' : 'W', runter = touch ? 'Stick nach unten' : '↓', land = touch ? '„Landen“' : 'L'
  if (L) return L.phase === 'hin' ? [`Automatische Landung auf Piste ${L.q.n}`, `Fliegt zum Anflugpunkt. Lenken bricht ab.`] : L.phase === 'anflug' ? [`Anflug auf Piste ${L.q.n}`, `Noch ${(Math.max(0, L.d) / 1000).toFixed(1).replace('.', ',')} km. Lehn dich zurück.`] : ['Aufgesetzt', 'Die Maschine bremst von selbst.']
  if (m.kind === 'heli') return f.wheels ? ['Abheben', touch ? 'Gas halten: Der Hubschrauber steigt' : 'W halten: Der Hubschrauber steigt'] : ['Hubschrauber', touch ? 'Gas steigt, Bremse sinkt, Stick neigt und dreht' : 'W steigen, S sinken, ↑ vorwärts, A und D drehen']
  if (f.wheels && !start) return ['Gelandet', touch ? 'Bremse halten, dann „Aussteigen“' : 'S oder Leertaste bremst, E zum Aussteigen']
  if (f.wheels) return s.thr < .8 && f.speed < m.vs * .5 ? ['1. Schub geben', `${gas} halten, bis der Schub voll ist`] : f.speed < m.vs * 1.1 ? ['2. Geradeaus beschleunigen', `Auf der Linie bleiben, abheben bei ${Math.round(m.vs * 1.14 * 3.6)} km/h`] : ['3. Abheben', assist ? 'Die Nase hebt sich von selbst' : `${runter} hebt die Nase`]
  if (start && h < 160) return ['4. Steigen', m.retract && f.gearT ? `Weiter steigen, dann Fahrwerk einfahren${touch ? '' : ' (G)'}` : 'Weiter steigen, dann frei fliegen']
  return ['Freier Flug', km < 14 ? `${touch ? 'Stick' : 'Pfeiltasten'} lenken. ${land} landet automatisch` : `${touch ? 'Stick' : 'Pfeiltasten'} lenken. ${land} bringt dich zum Flughafen zurück`]
}
