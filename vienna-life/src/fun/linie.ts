import * as THREE from 'three'
import type { Game } from '../game/game'
import { Fahrt } from './spass'
import type { Asien, Linie } from './asien'
/** Mitfahren auf der Hafenfähre oder in der Peak Tram: einsteigen, umschauen, drüben aussteigen */
export class LinienFahrt extends Fahrt {
  private start: number; private ziel: number
  constructor(g: Game, private W: Asien, private q: Linie, von: 0 | 1, an: (i: number) => [number, number, number]) {
    super(g, an(1 - von), q.n); this.start = von; this.ziel = 1 - von; q.s = von; q.dir = von ? -1 : 1; q.warte = 3; this.inside = true; this.pad = [['Kamera', 'kamera']]; g.ui.place(q.n, `Nach ${q.halt[1 - von][0]}, gleich geht es los`)
  }
  prompt(): Game['near'] { return null }
  walk(dt: number) {
    const g = this.g, q = this.q; this.look(dt); this.idle = 0; this.speed = q.warte > 0 ? 0 : q.v; if (g.input.held('laufen') && q.warte <= 0) q.s += q.dir * dt * q.v * 2 / q.L; const fort = Math.abs(q.s - this.start); if (fort > .995) { q.s = this.ziel; return this.end(`Ankunft: ${q.halt[this.ziel][0]}`) }
    const o = this.W.ort(q, q.s), w = o.yaw + (q.schiff && q.dir < 0 ? Math.PI : 0), vor = o.yaw + (q.dir < 0 ? Math.PI : 0), [v, h, s] = q.sitz, z = q.schiff ? v : v * q.dir, x = o.p.x + Math.sin(w) * z + Math.cos(w) * s, Z = o.p.z + Math.cos(w) * z - Math.sin(w) * s, y = o.p.y + h + (q.schiff ? 0 : Math.sin(o.pitch) * z); this.where(new THREE.Vector3(x, y, Z), vor + this.cy, .6)
    if (this.cam === 1) { const L = q.schiff ? 46 : 30, H = q.schiff ? 15 : 8, c = new THREE.Vector3(o.p.x - Math.sin(vor + this.cy) * L, o.p.y + H, o.p.z - Math.cos(vor + this.cy) * L); c.y = Math.max(c.y, g.world.ground.terrain(c.x, c.z) + 5); g.rig.fly(c, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(c, o.p, new THREE.Vector3(0, 1, 0))), g.rig.base, dt); return }
    g.rig.fly(new THREE.Vector3(x, y + 1.55, Z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.cp - .04, vor + this.cy + Math.PI, 0, 'YXZ')), g.rig.base + 8, dt)
  }
  hud(x: CanvasRenderingContext2D) { const q = this.q, f = Math.abs(q.s - this.start), F = '"Instrument Sans Variable",sans-serif'; x.clearRect(0, 0, 460, 380); x.fillStyle = 'rgba(42,11,19,.86)'; x.beginPath(); x.roundRect(20, 200, 420, 150, 16); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `700 30px ${F}`; x.fillText(q.n, 46, 246); x.font = `500 22px ${F}`; x.fillText('nach ' + q.halt[this.ziel][0], 46, 278); x.fillStyle = '#ffffff33'; x.fillRect(46, 306, 368, 10); x.fillStyle = '#f4c95d'; x.fillRect(46, 306, 368 * f, 10) }
}
