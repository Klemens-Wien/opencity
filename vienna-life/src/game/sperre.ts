import * as THREE from 'three'
import { std } from '../render/materials'
import { obbCircle } from '../vehicles/physics'
import type { Agent } from '../vehicles/traffic'
import type { Edge, Graph } from '../world/graph'
import type { Game } from './game'
/** Loses Teil einer Sperre; fliegt beim Anfahren weg */
interface Teil { m: THREE.Object3D; x: number; y: number; z: number; r: number; vx: number; vy: number; vz: number; w: number; los: boolean }
interface Block { x: number; y: number; z: number; dx: number; dz: number; cars: Agent[]; teile: Teil[]; band: { x: number; z: number; w: number; m: THREE.Object3D; zu: boolean } | null; aus: number; /** Plätze für Einsatzkräfte in Deckung */ post: [number, number][]; /** Parkende Autos, die dafür Platz gemacht haben */ frei: string[] }
/** Punkt auf der Straße voraus: folgt an jeder Kreuzung dem Weg, der am ehesten geradeaus führt. `q` streut die Wahl. */
export function voraus(G: Graph, x: number, z: number, vx: number, vz: number, weit: number, q = 0): { e: Edge; x: number; z: number; dx: number; dz: number } | null {
  const ok = (e: Edge) => e.c <= 7 && !e.h && !e.air, n = G.nearest(x, z, ok, 60); if (!n || n.d > 22) return null; let e = G.edges[n.e], p = G.at(e, n.s), dir = p.dx * vx + p.dz * vz >= 0 ? 1 : -1, s = dir > 0 ? n.s : e.len - n.s, rest = weit; const seen = new Set([n.e])
  for (let k = 0; k < 40; k++) {
    if (e.len - s > rest) { const at = Math.min(e.len - 11, Math.max(11, s + rest)); if (e.len > 24 && at > s + rest - 25) { const o = G.at(e, dir > 0 ? at : e.len - at); return { e, x: o.x, z: o.z, dx: o.dx * dir, dz: o.dz * dir } } } rest -= e.len - s; if (rest < -60) return null
    const N = dir > 0 ? e.b : e.a, out = G.dirAt(e, N) + Math.PI, L: [number, number, number][] = []; for (const i of G.adj[N]) { if (seen.has(i)) continue; const f = G.edges[i]; if (!ok(f)) continue; let a = G.dirAt(f, N) - out; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); L.push([i, f.a === N ? 1 : -1, a + f.c * .04]) } if (!L.length) return null; L.sort((u, v) => u[2] - v[2]); const [i, d] = L[q && L.length > 1 && L[1][2] < 1.9 && (k + q) % 3 === 0 ? 1 : 0]; seen.add(i); e = G.edges[i]; dir = d; s = 0
  } return null
}
let mats: { rot: THREE.Material; dk: THREE.Material; or: THREE.Material; wh: THREE.Material } | null = null
const M = () => { if (mats) return mats; const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d')!; x.fillStyle = '#f2f0ec'; x.fillRect(0, 0, 256, 32); x.fillStyle = '#c8141c'; for (let i = -1; i < 9; i += 2) { x.beginPath(); x.moveTo(i * 32, 32); x.lineTo(i * 32 + 32, 32); x.lineTo(i * 32 + 48, 0); x.lineTo(i * 32 + 16, 0); x.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return mats = { rot: std({ map: t, roughness: .55 }), dk: std({ color: 0x1b1d20, roughness: .6, metalness: .3 }), or: std({ color: 0xe2571a, roughness: .6 }), wh: std({ color: 0xf0f0ec, roughness: .5 }) } }
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o }
const gitter = () => { const G = new THREE.Group(), m = M(); for (const y of [.55, .92]) G.add(mesh(new THREE.BoxGeometry(1.9, .22, .05), m.rot, 0, y, 0)); for (const s of [-.8, .8]) G.add(mesh(new THREE.BoxGeometry(.06, 1.08, .06), m.dk, s, .54, 0), mesh(new THREE.BoxGeometry(.08, .06, .7), m.dk, s, .03, 0)); return G }
const kegel = () => { const G = new THREE.Group(), m = M(); G.add(mesh(new THREE.CylinderGeometry(.03, .15, .62, 14), m.or, 0, .34, 0), mesh(new THREE.CylinderGeometry(.078, .108, .16, 14), m.wh, 0, .38, 0), mesh(new THREE.BoxGeometry(.4, .04, .4), m.dk, 0, .02, 0)); return G }
const band = (w: number) => { const G = new THREE.Group(), m = M(); G.add(mesh(new THREE.BoxGeometry(w, .035, .42), m.dk, 0, .02, 0)); const g = new THREE.ConeGeometry(.022, .09, 6), n = Math.floor(w / .14), I = new THREE.InstancedMesh(g, m.wh, n * 2), A = new THREE.Matrix4(); for (let i = 0; i < n * 2; i++) I.setMatrixAt(i, A.makeTranslation(-w / 2 + .07 + (i >> 1) * .14, .075, i % 2 ? .1 : -.1)); G.add(I); return G }
/** Straßensperren: quer gestellte Streifen, Absperrgitter und eine Lücke mit Nagelband */
export class Sperren {
  list: Block[] = []; constructor(private g: Game) {}
  /** Baut eine Sperre auf der Straße voraus, außer Sicht der Spielfigur */
  bau(vx: number, vz: number, q: number): Block | null {
    const g = this.g, a = g.pos(), V = Math.hypot(vx, vz), d0 = Math.min(270, Math.max(130, V * 7)); let p: ReturnType<typeof voraus> = null; for (const [k, f] of [[q, 1], [0, 1], [0, 1.35], [q, 1.6]]) { const o = voraus(g.graph, a.x, a.z, vx, vz, d0 * f, k); if (!o || o.e.w < 4.5) continue; const d = Math.hypot(o.x - a.x, o.z - a.z); if (d < 80 || d < 150 && g.world.ground.ray(a.x, a.z, o.x, o.z, a.y + 1.2) > .97 || this.list.some(b => Math.hypot(b.x - o.x, b.z - o.z) < 110) || !g.world.ready(o.x, o.z, 12)) continue; p = o; break } if (!p) return null
    const { x, z, dx, dz } = p, w = p.e.w + 1.4, y = g.world.ground.terrain(x, z) + 1, rx = -dz, rz = dx, at = (u: number, v: number): [number, number] => [x + rx * u + dx * v, z + rz * u + dz * v], yaw = Math.atan2(dx, dz), n = w > 15 ? 3 : w > 8.6 ? 2 : 1, side = q % 2 ? 1 : -1, B: Block = { x, y: y - 1, z, dx, dz, cars: [], teile: [], band: null, aus: 0, post: [], frei: [] }
    const put = (m: THREE.Object3D, u: number, v: number, r: number, turn = 0) => { const [X, Z] = at(u, v), Y = g.street(X, Z, y).y; m.position.set(X, Y, Z); m.rotation.set(0, yaw + turn, 0); g.scene.add(m); B.teile.push({ m, x: X, y: Y, z: Z, r, vx: 0, vy: 0, vz: 0, w: 0, los: false }) }
    for (const t of [...g.traffic.agents]) if (Math.hypot(t.x - x, t.z - z) < 11) g.traffic.take({ a: t })
    for (const l of g.traffic.parked.values()) for (const t of l) { const u = (t.x - x) * rx + (t.z - z) * rz, v = (t.x - x) * dx + (t.z - z) * dz; if (Math.abs(u) < w / 2 + 2.5 && v > -15 && v < 6 && !g.traffic.gone.has(t.key)) { g.traffic.gone.add(t.key); B.frei.push(t.key) } }
    const L = 5, gap = Math.max(2.7, w - n * L), u0 = -w / 2; for (let i = 0; i < n; i++) { const u = (u0 + 2.4 + i * L) * side, [X, Z] = at(u, i % 2 ? .7 : 0); B.cars.push(g.traffic.sperre(X, g.street(X, Z, y).y, Z, yaw + Math.PI / 2 * side + (i % 2 ? -.28 : .22))); B.post.push(at(u - 1.1, 2), at(u + 1.2, 2.1)) }
    const u1 = (u0 + n * L) * side, um = u1 + gap / 2 * side; for (let k = 0; k < Math.floor(w / 2.4); k++) put(gitter(), -w / 2 + 1.2 + k * 2.4, -9 - (k % 2) * .7, .8, (k % 3 - 1) * .12); if (gap > 3.6) for (let k = 0; k < Math.floor(gap / 2.1); k++) put(gitter(), u1 + (1.05 + k * 2.1) * side, .2, .8); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) put(kegel(), s * (w / 2 - k * .5), -13 - k * 3, .22)
    const bm = band(gap + 1), [bx, bz] = at(um, -4); bm.position.set(bx, g.street(bx, bz, y).y, bz); bm.rotation.y = yaw; g.scene.add(bm); B.band = { x: bx, z: bz, w: gap + 1, m: bm, zu: false }; this.list.push(B); return B
  }
  update(dt: number, onBand: () => void) {
    const g = this.g, a = g.pos(), c = g.car, v = c ? c.v : null, V = v ? v.length() : 0
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i], d = Math.hypot(b.x - a.x, b.z - a.z), hinten = (a.x - b.x) * b.dx + (a.z - b.z) * b.dz > 0; if (b.aus && (b.aus += dt) > 1 && d > 70 || d > 340 || hinten && d > 170) { this.weg(b); this.list.splice(i, 1); continue } if (d > 60) continue
      const s = b.band; if (c && s && !s.zu && V > 1.5) { const x = c.x - s.x, z = c.z - s.z, l = x * b.dx + z * b.dz, u = -x * b.dz + z * b.dx; if (Math.abs(l) < 1.2 + V * dt && Math.abs(u) < s.w / 2 + .4) { s.zu = true; onBand() } }
      for (const t of b.teile) { if (c && !t.los && V > 1) { const h = obbCircle(c.box, t.x, t.z, t.r * .7); if (h) { t.los = true; t.vx = v!.x * 1.05 + (Math.random() - .5) * 3; t.vz = v!.z * 1.05 + (Math.random() - .5) * 3; t.vy = 2 + V * .12; t.w = (Math.random() - .5) * 12; c.phys.v.multiplyScalar(.985); g.snd.scrape() } } if (!t.los || t.vx === 0 && t.vz === 0) continue; t.vy -= 9.8 * dt; t.y += t.vy * dt; const G = g.gy(t.x, t.z, t.y + .5).y; if (t.y < G + .08) { t.y = G + .08; t.vy = Math.abs(t.vy) > 1.5 ? -t.vy * .3 : 0; const k = Math.exp(-dt * 5); t.vx *= k; t.vz *= k; t.w *= k; if (Math.hypot(t.vx, t.vz) < .2) t.vx = t.vz = 0 } t.x += t.vx * dt; t.z += t.vz * dt; t.m.position.set(t.x, t.y, t.z); t.m.rotation.x = Math.min(1.5, t.m.rotation.x + dt * 5); t.m.rotation.y += t.w * dt }
    }
  }
  private weg(b: Block) { for (const k of b.frei) this.g.traffic.gone.delete(k); for (const t of b.teile) t.m.removeFromParent(); b.band?.m.removeFromParent(); for (const q of b.cars) if (q.fix) { const i = this.g.traffic.agents.indexOf(q); if (i >= 0) this.g.traffic.agents.splice(i, 1) } }
  /** Fahndung vorbei: Streifen fahren weiter, Material wird abgeholt */
  ende(sofort = false) { for (const b of this.list) { if (sofort) { this.weg(b); continue } for (const q of b.cars) if (q.fix && !q.phys && this.g.traffic.agents.includes(q)) { q.fix = undefined; q.siren = false; this.g.traffic.zurueck(q) } b.aus ||= .01 } if (sofort) this.list.length = 0 }
}
