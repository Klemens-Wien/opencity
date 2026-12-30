import { Quaternion, Vector3 } from 'three'
import type { CraftModel } from './data'
/** Eingaben: ziehen (+ = Nase hoch), rollen und Seitenruder (+ = links), Schubhebel 0..1, Bremse */
export interface Stick { pull: number; roll: number; yaw: number; thr: number; brake: number; /** Hubschrauber: steigen und sinken */ lift: number; assist: boolean }
export interface Env { ground(x: number, z: number, y: number): number; /** Dachhöhe, -Infinity im Freien */ top(x: number, z: number): number; water(x: number, z: number): boolean; wind?: { x: number; z: number; g: number } }
const G = 9.81, AM = .26, clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v
const F = new Vector3(), U = new Vector3(), Lf = new Vector3(), A = new Vector3(), W = new Vector3(), VH = new Vector3(), LD = new Vector3(), P = new Vector3(), R = new Vector3(), T = new Vector3(), Q = new Quaternion(), AIR = new Vector3()
/** Flugmechanik mit sechs Freiheitsgraden. Auftrieb und Widerstand sind auf die Überziehgeschwindigkeit bezogen, die Steuerung gibt Anstellwinkel und Querlage vor. */
export class Flight {
  p = new Vector3(); q = new Quaternion(); v = new Vector3(); w = new Vector3(); thr = 0; flap = 0; flapT = 0; gear = 1; gearT = 1; spoil = 0; power = 0; on = false; fuel = 1; health = 1
  alpha = 0; beta = 0; gee = 1; stall = false; wheels = 0; steer = 0; pull = 0; roll = 0; comp = [0, 0, 0]; hit = 0; hitAt = new Vector3(); wreck = false; sunk = 0; revs = 0; /** Zeit seit dem letzten Bodenkontakt: Störklappen halten die Maschine nach dem Aufsetzen am Boden */ private touch = 9
  constructor(public m: CraftModel) {}
  place(x: number, y: number, z: number, yaw: number) { this.p.set(x, y + this.m.cg, z); this.q.setFromAxisAngle(T.set(0, 1, 0), yaw); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.thr = this.power = 0; this.gear = this.gearT = 1; this.flap = this.flapT = 0; this.wreck = false; this.touch = 9 }
  /** Setzt die Maschine fliegend ab */
  launch(x: number, y: number, z: number, yaw: number, speed: number) { this.place(x, y, z, yaw); this.v.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed); this.on = true; this.thr = this.power = .6; if (this.m.retract) this.gear = this.gearT = 0 }
  get speed() { return this.v.length() } get yaw() { F.set(0, 0, 1).applyQuaternion(this.q); return Math.atan2(F.x, F.z) }
  get pitchA() { F.set(0, 0, 1).applyQuaternion(this.q); return Math.asin(clamp(F.y, -1, 1)) }
  /** Querlage, positiv nach links */ get bank() { Lf.set(1, 0, 0).applyQuaternion(this.q); U.set(0, 1, 0).applyQuaternion(this.q); return Math.atan2(-Lf.y, U.y) }
  get grounded() { return this.wheels > 0 }
  cl(a: number) { const c = a < AM ? .12 + .88 * a / AM : Math.max(.45, 1 - (a - AM) * 2.4); return Math.max(-.7, c) + this.flap * .5 }
  step(dt: number, s: Stick, e: Env) { const n = Math.max(1, Math.ceil(dt / .0084)), h = dt / n; this.hit = 0; for (let i = 0; i < n; i++) this.m.kind === 'heli' ? this.heli(h, s, e) : this.plane(h, s, e) }
  private common(h: number, s: Stick) {
    const m = this.m; this.thr = s.thr; const run = this.on && this.fuel > 0 && !this.wreck, tg = run ? m.kind === 'heli' ? 1 : .06 + .94 * s.thr : 0; this.power += (tg - this.power) * (1 - Math.exp(-h * (m.kind === 'prop' ? 3 : m.kind === 'heli' ? .8 : .75))); this.revs += h * this.power
    if (run) this.fuel = Math.max(0, this.fuel - h * (.12 + .88 * this.power) / (m.kind === 'prop' ? 5400 : 4200)); const go = (a: number, b: number, r: number) => a + clamp(b - a, -h * r, h * r); this.flap = go(this.flap, this.flapT, .28); this.gear = go(this.gear, m.retract ? this.gearT : 1, .3); this.steer = go(this.steer, s.yaw, 3); this.pull = go(this.pull, s.pull, 4); this.roll = go(this.roll, s.roll, 5)
    F.set(0, 0, 1).applyQuaternion(this.q); U.set(0, 1, 0).applyQuaternion(this.q); Lf.set(1, 0, 0).applyQuaternion(this.q)
  }
  private integrate(h: number) { this.v.addScaledVector(A, h); this.p.addScaledVector(this.v, h); const w = this.w.length(); if (w > 1e-6) { T.copy(this.w).divideScalar(w); this.q.premultiply(Q.setFromAxisAngle(T, w * h)).normalize() } }
  private plane(h: number, s: Stick, e: Env) {
    this.common(h, s); const m = this.m, w = e.wind; AIR.copy(this.v); if (w) { const k = this.wheels ? .15 : 1; AIR.x -= w.x * k; AIR.z -= w.z * k; AIR.y -= w.g * k } const V = AIR.length(), vf = AIR.dot(F), vu = AIR.dot(U), vl = AIR.dot(Lf); A.set(0, -G, 0)
    const al = this.alpha = Math.atan2(-vu, Math.max(vf, 1)), be = this.beta = Math.atan2(vl, Math.max(vf, 1)), qn = Math.max(0, vf) ** 2 / m.vs ** 2, qa = V * V / m.vs ** 2, cl = this.cl(al) * (1 - (this.touch < 2.5 ? .8 : .45) * this.spoil), tr = m.vmax ** 2 / m.vs ** 2, ft = m.kind === 'prop' ? .42 : .62, cd0 = m.tw * ft / tr; this.stall = !this.wheels && al > AM * .93 && V > 4
    if (V > .5) { VH.copy(AIR).divideScalar(V); LD.copy(U).addScaledVector(VH, -U.dot(VH)).normalize(); A.addScaledVector(LD, G * qn * cl); A.addScaledVector(VH, -G * qa * (cd0 + m.kd * cl * cl * (this.wheels ? .5 : 1) + (m.retract ? this.gear * .014 : 0) + this.flap * .028 + this.spoil * .07 + Math.max(0, Math.abs(al) - AM) * .8)); A.addScaledVector(Lf, -G * qa * be * 1.3) } else { VH.copy(F); LD.copy(U) }
    this.gee = A.dot(U) / G + U.y; const rev = this.wheels && m.kind !== 'prop' && s.brake > .5 && s.thr < .05 && vf > 12; A.addScaledVector(F, rev ? -G * .11 : G * m.tw * this.power * Math.max(0, 1 - (1 - ft) * Math.max(0, vf) / m.vmax) * (this.power < .07 && vf < 2 ? 0 : 1)); this.spoil += ((s.thr < .1 && vf > 10 && this.touch < 2.5 && this.pull < .6 || !this.wheels && s.brake > .5 ? 1 : 0) - this.spoil) * Math.min(1, h * (this.touch < 2.5 ? 8 : 3)); this.touch = this.wheels ? 0 : this.touch + h
    // Rudermomente: folgen der Bahn, dazu Anstellwinkel, Schiebewinkel und Querlage
    const auth = clamp((V / m.vs - .32) / .5, 0, 1); W.set(0, 0, 0); if (V > 6) W.crossVectors(AIR, A).divideScalar(V * V); const gam = VH.y, up = Math.max(.42, LD.y), need = Math.sqrt(Math.max(.05, 1 - gam * gam)) / up / Math.max(.05, qn), inv = (c: number) => clamp((c - this.flap * .5 - .12) / .88 * AM, -.12, .195)
    const air = this.wheels === 0 || al > .06, trim = air ? inv(need) : 0, dg = m.g / Math.max(.05, qn) / .88 * AM, pl = this.pull; const cmd = trim + (pl > 0 ? pl * Math.min(air ? .285 - trim : .2, dg) : pl * Math.min(.16 + trim, dg * .7)); W.addScaledVector(Lf, -clamp((cmd - al) * 2.6, -.9, .9)); W.addScaledVector(U, be * 1.7 + this.steer * .16)
    const bank = Math.atan2(-Lf.y, U.y); let rr = this.roll * m.roll; if (this.wheels) rr = clamp(-bank * 2, -1, 1); else if (s.assist) rr = clamp((this.roll * (m.kind === 'liner' ? .62 : 1.02) - bank) * 2.1, -m.roll, m.roll); W.addScaledVector(F, -rr); this.w.lerp(W, 1 - Math.exp(-h * 6.5 * auth))
    if (w && !this.wheels) { this.w.addScaledVector(F, w.g * h * .22) }
    this.contact(h, s, e); this.integrate(h)
  }
  private heli(h: number, s: Stick, e: Env) {
    this.common(h, s); const m = this.m, w = e.wind; AIR.copy(this.v); if (w && !this.wheels) { AIR.x -= w.x; AIR.z -= w.z } A.set(0, -G, 0); const yaw = Math.atan2(F.x, F.z), sn = Math.sin(yaw), cs = Math.cos(yaw), fl = this.v.x * sn + this.v.z * cs, si = this.v.x * cs - this.v.z * sn, rot = clamp((this.power - .55) / .4, 0, 1)
    // Rotorschub hält die Höhe, Neigung bestimmt die Fahrt
    const vy = s.lift * (s.lift > 0 ? 9 : 7), th = clamp((G + (vy - this.v.y) * 1.7) / Math.max(.5, U.y), 0, G * 1.75) * rot * (this.wheels && s.lift <= 0 ? .55 : 1); A.addScaledVector(U, th); A.x -= AIR.x * (.02 + .0011 * AIR.length()); A.z -= AIR.z * (.02 + .0011 * AIR.length()); if (rot < .5) A.y -= this.v.y * .28 * (1 - rot)
    const fw = -this.pull, turn = clamp(this.roll + this.steer, -1, 1); let pt = fw * .44 + (Math.abs(fw) < .05 ? clamp(-fl * .045, -.24, .24) : 0), bk = clamp(this.roll * (.12 + Math.abs(fl) * .011), -.6, .6) + (Math.abs(this.roll) < .05 ? clamp(-si * .05, -.24, .24) : 0); if (this.wheels) { pt *= s.lift > 0 ? .5 : .08; bk *= s.lift > 0 ? .4 : 0 }
    const pa = Math.asin(clamp(-F.y, -1, 1)), ba = Math.atan2(-Lf.y, U.y); W.set(0, 1, 0).multiplyScalar(this.wheels && s.lift <= 0 ? 0 : turn * (1.35 / (1 + Math.abs(fl) * .035))); W.addScaledVector(Lf, clamp((pt - pa) * 2.6, -1.1, 1.1)); W.addScaledVector(F, -clamp((bk - ba) * 2.6, -1.2, 1.2)); this.w.lerp(W, 1 - Math.exp(-h * 5 * rot)); this.alpha = 0; this.stall = false; this.gee = th / G; void m
    this.contact(h, s, e); this.integrate(h)
  }
  /** Fahrwerk als Federn, Rumpf und Flügelspitzen als harte Punkte */
  private contact(h: number, s: Stick, e: Env) {
    const m = this.m, hel = m.kind === 'heli', D = m.kind === 'liner' ? .2 : .1, k = G / 3 / D, c = 2 * .75 * Math.sqrt(G / D) / 3, K = [[0, m.nz], [m.tr, m.mz], [-m.tr, m.mz]], ix = (m.L * .2) ** 2, iz = (m.B * .16) ** 2; let n = 0
    for (let i = 0; i < 3; i++) {
      const load = i ? 1 : 1; R.set(K[i][0], -m.cg, K[i][1]).applyQuaternion(this.q); P.copy(this.p).add(R); const g = e.ground(P.x, P.z, P.y + .8), pen = g - P.y; this.comp[i] = clamp(pen, 0, D * 2.4); if (pen <= 0 || this.gear < .9) continue; n++
      const vy = this.v.y + (this.w.z * R.x - this.w.x * R.z); if (pen < .6 && vy < -3.4 - (hel ? 0 : .6)) this.bang(-vy, P, vy < (m.kind === 'liner' ? -8 : -9.5))
      const N = Math.max(0, k * Math.min(pen, D * 3) - c * vy) * load; A.y += N; const mx = R.y * 0 - R.z * N, mz = R.x * N; T.set(mx / ix, 0, mz / iz); this.w.addScaledVector(T, h); if (pen > D * 3) this.p.y += pen - D * 3
    }
    this.wheels = n; if (n) {
      const y = Math.atan2(F.x, F.z), sn = Math.sin(y), cs = Math.cos(y), fw = this.v.x * sn + this.v.z * cs, lt = this.v.x * cs - this.v.z * sn, mu = hel ? 6 : .02 * G + s.brake * .38 * G, la = clamp(-lt * 9, -.75 * G, .75 * G), lo = -clamp(fw * 40, -mu, mu); A.x += cs * la + sn * lo; A.z += -sn * la + cs * lo; const V = Math.abs(fw), an = this.steer * .95 / (1 + (V / 9) ** 2), wb = m.nz - m.mz
      if (!hel) { const t = clamp(fw * Math.tan(an) / wb, -.7, .7); this.w.y += (t - this.w.y) * Math.min(1, h * (V < 40 ? 7 : 3)) } else if (s.lift <= 0) this.w.multiplyScalar(1 - Math.min(1, h * 6)); const d = Math.exp(-h * (V < 20 ? 3 : 1)); this.w.x *= d; this.w.z *= d; if (V < .06 && this.thr < .06 && Math.abs(lt) < .06) { this.v.x *= .8; this.v.z *= .8 }
    }
    // Rumpfpunkte: Nase, Heck, Bauch, Flügelspitzen
    const B: [number, number, number][] = [[0, m.cg * .1, m.L * .46], [0, m.H * .28, -m.L * .5], [0, -m.cg * .55, 0], ...(hel ? [] : [[m.B / 2, .3, m.mz], [-m.B / 2, .3, m.mz]] as [number, number, number][])]
    for (const b of B) { R.set(b[0], b[1], b[2]).applyQuaternion(this.q); P.copy(this.p).add(R); if (P.y < e.top(P.x, P.z) - .6) { this.bang(Math.max(6, this.v.length()), P, this.v.length() > 9); this.v.multiplyScalar(.2); this.p.addScaledVector(F, -.4); continue } const g = e.ground(P.x, P.z, P.y + 1), pen = g - P.y; if (pen <= 0) continue; const V = this.v.length(), sink = -this.v.y; if (sink > 2 || V > 20) this.bang(Math.max(sink, V * .16), P, sink > 8 || V > 30 && Math.abs(this.bank) > .7); A.y += Math.min(120, pen * 90) - this.v.y * 4; A.x -= clamp(this.v.x * 3, -.5 * G, .5 * G); A.z -= clamp(this.v.z * 3, -.5 * G, .5 * G); this.w.multiplyScalar(Math.exp(-h * 5)); this.p.y += pen * .06 }
    if (e.water(this.p.x, this.p.z) && this.p.y < e.ground(this.p.x, this.p.z, this.p.y) + m.cg + .5) { this.v.multiplyScalar(Math.exp(-h * 2.2)); this.sunk += h } else this.sunk = 0
  }
  private bang(v: number, at: Vector3, end: boolean) { if (v > this.hit) { this.hit = v; this.hitAt.copy(at) } this.health = Math.max(0, this.health - (v > 3 ? (v - 3) * .004 : 0)); if (end) { this.wreck = true; this.health = 0; this.on = false } }
}
/** Selbststeuerung zu einem Punkt: liefert die Eingaben */
export function pilot(f: Flight, x: number, y: number, z: number, speed: number, s: Stick): Stick { const yaw = Math.atan2(f.v.x, f.v.z), d = Math.atan2(Math.sin(Math.atan2(x - f.p.x, z - f.p.z) - yaw), Math.cos(Math.atan2(x - f.p.x, z - f.p.z) - yaw)), V = Math.max(10, f.speed), climb = clamp((y - f.p.y) * .09, -7, 7), ga = Math.asin(clamp(f.v.y / V, -1, 1)); s.assist = true; s.roll = clamp(d * 1.5, -1, 1); s.pull = clamp((Math.asin(clamp(climb / V, -.3, .3)) - ga) * 5, -.6, .6); s.thr = clamp(s.thr + clamp((speed - V) * .02 - .0, -.02, .02), .05, 1); s.yaw = 0; s.brake = 0; return s }
