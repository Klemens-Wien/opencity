import * as THREE from 'three'
/** Achterbahnen als Raumkurven: Verlauf, Neigung und Energiebilanz, ohne Darstellung */
export interface BahnDef { x: number; z: number; pts: [number, number, number][]; closed: boolean; lift: [number, number]; vl: number; drag: number; vmin: number; bank: number; brake?: number }
/** Punkte: Osten, Süden, Höhe über dem Platz */
export const WIRBEL: BahnDef = { x: 1805, z: -914, closed: true, lift: [.03, .17], vl: 5.2, drag: .0011, vmin: 4, bank: 1, pts: [
  [0, 0, 10], [9, -1, 10], [18, -3, 11], [40, -9, 21], [64, -16, 34], [80, -21, 41.5], [92, -25, 43], [104, -29, 38], [117, -33, 26], [130, -37, 19.8],
  // Looping
  [143, -40, 20.8], [152, -41, 26.2], [152, -41.4, 33.2], [144, -41.4, 36.6], [136, -42.6, 33.2], [136.5, -44, 26.2], [146, -46, 20.8], [160, -48, 19.8],
  [182, -47, 23], [203, -36, 29], [212, -14, 31], [203, 8, 24], [182, 18, 17], [160, 18, 20], [140, 15, 25], [120, 17, 19], [100, 24, 15], [82, 36, 18], [64, 44, 21.5], [44, 42, 17], [30, 30, 14.6], [16, 25, 17], [-4, 30, 18.5], [-24, 32, 16], [-40, 22, 14.4], [-42, 8, 12.6], [-32, 1.5, 10.7], [-20, 0, 10], [-10, 0, 10]] }
export const WILDWASSER: BahnDef = { x: 1889, z: -955, closed: true, lift: [.2, .36], vl: 2.6, drag: .02, vmin: 2.6, bank: .15, pts: [[0, 0, 8.6], [7, 2, 8.6], [12, 7, 9], [17, 10, 11], [27, 13, 16.5], [38, 15, 20], [48, 14, 20.8], [58, 8, 20.6], [62, -3, 20.4], [57, -13, 20.2], [45, -17, 20], [32, -16, 19.8], [20, -11, 19.4], [8, -7, 16.5], [-4, -4.5, 11], [-12, -3, 8.8], [-16, -1.6, 8.6], [-12, .2, 8.6], [-6, -.4, 8.6]] }
export const RUTSCHE: BahnDef = { x: 2235, z: -725, closed: false, lift: [2, 2], vl: 0, drag: .016, vmin: 2.2, bank: .5, pts: Array.from({ length: 34 }, (_, i): [number, number, number] => { const a = i * .62, r = 4.1 + (i > 30 ? (i - 30) * 1.4 : 0); return [Math.cos(a) * r, Math.sin(a) * r, 19.6 - i * .56] }) }
export class Bahn {
  L: number; n: number; p: THREE.Vector3[] = []; t: THREE.Vector3[] = []; u: THREE.Vector3[] = []; top = 0; ltop = 0
  constructor(public d: BahnDef, y0: number) {
    const c = new THREE.CatmullRomCurve3(d.pts.map(([x, z, h]) => new THREE.Vector3(d.x + x, y0 + h, d.z + z)), d.closed, 'centripetal'); c.arcLengthDivisions = 1600; this.L = c.getLength(); const n = this.n = Math.round(this.L / .75); for (let i = 0; i <= n; i++) { const q = d.closed ? (i % n) / n : i / n; this.p.push(c.getPointAt(q)); this.t.push(c.getTangentAt(q)) } this.top = Math.max(...this.p.map(p => p.y))
    // Oben ist die Richtung der gefühlten Schwere: dadurch stimmen Kurvenneigung und Looping
    const raw = this.p.map((p, i) => { const a = this.t[this.w(i - 2)], b = this.t[this.w(i + 2)], k = b.clone().sub(a).multiplyScalar(1 / 3), v2 = this.lifted(i / n) ? 9 : Math.min(420, 2 * 9.81 * Math.max(1, this.top - p.y) * .85); return new THREE.Vector3(0, 9.81, 0).addScaledVector(k, v2 * d.bank) }); for (let i = 0; i <= n; i++) { const s = new THREE.Vector3(); for (let j = -5; j <= 5; j++) s.addScaledVector(raw[this.w(i + j)], 6 - Math.abs(j)); this.u.push(s.addScaledVector(this.t[i], -s.dot(this.t[i])).normalize()) }
  }
  w(i: number) { return this.d.closed ? ((i % this.n) + this.n) % this.n : Math.max(0, Math.min(this.n, i)) }
  lifted(q: number) { return q > this.d.lift[0] && q < this.d.lift[1] }
  at(s: number, P: THREE.Vector3, T: THREE.Vector3, U: THREE.Vector3) { const f = s / this.L * this.n, i = Math.floor(f), k = f - i, a = this.w(i), b = this.w(i + 1); P.lerpVectors(this.p[a], this.p[b], k); T.lerpVectors(this.t[a], this.t[b], k).normalize(); U.lerpVectors(this.u[a], this.u[b], k); U.addScaledVector(T, -U.dot(T)).normalize() }
  /** Geschwindigkeit nach einem Zeitschritt: Hangabtrieb, Luftwiderstand, Kettenlift, Mindesttempo */
  step(s: number, v: number, dt: number) { const q = (this.d.closed ? ((s / this.L) % 1 + 1) % 1 : Math.min(1, s / this.L)), i = this.w(Math.round(q * this.n)); v += (-9.81 * this.t[i].y - this.d.drag * v * v - .12) * dt; if (this.lifted(q)) v = Math.max(v, this.d.vl); return Math.max(this.d.vmin, v) }
}
