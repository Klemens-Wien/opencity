import * as THREE from 'three'
import { byId, type CarModel } from '../vehicles/data'
import { CarPhysics, obbCircle, obbObb, obbWall, type Box, type Env, type Input } from '../vehicles/physics'
import { CarView } from '../vehicles/view'
import { carModel, type OwnedCar } from './state'
import type { World } from '../world/world'
import type { Props } from '../world/props'
import type { Traffic } from '../vehicles/traffic'
import type { Crowd } from '../people/crowd'
import type { Site } from '../interior/build'
export interface Ctx { world: World; props: Props; traffic: Traffic; crowd: Crowd; sites: Site[]; wet: number; ground(x: number, z: number, y: number): { y: number; surf: number } }
const MU = [1, .92, .9, .95, .55, .5, .68, .2, .52, .5, .55, .52, .62, 1, .98, .6, .2, .34], RO = [0, .35, .1, .05, .8, 1, .7, 1, 1, .8, .5, 1, 1, 0, .06, 1, .05, .15]
const EU = new THREE.Euler()
/** Fahrzeug des Spielers: Physik, Darstellung, Schaden und Beleuchtung */
export class Car {
  /** Gehört gerade zu einer Ausfahrt mit Chauffeur: einsteigen heißt hinten mitfahren */ gast: (() => void) | null = null
  m: CarModel; view: CarView; phys: CarPhysics; dents: number[][] = []; light = 0; ind = 0; warn = false; blink = 0; private bt = 0; impact = 0; impactAt = new THREE.Vector3(); impactN: [number, number] = [0, 0]; scrape = 0; brake = 0; private o = new THREE.Vector3(); box: Box; inside = false; hot = 0; box0 = { hl: 0, off: 0 }; indTick: boolean | null = null; /** Reifen: 1 heil, darunter Luftverlust mit weniger Haftung */ reifen = 1; onHit: (dv: number, what: string) => void = () => {}; private cool = 0; roll = 0; pitch = 0; beams: THREE.SpotLight[] = []; private av = new THREE.Vector3(); private pv = new THREE.Vector3()
  constructor(public own: OwnedCar, scene: THREE.Object3D) {
    this.m = carModel(own); this.view = new CarView(byId(own.id), own.color, false); this.phys = new CarPhysics(this.m, this.view); scene.add(this.view.group); this.dents = own.dents.map(d => [...d]); this.view.dents(this.dents); this.phys.health = own.health; this.phys.fuel = own.fuel; this.phys.on = false; this.box = { x: 0, z: 0, yaw: 0, hl: this.view.L / 2, hw: this.view.W / 2 }; this.place(own.x, own.y, own.z, own.yaw)
  }
  place(x: number, y: number, z: number, yaw: number) { this.phys.place(x, y, z, yaw); this.sync(0) }
  get x() { return this.o.x } get y() { return this.o.y } get z() { return this.o.z } get yaw() { return this.phys.yaw } get v() { return this.phys.v }
  /** Punkt neben der Fahrertür */
  doorPos(side = 1, d = .75): [number, number] { const y = this.yaw, w = this.view.W / 2 + d, l = -.1; return [this.x + Math.cos(y) * w * side + Math.sin(y) * l, this.z - Math.sin(y) * w * side + Math.cos(y) * l] }
  update(dt: number, inp: Input, c: Ctx) {
    const env: Env = { wet: c.wet, ground: (x, z, y) => { const g = c.ground(x, z, y); const k = this.reifen; return { y: g.y, mu: (MU[g.surf] ?? .9) * (.52 + .48 * k), rough: (RO[g.surf] ?? .2) + (1 - k) * .9 } } }; const n = Math.max(1, Math.ceil(dt / .017)); this.impact = 0; this.scrape = 0; for (let i = 0; i < n; i++) { this.phys.step(dt / n, inp, env); this.collide(c) } this.cool -= dt
    this.av.copy(this.v).sub(this.pv).divideScalar(Math.max(dt, .001)); this.pv.copy(this.v); const y = this.yaw, al = this.av.x * Math.sin(y) + this.av.z * Math.cos(y), at = this.av.x * Math.cos(y) - this.av.z * Math.sin(y); this.pitch += (THREE.MathUtils.clamp(al / 10, -1, 1) - this.pitch) * Math.min(1, dt * 6); this.roll += (THREE.MathUtils.clamp(at / 10, -1, 1) - this.roll) * Math.min(1, dt * 6); this.brake = inp.brake > .05 && this.phys.forward > .4 || inp.brake > .05 && this.phys.gearName !== 'R' ? 1 : 0; this.sync(dt)
  }
  private hit(ct: { nx: number; nz: number; depth: number; x: number; z: number }, vx: number, vz: number, im: number, what: string, back?: (jx: number, jz: number, px: number, pz: number) => void, soft = 0) {
    const vb = this.v.clone(), r = this.phys.resolve({ ...ct, vx, vz, im }); if (back && r.j > 0) { const M = this.m.mass; back(-(this.v.x - vb.x) * M, -(this.v.z - vb.z) * M, ct.x, ct.z) } const dv = r.dv * (1 - soft); if (dv > .15) this.scrape = Math.max(this.scrape, Math.min(1, this.v.length() / 12)); if (dv < 1.1) return
    if (dv > this.impact) { this.impact = dv; this.impactAt.set(ct.x, this.y + .6, ct.z); this.impactN = [ct.nx, ct.nz] } const dep = Math.min(.42, (dv - .7) * .034); const ly = what === 'mast' ? .62 : .45 + Math.random() * .3; const near = this.dents.find(d => Math.hypot(d[0] - r.lx, d[2] - r.lz) < .55); if (near) near[3] = Math.min(.46, near[3] + dep * .7); else { if (this.dents.length > 7) this.dents.sort((a, b) => b[3] - a[3]).pop(); this.dents.push([r.lx, ly, r.lz, dep]) } this.view.dents(this.dents); this.phys.health = Math.max(0, this.phys.health - Math.max(0, dv - 1.1) * .022 * (r.lz > 1 ? 1.25 : 1)); if (this.cool <= 0) { this.cool = .35; this.onHit(dv, what) }
  }
  private collide(c: Ctx) {
    const g = c.world.ground; this.phys.origin(this.o); const b = this.box, off = 0; b.x = this.o.x + Math.sin(this.yaw) * off; b.z = this.o.z + Math.cos(this.yaw) * off; b.yaw = this.yaw; const R = b.hl + 1, y = this.o.y + .5
    g.near(b.x, b.z, R, y, (ax, az, bx, bz) => { const h = obbWall(b, ax, az, bx, bz); if (h && h.depth < 2.2) this.hit(h, 0, 0, 0, 'wand') })
    for (const s of c.sites) { if (!s.outdoor || !s.group.visible || Math.hypot(s.x - b.x, s.z - b.z) > 70) continue; for (const q of s.coll) { const Y = this.o.y - s.y; if (q.y0 > Y + 1 || q.y1 < Y + .25) continue; const [x, z] = s.toWorld((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2); const o: Box = { x, z, yaw: s.yaw, hl: (q.z1 - q.z0) / 2, hw: (q.x1 - q.x0) / 2 }; if (Math.abs(x - b.x) > R + o.hl + o.hw || Math.abs(z - b.z) > R + o.hl + o.hw) continue; const h = obbObb(b, o); if (h) this.hit(h, 0, 0, 0, 'wand') } }
    if (!(c.sites.some(s => s.outdoor && s.group.visible && s.inside(b.x, b.z)))) c.props.near(b.x, b.z, R, (x, z, r, t) => { const h = obbCircle(b, x, z, r); if (!h) return; if (t > 8 && t !== 10 && t !== 17) { this.hit(h, 0, 0, 1 / 90, 'poller', undefined, .5); if (this.v.length() > 1.5) c.props.knock(x, z) } else this.hit(h, 0, 0, 0, 'mast') })
    c.traffic.boxes(b.x, b.z, R + 1, (o, vx, vz, im, back) => { const h = obbObb(b, o); if (h) this.hit(h, vx, vz, im, 'auto', back) })
    for (const p of c.crowd.peds) { if (Math.abs(p.x - b.x) > R + 1 || Math.abs(p.z - b.z) > R + 1) continue; const h = obbCircle(b, p.x, p.z, .34); if (h) { p.x -= h.nx * (h.depth + .05); p.z -= h.nz * (h.depth + .05); if (p.st !== 'flee') { p.st = 'flee'; p.t = 1.6; p.fx = -h.nx; p.fz = -h.nz; const v = this.v.length(); if (v > 2) { this.phys.v.multiplyScalar(.93); this.onHit(Math.min(1, v / 20), 'mensch') } } } }
  }
  sync(dt: number) {
    this.phys.origin(this.o); const v = this.view, s = Math.floor((this.bt += dt) * 2.7) % 2 === 0, on = (this.ind || this.warn) && s; this.indTick = this.ind || this.warn ? !!on : null; v.group.position.copy(this.o); v.group.quaternion.copy(this.phys.q); if (v.moto) this.zweirad(v, dt); const h = this.phys.health, dl = h < .3 && Math.random() < .12 ? 0 : this.light; v.update(dt, { steer: this.phys.steer, omega: this.phys.omega, comp: this.phys.comp, light: dl, brake: this.brake, indL: !!on && (this.warn || this.ind === 1), indR: !!on && (this.warn || this.ind === 2) })
    const brokenL = this.dents.some(d => d[2] > 1.3 && d[0] > .3 && d[3] > .17), brokenR = this.dents.some(d => d[2] > 1.3 && d[0] < -.3 && d[3] > .17); this.beams.forEach((l, i) => { const br = i ? brokenL : brokenR; l.intensity = br ? 0 : dl > .5 ? dl * 260 : 0 })
  }
  /** Fuß am Boden beim Motorrad: 1 im Stand, 0 in Fahrt */ fuss = 1
  /** Motorrad: Die Federung liefert nur Höhe und Nicken, die Schräglage folgt aus Tempo und Kurve */
  private zweirad(v: CarView, dt: number) { const P = this.phys, f = this.av.set(0, 0, 1).applyQuaternion(P.q), sp = P.forward; v.group.quaternion.setFromEuler(EU.set(-Math.asin(THREE.MathUtils.clamp(f.y, -1, 1)), Math.atan2(f.x, f.z), 0, 'YXZ')); v.stand = P.on || Math.abs(sp) > .5 ? 0 : 1; const a = THREE.MathUtils.clamp(Math.atan(sp * P.w.y / 9.81), -.88, .88), lang = Math.abs(sp) < 1.1 ? 1 : 0; this.fuss += (lang - this.fuss) * Math.min(1, dt * (lang ? 3.5 : 6)); v.schraeg = -a - this.fuss * .05 }
  /** Ein einziges Scheinwerferpaar wandert mit dem aktiven Wagen (konstante Lichtzahl = keine Shader-Neuübersetzung) */
  attach(b: THREE.SpotLight[]) { this.beams = b; b.forEach((l, i) => { const s = (i ? 1 : -1) * (this.m.moto ? .2 : 1), p = this.m.body; l.position.set(s * p.W * .34, .66, this.view.L / 2 - .1); l.target.position.set(s * p.W * .4, -.9, this.view.L / 2 + 14); this.view.tilt.add(l, l.target) }) }
  detach(to: THREE.Object3D) { for (const l of this.beams) { l.intensity = 0; to.add(l, l.target) } this.beams = [] }
  store() { const o = this.own; o.x = this.x; o.y = this.y; o.z = this.z; o.yaw = this.yaw; o.fuel = this.phys.fuel; o.health = this.phys.health; o.dents = this.dents.map(d => d.map(v => Math.round(v * 1000) / 1000)); o.km += this.phys.distance / 1000; this.phys.distance = 0; return o }
  repair() { this.dents = []; this.view.dents([]); this.phys.health = 1; this.reifen = 1; this.store() }
  dispose() { this.view.dispose() }
}
/** Rauch, Staub und Funken als Punktwolke */
export class Smoke {
  pts: THREE.Points; private n = 260; private p = new Float32Array(this.n * 3); private a = new Float32Array(this.n * 4); private v = new Float32Array(this.n * 3); private life = new Float32Array(this.n); private i = 0; private g = new THREE.BufferGeometry()
  constructor() { this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.g.setAttribute('a', new THREE.BufferAttribute(this.a, 4)); this.pts = new THREE.Points(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 }, l: { value: 1 } }, vertexShader: 'attribute vec4 a; varying vec4 c; uniform float h; void main(){ c=a; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp(a.z*h/max(.2,-p.z),0.,300.); }', fragmentShader: 'varying vec4 c; uniform float l; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.||c.y<=0.) discard; vec3 k=c.w>.5?vec3(4.,2.2,.7):vec3(c.x)*l; gl_FragColor=vec4(k,c.y*(c.w>.5?1.:(1.-d)*(1.-d))); }' })); this.pts.frustumCulled = false; this.pts.renderOrder = 6 }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, grey: number, size: number, alpha: number, life: number, spark = 0) { const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.a.set([grey, alpha, size, spark], i * 4); this.life[i] = life }
  update(dt: number, light: number, h: number) { const m = this.pts.material as THREE.ShaderMaterial; m.uniforms.l.value = light; m.uniforms.h.value = h; let any = false; for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.a[i * 4 + 1] = 0; continue } any = true; this.life[i] -= dt; const sp = this.a[i * 4 + 3] > .5; for (let k = 0; k < 3; k++) this.p[i * 3 + k] += this.v[i * 3 + k] * dt; if (sp) this.v[i * 3 + 1] -= 9.8 * dt; else { this.a[i * 4 + 2] += dt * 1.1; this.a[i * 4 + 1] *= Math.exp(-dt * 1.7); this.v[i * 3] *= 1 - dt; this.v[i * 3 + 2] *= 1 - dt } } this.pts.visible = any; for (const k of ['position', 'a']) this.g.getAttribute(k).needsUpdate = true }
}
