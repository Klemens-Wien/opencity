import * as THREE from 'three'
import earcut from 'earcut'
export type P2 = [number, number]
/** Schlanker Geometrie-Baukasten im Format des Fassadenmaterials (aD = Layer, Seed, Art). */
export class GB {
  p: number[] = []; n: number[] = []; u: number[] = []; d: number[] = []; c: number[] = []; i: number[] = []
  layer = 0; kind = 0; seed = 7; col: [number, number, number] = [255, 255, 255]
  constructor(public ox = 0, public oy = 0, public oz = 0) {}
  set(layer: number, col = this.col, kind = 0) { this.layer = layer; this.col = col; this.kind = kind; return this }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number) { this.p.push(x - this.ox, y - this.oy, z - this.oz); this.n.push(nx, ny, nz); this.u.push(u, w); this.d.push(this.layer, this.seed, this.kind, 0); this.c.push(...this.col, 255); return this.p.length / 3 - 1 }
  /** Viereck a,b,c,d (gegen UZS von außen), Normale automatisch */
  q(a: number[], b: number[], c: number[], d: number[], uv: [number, number, number, number] = [0, 1, 0, 1]) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], g = [c[0] - b[0], c[1] - b[1], c[2] - b[2]]; let n = cr(e, f); if (Math.hypot(...n) < 1e-8) n = cr(e, g); const l = Math.hypot(...n) || 1; n = n.map(v => v / l)
    const k = this.v(a[0], a[1], a[2], n[0], n[1], n[2], uv[0], uv[2]); this.v(b[0], b[1], b[2], n[0], n[1], n[2], uv[1], uv[2]); this.v(c[0], c[1], c[2], n[0], n[1], n[2], uv[1], uv[3]); this.v(d[0], d[1], d[2], n[0], n[1], n[2], uv[0], uv[3]); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  wall(a: P2, b: P2, y0: number, ya: number, yb: number, u0: number, u1: number, v0: number, v1: number) { this.q([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], ya, a[1]], [b[0], yb, b[1]], [u1, u0, v0, v1]) }
  /** Rotationskörper: Profil [r,y] */
  lathe(x: number, z: number, prof: P2[], seg = 16, us = 1, a0 = 0) {
    for (let k = 0; k + 1 < prof.length; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], L = Math.hypot(r1 - r0, y1 - y0) || 1, ny = -(r1 - r0) / L, nr = (y1 - y0) / L; let pv = -1
      for (let s = 0; s <= seg; s++) { const a = a0 + s / seg * Math.PI * 2, c = Math.cos(a), t = Math.sin(a), q = this.v(x + c * r0, y0, z + t * r0, c * nr, ny, t * nr, s / seg * us, y0 / 4); this.v(x + c * r1, y1, z + t * r1, c * nr, ny, t * nr, s / seg * us, y1 / 4); if (pv >= 0) this.i.push(pv, pv + 1, q, pv + 1, q + 1, q); pv = q }
    }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    const c = Math.cos(a), s = Math.sin(a), P = (u: number, v: number, t: number) => [x + c * u * w / 2 - s * v * d / 2, y + t * h, z + s * u * w / 2 + c * v * d / 2]
    const f = (a: number[], b: number[], c2: number[], e: number[], uw: number, vh: number) => this.q(a, b, c2, e, [0, uw / 3, 0, vh / 4])
    f(P(-1, 1, 0), P(1, 1, 0), P(1, 1, 1), P(-1, 1, 1), w, h); f(P(1, -1, 0), P(-1, -1, 0), P(-1, -1, 1), P(1, -1, 1), w, h); f(P(1, 1, 0), P(1, -1, 0), P(1, -1, 1), P(1, 1, 1), d, h); f(P(-1, -1, 0), P(-1, 1, 0), P(-1, 1, 1), P(-1, -1, 1), d, h); f(P(-1, 1, 1), P(1, 1, 1), P(1, -1, 1), P(-1, -1, 1), w, d); f(P(-1, -1, 0), P(1, -1, 0), P(1, 1, 0), P(-1, 1, 0), w, d)
  }
  /** Stab zwischen zwei Punkten */
  rod(a: number[], b: number[], r: number, seg = 6) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); d.divideScalar(L); const u = new THREE.Vector3(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), w = d.clone().cross(u); let pv = -1
    for (let s = 0; s <= seg; s++) { const t = s / seg * Math.PI * 2, c = Math.cos(t), e = Math.sin(t), n = [u.x * c + w.x * e, u.y * c + w.y * e, u.z * c + w.z * e], q = this.v(a[0] + n[0] * r, a[1] + n[1] * r, a[2] + n[2] * r, n[0], n[1], n[2], s / seg, 0); this.v(b[0] + n[0] * r, b[1] + n[1] * r, b[2] + n[2] * r, n[0], n[1], n[2], s / seg, L / 4); if (pv >= 0) this.i.push(pv, q, pv + 1, pv + 1, q, q + 1); pv = q }
  }
  /** Fläche über Polygon mit Höhenfunktion; Splits entlang gegebener Geraden */
  cap(rings: P2[][], f: (x: number, z: number) => number, uvd?: (x: number, z: number, y: number) => P2, down = false) {
    const F: number[] = [], H: number[] = []; rings.forEach((r, i) => { if (i) H.push(F.length / 2); r.forEach(p => F.push(...p)) }); const t = earcut(F, H)
    for (let i = 0; i < t.length; i += 3) {
      const P = [0, 1, 2].map(k => { const x = F[t[i + k] * 2], z = F[t[i + k] * 2 + 1]; return [x, f(x, z), z] }); let n = cr(sub(P[1], P[0]), sub(P[2], P[0])); const l = Math.hypot(...n) || 1; n = n.map(v => v / l); const flip = (n[1] < 0) !== down; if (flip) n = n.map(v => -v)
      const k = P.map(p => { const uv = uvd ? uvd(p[0], p[2], p[1]) : [p[0] / 2.5, p[2] / 2.5]; return this.v(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1]) }); flip ? this.i.push(k[0], k[2], k[1]) : this.i.push(k[0], k[1], k[2])
    }
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aD', new THREE.BufferAttribute(new Uint8Array(this.d), 4)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setIndex(this.i); g.computeBoundingSphere(); return g }
}
const cr = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export function splitPoly(r: P2[], px: number, pz: number, nx: number, nz: number): [P2[], P2[]] {
  const A: P2[] = [], B: P2[] = []; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], da = (a[0] - px) * nx + (a[1] - pz) * nz, db = (b[0] - px) * nx + (b[1] - pz) * nz; if (da >= 0) A.push(a); if (da <= 0) B.push(a); if (da * db < 0) { const t = da / (da - db), m: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; A.push(m); B.push(m) } } return [A, B]
}
/** Kleinstes umschließendes Rechteck: Mitte, Achse, halbe Länge/Breite */
export function obb(r: P2[]) {
  let best = { a: Infinity, cx: 0, cz: 0, ux: 1, uz: 0, hl: 1, hw: 1 }
  for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of r) { const s = p[0] * ux + p[1] * uz, t = -p[0] * uz + p[1] * ux; x0 = Math.min(x0, s); x1 = Math.max(x1, s); y0 = Math.min(y0, t); y1 = Math.max(y1, t) } const A = (x1 - x0) * (y1 - y0); if (A < best.a - .01) { const s = (x0 + x1) / 2, t = (y0 + y1) / 2, L = (x1 - x0) / 2, W = (y1 - y0) / 2; best = L >= W ? { a: A, cx: s * ux - t * uz, cz: s * uz + t * ux, ux, uz, hl: L, hw: W } : { a: A, cx: s * ux - t * uz, cz: s * uz + t * ux, ux: -uz, uz: ux, hl: W, hw: L } } }
  return best
}
export const area2 = (r: P2[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length; a += r[i][0] * r[j][1] - r[j][0] * r[i][1] } return a / 2 }
export const ccw = (r: P2[]): P2[] => area2(r) < 0 ? [...r].reverse() : r
export function inset(r: P2[], d: number): P2[] {
  const n = r.length, o: P2[] = []; for (let i = 0; i < n; i++) { const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n]; let u = [b[0] - a[0], b[1] - a[1]], w = [c[0] - b[0], c[1] - b[1]]; const l = Math.hypot(u[0], u[1]) || 1, m = Math.hypot(w[0], w[1]) || 1; const n1 = [-u[1] / l, u[0] / l], n2 = [-w[1] / m, w[0] / m], k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; const s = d / Math.max(.35, k); o.push([b[0] + (n1[0] + n2[0]) * s, b[1] + (n1[1] + n2[1]) * s]) } return o
}
