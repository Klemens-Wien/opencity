import * as THREE from 'three'
import type { Game, Ride } from '../game/game'
import { craft } from '../air/data'
import { CraftView, airline, ownLivery } from '../air/model'
import { ziele } from '../air/hilfe'
import { WELT } from './ziel'
const clamp = THREE.MathUtils.clamp, V = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), weich = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
/** Start oder Landung auf der echten Piste, mit zwei Kameraeinstellungen. Jederzeit überspringbar. */
export class Flugfilm implements Ride {
  readonly kind = 'luft' as const; readonly tc = 'f' as const; inside = false; speed = 0; pad: [string, string, string?][] = [['Weiter', 'aktion', 'g']]; private t = 0; private v: CraftView; private q: { x: number; z: number; ux: number; uz: number; y: number; L: number }; private fin = false; private cut = false; private rauch = false; private seite: number; private hub: boolean
  constructor(private g: Game, id: string, farbe: number, reg: string, line: number | undefined, private art: 'ab' | 'an', private done: () => void) {
    const m = craft(id), Z = ziele(g.air.tr.runways); this.hub = m.kind === 'heli' || !Z.length; const pl = WELT.flug.platz; this.q = this.hub ? { x: pl[0], z: pl[1], ux: Math.sin(pl[2]), uz: Math.cos(pl[2]), y: g.world.ground.terrain(pl[0], pl[1]), L: 2000 } : Z[3] ?? Z[1] ?? Z[0]; this.v = new CraftView(m, line !== undefined ? airline(line, reg) : ownLivery(m, farbe, reg)); g.scene.add(this.v.group); g.me.group.visible = false; g.rig.cut(); document.body.classList.add('film')
    // Kamera auf der Seite der Lichter und Gebäude gegenüber: der Blick geht über die Piste zum Platz
    const F = g.air, [cx, cz] = [this.q.x + this.q.ux * this.q.L / 2, this.q.z + this.q.uz * this.q.L / 2], st = F.tr.stands[0]; this.seite = st && ((st.x - cx) * this.q.uz - (st.z - cz) * this.q.ux) > 0 ? -1 : 1; g.ui.touch()
  }
  prompt(): Game['near'] { return { label: this.art === 'ab' ? 'Start überspringen' : 'Landung überspringen', key: 'aktion', cb: () => this.end() } }
  keys() { this.g.input.once('fahrzeug'); this.g.input.once('kamera') }
  stop() { document.body.classList.remove('film'); this.v.group.removeFromParent(); this.v.dispose(); this.g.me.group.visible = true; this.g.snd.jet(0, 0, false); this.g.snd.engine(false); if (this.g.ride === this) this.g.ride = null }
  safe() { return null }
  private end() { if (this.fin || this.g.busy) return; this.fin = true; this.done() }
  walk(dt: number) {
    const g = this.g, q = this.q, m = this.v.m, t = this.t += dt, ab = this.art === 'ab', boden = (d: number) => g.air.height(q.x + q.ux * d, q.z + q.uz * d); let d: number, h: number, pit: number, gear = 1, pw: number, sp: number
    const vr = Math.max(52, m.vs * 1.1), a = vr / 6.2
    if (this.hub) { const k = ab ? t : 11 - t, e = Math.max(0, k - 2.2); d = e * e * 1.5; h = Math.max(0, k - 1.4) ** 1.8 * 1.25 * weich(1.3, 2, k); pit = (ab ? -1 : 1) * weich(2.4, 4, k) * .09; pw = .6 + .3 * weich(1, 2.5, k); sp = e * 3; gear = 1; if (!ab) d = -d }
    else if (ab) { const r = Math.min(t, 6.2); d = 150 + .5 * a * r * r + Math.max(0, t - 6.2) * vr; sp = Math.min(vr, a * t); pit = weich(5.6, 7.6, t) * .2; h = Math.max(0, t - 6.4) ** 1.7 * 3.4; gear = 1 - weich(8.4, 10.4, t); pw = .55 + .45 * weich(0, 1.5, t) }
    else { const T = 5.4, v = vr * 1.05; if (t < T) { d = 420 - (T - t) * v; h = Math.max(0, (T - t) * v * .0524 - .6) * weich(0, 1.2, T - t + .2); pit = .035 + .045 * weich(2.5, T, t); sp = v; pw = .35 } else { const s = t - T, b = v / 8.5; d = 420 + v * s - .5 * b * s * s; h = 0; pit = .08 * (1 - weich(0, 1.6, s)); sp = Math.max(0, v - b * s); pw = s < .8 ? .2 : .6 * (1 - weich(2.5, 5, s)) } }
    const x = q.x + q.ux * d, z = q.z + q.uz * d, y = (this.hub ? Math.max(q.y, g.world.ground.terrain(q.x + q.ux * d, q.z + q.uz * d) + Math.min(h, 14)) : boden(clamp(d, 20, q.L - 20))) + h, yaw = Math.atan2(q.ux, q.uz); this.speed = sp
    this.v.group.position.set(x, y + m.cg, z); this.v.group.quaternion.setFromEuler(new THREE.Euler(-pit, yaw, 0, 'YXZ')); this.v.update(dt, { roll: 0, pull: pit * 2, steer: 0, flap: .5, gear, power: pw, spoil: !ab && t > 5.6 ? 1 : 0 }, false, true); this.v.group.updateMatrixWorld(true)
    if (!ab && !this.hub && t > 5.4 && !this.rauch) { this.rauch = true; g.snd.burst(1800, .25, .16, 'bandpass'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.smoke.emit(x + q.uz * s * m.tr, y + .2, z - q.ux * s * m.tr, q.ux * 9, .6 + i * .2, q.uz * 9, .88, .7, .4, 1.6) }
    const S = this.seite, nx = q.uz * S, nz = -q.ux * S, L = m.L; let fov = 42
    if (this.hub) { P.set(q.x + nx * 17 + q.ux * 7, q.y + 2.1, q.z + nz * 17 + q.uz * 7); V.set(x, y + m.cg, z); fov = clamp(1100 / Math.max(18, P.distanceTo(V)), 20, 52) }
    else if (ab ? t < 4.4 : t < 3.2) { const w = L * (ab ? 1.05 + t * .05 : 1.25), vo = ab ? L * (.55 - t * .12) : L * (.9 - t * .2); P.set(x + nx * w + q.ux * vo, y + (ab ? 1.7 + t * .25 : m.cg + 1.5), z + nz * w + q.uz * vo); V.set(x + q.ux * L * .05, y + m.cg * 1.1, z + q.uz * L * .05) }
    else { if (!this.cut) { this.cut = true; g.rig.cut() } const k = ab ? 150 + .5 * a * 38.4 + vr * .9 : 420 + vr * 2.9, px = q.x + q.ux * k + nx * (L * .9 + 26), pz = q.z + q.uz * k + nz * (L * .9 + 26); P.set(px, g.air.height(px, pz) + 1.9, pz); V.set(x, y + m.cg, z); fov = clamp(1500 / Math.max(20, P.distanceTo(V)), 24, 58) }
    P.y = Math.max(P.y, g.world.ground.terrain(P.x, P.z) + 1.2); M.lookAt(P, V, UP); g.rig.fly(P, Q.setFromRotationMatrix(M), fov, dt); g.p.x = x; g.p.z = z; g.p.y = y; g.p.sp = sp; if (m.kind === 'heli') g.snd.engine(true, { id: 'heli', cyl: 8, ev: false, rpm: 2300, red: 2700, load: .9, inside: false, kw: 500 }); else if (m.kind === 'prop') g.snd.engine(true, { id: 'prop', cyl: 4, ev: false, rpm: 700 + 2000 * pw, red: 2700, load: .8, inside: false, kw: 340 }); else g.snd.jet(pw, m.kind === 'liner' ? .55 : .85, false)
    if (t > (ab ? 11.2 : 12.2)) this.end()
  }
}
