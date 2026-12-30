import * as THREE from 'three'
import { GB, splitPoly, obb, ccw, inset, type P2 } from './geo'
import { L, ROOF0 } from './format'
import type { World } from './world'
import { lit, std, U } from '../render/materials'
interface Part { p: P2[][]; h: number | null; mn: number; f: number | null; rs: string | null; rh: number | null; rc: string | null; ro: string | null; rd: number | null; fc: string | null; n: string }
export interface LM { key: string; name: string; x: number; z: number; h: number | null; outline: P2[][]; parts: Part[] }
type RGB = [number, number, number]
const hex = (s: string): RGB => /^#[0-9a-f]{6}$/i.test(s) ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) as RGB : [200, 195, 185]
interface Cfg { col: RGB; bay: number; fl: number; g: number; p: number; u: number; def: number; bal?: boolean; roof?: number; rcol?: RGB }
const STONE: RGB = [224, 214, 192], CFG: Record<string, Cfg> = {
  steph: { col: [196, 184, 156], bay: 6.4, fl: 15, g: L.lancet, p: L.lancet, u: L.lancet, def: 15 }, votiv: { col: [226, 220, 206], bay: 5, fl: 13, g: L.lancet, p: L.lancet, u: L.lancet, def: 15 },
  rathaus: { col: [214, 202, 176], bay: 4.2, fl: 7.4, g: L.lancet, p: L.lancet, u: L.lancet, def: 26 }, oper: { col: [222, 206, 172], bay: 4.6, fl: 7.6, g: L.rich_g, p: L.rich_p1, u: L.rich_u, def: 17, bal: true },
  karl: { col: [240, 232, 212], bay: 5, fl: 9, g: L.bar_p, p: L.bar_p, u: L.bar_u, def: 20, bal: true }, peter: { col: [236, 226, 204], bay: 4, fl: 9, g: L.bar_p, p: L.bar_u, u: L.bar_u, def: 22 },
  hofburg: { col: [232, 222, 200], bay: 4, fl: 6.2, g: L.bar_g, p: L.bar_p, u: L.bar_u, def: 21, bal: true }, khm: { col: [218, 206, 178], bay: 4.8, fl: 8, g: L.rich_g, p: L.rich_p0, u: L.rich_u, def: 25, bal: true }, nhm: { col: [218, 206, 178], bay: 4.8, fl: 8, g: L.rich_g, p: L.rich_p0, u: L.rich_u, def: 25, bal: true },
  burg: { col: [228, 216, 190], bay: 4.4, fl: 8, g: L.rich_g, p: L.rich_p1, u: L.rich_u, def: 20, bal: true }, parlament: { col: [240, 236, 226], bay: 4.4, fl: 8.4, g: L.rich_g, p: L.rich_p0, u: L.rich_u, def: 18, bal: true },
  belvo: { col: [240, 234, 218], bay: 3.8, fl: 6.6, g: L.bar_g, p: L.bar_p, u: L.bar_u, def: 16, bal: true }, belvu: { col: [240, 232, 212], bay: 3.8, fl: 6, g: L.bar_g, p: L.bar_u, u: L.bar_u, def: 8, bal: true },
  schoenbrunn: { col: [238, 200, 116], bay: 3.9, fl: 6, g: L.bar_g, p: L.bar_p, u: L.bar_u, def: 21, bal: true }, gloriette: { col: [240, 226, 188], bay: 5, fl: 10, g: L.blind, p: L.blind, u: L.blind, def: 12, bal: true },
  secession: { col: [246, 243, 234], bay: 9, fl: 10, g: L.blind, p: L.blind, u: L.blind, def: 9 }, haas: { col: [190, 196, 200], bay: 2.6, fl: 3.8, g: L.off_g, p: L.cur_u, u: L.cur_u, def: 37 },
  dc: { col: [70, 78, 92], bay: 2.8, fl: 3.7, g: L.cur_u, p: L.cur_u, u: L.cur_u, def: 220 }, millennium: { col: [150, 160, 172], bay: 2.8, fl: 3.7, g: L.cur_u, p: L.cur_u, u: L.cur_u, def: 150 }, donauturm: { col: [222, 220, 212], bay: 6, fl: 8, g: L.blind, p: L.blind, u: L.blind, def: 150 }
}
/** Glasierte Ziegel des Stephansdoms: Zickzack in Grün, Gelb, Schwarz, Weiß */
function tileTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, N = 64, t = S / N, C = ['#e9e4cf', '#2f6b4a', '#d9a938', '#22221f', '#e9e4cf', '#2f6b4a', '#22221f', '#d9a938']
  g.fillStyle = '#1b1a18'; g.fillRect(0, 0, S, S)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const z = Math.abs((x + 8) % 16 - 8), k = Math.floor(((y + z) % 32) / 4); g.fillStyle = C[k]; g.globalAlpha = .82 + ((x * 7 + y * 13) % 5) * .045; const ox = y % 2 ? t / 2 : 0; g.beginPath(); g.moveTo(x * t + ox, y * t); g.lineTo(x * t + t - 1 + ox, y * t); g.lineTo(x * t + t - 1 + ox, y * t + t * .6); g.lineTo(x * t + t / 2 + ox, y * t + t + 1); g.lineTo(x * t + ox, y * t + t * .6); g.fill() }
  const T = new THREE.CanvasTexture(c); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; return T
}
export class Landmarks {
  list: LM[] = []; wheel = new THREE.Group(); cabins: THREE.Mesh[] = []; group = new THREE.Group()
  constructor(private w: World) {}
  build(data: LM[]) {
    this.list = data; const roofMat = lit(new THREE.MeshPhysicalMaterial({ map: tileTexture(), roughness: .62, clearcoat: .12, clearcoatRoughness: .5 }))
    const gold = std({ color: 0xd9a23a, metalness: 1, roughness: .28 }), W = this.w, H = (x: number, z: number) => W.ground.terrain(x, z)
    data.forEach((l, li) => {
      const c = CFG[l.key]; if (!c) return; const rings = l.outline.map(ccw), pts = rings[0], y0 = Math.min(...pts.map(p => H(p[0], p[1]))) - .6, g = new GB(l.x, y0, l.z), t = new GB(l.x, y0, l.z), au = new GB(l.x, y0, l.z); g.seed = 31 + li
      const parts = l.parts.filter(p => (p.h ?? 0) > 0 || p.f), base = y0 + .6
      if (l.key === 'donauturm') { this.donauturm(g, l, base) } else if (l.key === 'gloriette') this.gloriette(g, l, base)
      else {
        // Grundkörper nur dort, wo keine Bauteile die Fläche erklären
        const covered = parts.filter(p => p.mn < 1).length > 3, bh = l.key === 'schoenbrunn' ? 20 : Math.max(l.h ?? 0, c.def)
        if (l.key === 'hofburg' || l.key === 'schoenbrunn' || l.key === 'belvu') { for (const k of this.outer(l.outline)) this.part(g, t, au, l, c, { p: k, h: l.key === 'hofburg' ? 21 : l.key === 'belvu' ? 9 : 22.5, mn: 0, f: null, rs: 'mansard', rh: l.key === 'belvu' ? 3 : 4.2, rc: l.key === 'schoenbrunn' ? '#6a4a40' : '#6ebe9f', ro: null, rd: null, fc: null, n: '' }, base) }
        else if (!['dc', 'millennium', 'steph', 'secession'].includes(l.key) || !covered) for (const k of this.outer(l.outline)) this.part(g, t, au, l, c, { p: k, h: l.key === 'dc' ? 8 : Math.min(bh, 26), mn: 0, f: null, rs: 'flat', rh: 0, rc: null, ro: null, rd: null, fc: null, n: '' }, base)
        else if (l.key === 'steph') for (const k of this.outer(l.outline)) this.part(g, t, au, l, { ...c, fl: 13 }, { p: k, h: 13, mn: 0, f: null, rs: 'flat', rh: 0, rc: null, ro: null, rd: null, fc: null, n: '' }, base)
        for (const p of parts) this.part(g, t, au, l, c, p, base)
        this.extras(g, au, l, base)
      }
      for (const [b, m] of [[g, W.mats.wall], [t, roofMat], [au, gold]] as [GB, THREE.Material][]) if (b.i.length) { const o = new THREE.Mesh(b.geometry(), m); o.position.set(l.x, y0, l.z); o.castShadow = o.receiveShadow = true; o.name = l.key; this.group.add(o) }
      const e: number[] = []; for (const r of rings) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; e.push(a[0], a[1], b[0], b[1], y0 - 2, y0 + 30) }
      if (l.key !== 'gloriette') W.ground.addWalls(-100 - li, new Float32Array(e))
    })
    this.pest(-72 - 95, -38); this.riesenrad(1737, -901); this.group.updateMatrixWorld(true)
  }
  /** Gruppiert Ringe zu Außenring + Löchern */
  private outer(R: P2[][]) { const inP = (p: P2, r: P2[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c }; const out: P2[][][] = []; for (const r of R) { const h = out.find(o => inP(r[0], o[0])); if (h) h.push(r); else out.push([r]) } return out }
  private facade(g: GB, c: Cfg, a: P2, b: P2, y: number, ya: number, yb: number, ground: boolean, col: RGB) {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]), top = Math.min(ya, yb), H = top - y; if (w < .05) return
    const goth = c.u === L.lancet, nb = Math.max(1, Math.round(w / c.bay)), wide = w > c.bay * .55
    if (!wide || H < 2.4 || c.u === L.blind) { g.set(goth ? L.ash : L.blind, col); g.wall(a, b, y, ya, yb, 0, w / 3, y / 4, ya / 4); return }
    const nf = Math.max(1, Math.round(H / c.fl)), fh = H / nf
    for (let k = 0; k < nf; k++) { const l = k === 0 && ground ? c.g : k === (ground ? 1 : 0) ? c.p : c.u, Y = y + k * fh; g.set(l, col, 1); g.wall(a, b, Y, Y + fh, Y + fh, 0, nb, k, k + 1); if (!goth && k) { g.set(L.blind, STONE); this.ledge(g, a, b, Y, .3, .35) } }
    if (Math.abs(ya - yb) > .05 || ya > top + .05) { g.set(goth ? L.ash : L.blind, col); g.wall(a, b, top, ya, yb, 0, w / 3, 0, (Math.max(ya, yb) - top) / 4) }
  }
  private ledge(g: GB, a: P2, b: P2, y: number, o: number, h: number) { const w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / w * o, nz = -(b[0] - a[0]) / w * o; const A: P2 = [a[0] + nx, a[1] + nz], B: P2 = [b[0] + nx, b[1] + nz]; g.wall(A, B, y, y + h, y + h, 0, w / 3, 0, .1); g.q([A[0], y + h, A[1]], [a[0], y + h, a[1]], [b[0], y + h, b[1]], [B[0], y + h, B[1]]); g.q([A[0], y, A[1]], [B[0], y, B[1]], [b[0], y, b[1]], [a[0], y, a[1]]) }
  private part(g: GB, t: GB, au: GB, l: LM, c: Cfg, p: Part, base: number) {
    const R = [ccw(p.p[0]), ...p.p.slice(1).map(r => ccw(r).reverse() as P2[])], r = R[0], h = p.h ?? (p.f ?? 1) * 4, rs = p.rs ?? 'flat', o = obb(r), goth = c.u === L.lancet
    let rh = rs === 'flat' ? 0 : p.rh ?? (rs === 'gabled' ? o.hw * 1.1 : 3); rh = Math.min(rh, h - p.mn); const y0 = base + p.mn, ye = base + h - rh, gold = p.rc?.toUpperCase() === '#FFD700', col: RGB = l.key === 'steph' ? c.col : p.fc && l.key !== 'dc' ? hex(p.fc).map(v => Math.min(255, v * 1.06)) as RGB : c.col
    const rc = p.rc ? hex(p.rc) : [120, 118, 112], G = rc[1] > rc[0] + 12, spire = (rs === 'pyramidal' || rs === 'onion' || rs === 'dome') && r.length >= 5, rl = goth && spire ? L.ash : G ? ROOF0 + 2 : rs === 'flat' ? ROOF0 + 4 : ROOF0 + 3, rcol: RGB = rl === L.ash ? col : G ? [255, 255, 255] : [190, 188, 184]
    const cyl = r.length > 12 && o.hl < 9 && o.hl / o.hw < 1.15
    let f = (_x: number, _z: number) => 0, cuts: [number, number, number, number][] = []; const D = (x: number, z: number) => -(x - o.cx) * o.uz + (z - o.cz) * o.ux, E = (x: number, z: number) => (x - o.cx) * o.ux + (z - o.cz) * o.uz
    if (rs === 'gabled') { const ac = p.ro === 'across'; f = (x, z) => rh * Math.max(0, 1 - Math.abs(ac ? E(x, z) / o.hl : D(x, z) / o.hw)); cuts = [ac ? [o.cx, o.cz, o.ux, o.uz] : [o.cx, o.cz, -o.uz, o.ux]] }
    else if (rs === 'hipped') { f = (x, z) => rh * Math.max(0, Math.min(1 - Math.abs(D(x, z)) / o.hw, (o.hl - Math.abs(E(x, z))) / o.hw)); const s = Math.SQRT1_2; cuts = [[o.cx, o.cz, -o.uz, o.ux]]; for (const e of [-1, 1]) for (const d of [-1, 1]) cuts.push([o.cx + o.ux * e * o.hl - o.uz * d * o.hw, o.cz + o.uz * e * o.hl + o.ux * d * o.hw, (o.ux * e - -o.uz * d) * s, (o.uz * e - o.ux * d) * s]) }
    else if (rs === 'skillion') { const a = (p.rd ?? 0) * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a); let lo = 1e9, hi = -1e9; for (const q of r) { const s = q[0] * dx + q[1] * dz; lo = Math.min(lo, s); hi = Math.max(hi, s) } f = (x, z) => rh * Math.min(1, Math.max(0, (hi - x * dx - z * dz) / Math.max(.1, hi - lo))) }
    if (h > 3 && p.mn < h) this.w.ground.addTall(r as [number, number][], base + h - rh * (rs === 'pyramidal' || rs === 'onion' ? .3 : .5))
    // Wände
    const small = o.hl < 3.4 && !goth
    for (const q of R) for (let i = 0; i < q.length; i++) {
      let a = q[i], b = q[(i + 1) % q.length]; const seg: P2[] = [a]; for (const k of rs === 'gabled' ? cuts : []) { const da = (a[0] - k[0]) * k[2] + (a[1] - k[1]) * k[3], db = (b[0] - k[0]) * k[2] + (b[1] - k[1]) * k[3]; if (da * db < -1e-6) { const s = da / (da - db); seg.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]) } } seg.push(b)
      for (let k = 0; k + 1 < seg.length; k++) { const A = seg[k], B = seg[k + 1], ya = ye + f(A[0], A[1]), yb = ye + f(B[0], B[1]); if (cyl || small || gold) { const T = gold ? au : g; T.set(L.blind, col); T.wall(A, B, y0, ya, yb, 0, .3, 0, (ya - y0) / 4) } else this.facade(g, c, A, B, y0, ya, yb, p.mn < 1, col) }
      if (rs !== 'gabled' && rs !== 'skillion' && !cyl && o.hl > 3 && c.u !== L.cur_u) { g.set(goth ? L.ash : L.blind, goth ? col : STONE); this.ledge(g, a, b, ye - .5, goth ? .25 : .55, .5); if (c.bal && (rs === 'flat' || rs === 'mansard') && o.hw > 6) this.balustrade(g, a, b, ye, col) }
    }
    const steph = l.key === 'steph' && (rs === 'gabled' || rs === 'skillion') && rh > 15, T = gold ? au : steph ? t : g; T.set(rl, rcol)
    if (rs === 'pyramidal' || rs === 'dome' || rs === 'onion') {
      const cx = r.reduce((s, q) => s + q[0], 0) / r.length, cz = r.reduce((s, q) => s + q[1], 0) / r.length
      const prof: P2[] = rs === 'pyramidal' ? [[1, 0], [.72, .27], [.45, .54], [.2, .79], [0, 1]] : rs === 'dome' ? Array.from({ length: 11 }, (_, i) => [Math.cos(i / 10 * Math.PI / 2), Math.sin(i / 10 * Math.PI / 2)]) : [[1, 0], [1.06, .07], [1.02, .17], [.86, .27], [.6, .37], [.36, .47], [.26, .55], [.3, .62], [.29, .68], [.17, .78], [.07, .88], [0, 1]]
      for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], w = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let k = 0; k + 1 < prof.length; k++) { const [s0, h0] = prof[k], [s1, h1] = prof[k + 1], m = (q: P2, s: number, y: number) => [cx + (q[0] - cx) * s, ye + y * rh, cz + (q[1] - cz) * s]; T.q(m(b, s0, h0), m(a, s0, h0), m(a, s1, h1), m(b, s1, h1), [w * s0 / 2.5, 0, h0 * rh / 2.5, h1 * rh / 2.5]) } if (goth && rh > 8) { const n = Math.floor(rh / 1.7); for (let k = 1; k < n; k++) { const s = 1 - k / n; g.set(L.ash, col); g.lathe(cx + (a[0] - cx) * s * 1.03, cz + (a[1] - cz) * s * 1.03, [[.05, ye + rh * k / n - .3], [.3 * (.5 + s * .6), ye + rh * k / n], [0, ye + rh * k / n + .55]], 4) } g.set(L.ash, col); g.lathe(cx + (a[0] - cx) * 1.05, cz + (a[1] - cz) * 1.05, [[.42, ye - 6], [.42, ye + rh * .05], [.6, ye + rh * .055], [0, ye + rh * .05 + Math.min(7, rh * .22)]], 4, 1, Math.PI / 4); T.set(rl, rcol) } }
      if (rh > 6) { au.set(0); au.lathe(cx, cz, [[.12, ye + rh - .3], [.12, ye + rh + .5], [.42, ye + rh + .9], [.12, ye + rh + 1.3], [.05, ye + rh + 3.2], [0, ye + rh + 3.3]], 8) }
    } else if (rs === 'mansard') { const q = R.map(k => inset(k, 1.9)); for (let s = 0; s < R.length; s++) for (let i = 0; i < R[s].length; i++) { const j = (i + 1) % R[s].length, a = R[s][i], b = R[s][j], A = q[s][i], B = q[s][j], w = Math.hypot(b[0] - a[0], b[1] - a[1]); g.set(rl, rcol); g.q([b[0], ye, b[1]], [a[0], ye, a[1]], [A[0], ye + rh, A[1]], [B[0], ye + rh, B[1]], [0, w / 2.5, 0, rh / 2.2]) } g.set(ROOF0 + 3, [200, 200, 200]); g.cap(q, () => ye + rh) }
    else {
      let P: P2[][][] = [R]; if (R.length === 1) for (const k of cuts) P = P.flatMap(q => splitPoly(q[0], ...k).filter(s => s.length > 2).map(s => [s]))
      const ac = p.ro === 'across', S = steph ? 9.6 : 2.5, uv = (x: number, z: number, y: number): P2 => rs === 'flat' ? [x / 4, z / 4] : [(rs === 'skillion' ? x + z * .3 : ac ? D(x, z) : E(x, z)) / S, (y - ye) * (1 + .6 * Math.min(1, o.hw / Math.max(rh, 1))) / S]
      for (const q of P) T.cap(q, (x, z) => ye + f(x, z) + .05, uv)
    }
    if (p.mn > 1) { g.set(L.blind, col); g.cap(R, () => y0, undefined, true) }
  }
  private balustrade(g: GB, a: P2, b: P2, y: number, col: RGB) {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (w < 2.5) return; const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.max(1, Math.round(w / 5)); g.set(L.blind, STONE); g.box((a[0] + b[0]) / 2, y + .95, (a[1] + b[1]) / 2, w, .16, .34, ang); g.box((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, w, .14, .34, ang)
    for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; g.box(x, y, z, .5, 1.2, .5, ang); if (i % 2 === 0 && w > 14) { g.lathe(x, z, [[.26, y + 1.2], [.3, y + 1.7], [.2, y + 2.3], [.3, y + 2.75], [.13, y + 3.0], [.17, y + 3.2], [0, y + 3.42]], 7) } if (i < n) for (let k = 1; k < 8; k++) { const s = t + k / 8 / n; g.lathe(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, [[.06, y + .14], [.12, y + .38], [.05, y + .72], [.09, y + .95]], 4) } } void col
  }
  column(g: GB, x: number, z: number, y: number, h: number, r: number, col: RGB) { g.set(L.blind, col); g.box(x, y, z, r * 2.9, r * .5, r * 2.9); g.lathe(x, z, [[r * 1.3, y + r * .5], [r * 1.35, y + r * .8], [r, y + r * 1.1], [r * 1.02, y + h * .35], [r * .84, y + h - r * 2.6], [r * 1.02, y + h - r * 2.5], [r * .92, y + h - r * 2.2], [r * 1.5, y + h - r * .5]], 16, 3); g.box(x, y + h - r * .5, z, r * 3.1, r * .5, r * 3.1) }
  /** Säulenportikus mit Dreiecksgiebel; (nx,nz) zeigt nach außen */
  portico(g: GB, x: number, z: number, nx: number, nz: number, y: number, w: number, h: number, n: number, dep: number, col: RGB) {
    const tx = -nz, tz = nx, a = Math.atan2(tz, tx), r = h * .052; for (let s = 0; s < 6; s++) { g.set(L.blind, [214, 208, 196]); g.box(x + nx * (dep * .5 + .8), y - .1, z + nz * (dep * .5 + .8), w + 3 - s * .5, .17 * (s + 1), dep + 4 - s * .7, a) }
    for (let i = 0; i < n; i++) { const t = (i / (n - 1) - .5) * (w - r * 3); this.column(g, x + tx * t + nx * dep, z + tz * t + nz * dep, y + 1, h - 1, r, col) }
    g.set(L.blind, col); g.box(x + nx * dep * .5, y + h, z + nz * dep * .5, w, h * .12, dep + r * 3, a); const Y = y + h * 1.12, k = h * .24, F = dep + r * 1.8, P = (s: number, d: number, yy: number) => [x + tx * s + nx * d, yy, z + tz * s + nz * d], W = w / 2 + .4
    g.q(P(W, F, Y), P(-W, F, Y), P(0, F, Y + k), P(0, F, Y + k)); g.set(ROOF0 + 2, [255, 255, 255]); g.q(P(-W, F + .5, Y), P(-W, -1, Y), P(0, -1, Y + k + .2), P(0, F + .5, Y + k + .2), [0, 3, 0, 3]); g.q(P(W, -1, Y), P(W, F + .5, Y), P(0, F + .5, Y + k + .2), P(0, -1, Y + k + .2), [0, 3, 0, 3]); g.set(L.blind, STONE); for (const s of [-1, 1]) g.rod(P(s * W, F + .2, Y + .1), P(0, F + .2, Y + k + .1), .28, 4)
  }
  private extras(g: GB, au: GB, l: LM, y: number) {
    const G = (k: number, r = .5, h = 6): void => { void k; void r; void h }; void G
    if (l.key === 'steph') {
      const col = CFG.steph.col, st = l.parts.find(p => p.n === 'Südturm')!, c = st.p[0], cx = c.reduce((s, q) => s + q[0], 0) / c.length, cz = c.reduce((s, q) => s + q[1], 0) / c.length, a0 = Math.atan2(c[0][1] - cz, c[0][0] - cx)
      const pin = (x: number, z: number, Y: number, r: number, h: number) => { g.set(L.ash, col); g.lathe(x, z, [[r, Y], [r, Y + h * .45], [r * 1.45, Y + h * .47], [r * .8, Y + h * .52], [r * .45, Y + h * .75], [0, Y + h]], 4, 1, a0); for (let q = 0; q < 3; q++) g.lathe(x, z, [[r * .3, Y + h * (.58 + q * .11)], [r * (1.1 - q * .25), Y + h * (.6 + q * .11)], [0, Y + h * (.64 + q * .11)]], 4, 1, a0 + .78) }
      // gestufte Fialenkränze des Südturms
      for (const [R, Y, h, n, r] of [[11.6, 38, 16, 8, .8], [9.8, 53, 17, 8, .75], [7.9, 66, 18, 8, .7], [6.4, 78, 17, 8, .6], [5.6, 88, 13, 8, .45]] as number[][]) for (let k = 0; k < n; k++) { const a = a0 + (k + .5) / n * Math.PI * 2; pin(cx + Math.cos(a) * R, cz + Math.sin(a) * R, y + Y, r, h); const b = a0 + k / n * Math.PI * 2; if (Y > 50) pin(cx + Math.cos(b) * R * .98, cz + Math.sin(b) * R * .98, y + Y - 2, r * .6, h * .62) }
      for (let k = 0; k < 8; k++) { const a = a0 + (k + .5) / 8 * Math.PI * 2, X = cx + Math.cos(a) * 5.6, Z = cz + Math.sin(a) * 5.6, tx = -Math.sin(a) * 2.3, tz = Math.cos(a) * 2.3, Y = y + 92; g.set(L.ash, col); g.q([X - tx, Y - 8, Z - tz], [X + tx, Y - 8, Z + tz], [X, Y + 7, Z], [X, Y + 7, Z], [0, 1, 0, 3]); g.q([X + tx, Y - 8, Z + tz], [X - tx, Y - 8, Z - tz], [X, Y + 7, Z], [X, Y + 7, Z], [0, 1, 0, 3]) }
      const r = ccw(l.outline[0]); for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (w < 1.2) continue; const n = Math.max(1, Math.round(w / 6.4)); for (let k = 0; k <= n; k++) { const X = a[0] + (b[0] - a[0]) * k / n, Z = a[1] + (b[1] - a[1]) * k / n; pin(X, Z, y, .62, 21) } }
    } else if (l.key === 'votiv' || l.key === 'rathaus') {
      const col = CFG[l.key].col, r = ccw(l.outline[0]), H = l.key === 'votiv' ? 16 : 28; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (w < 2) continue; const n = Math.max(1, Math.round(w / 8.4)); for (let k = 0; k < n; k++) { const X = a[0] + (b[0] - a[0]) * k / n, Z = a[1] + (b[1] - a[1]) * k / n; g.set(L.ash, col); g.lathe(X, Z, [[.5, y + H - 9], [.5, y + H + 1], [.75, y + H + 1.2], [.4, y + H + 2], [0, y + H + 6]], 4, 1, .78) } }
      if (l.key === 'rathaus') { au.set(0); au.lathe(-1057.5, -246.5, [[.25, y + 98], [.4, y + 99], [.45, y + 100.4], [.2, y + 101.2], [.05, y + 103.4], [0, y + 104]], 8) }
    } else if (l.key === 'karl') { // Portikus Richtung Resselpark und Reliefsäulen
      const nx = -.52, nz = -.854; this.portico(g, -59.5, 1111.5, nx, nz, y, 17, 13, 6, 5, [240, 234, 218])
      for (const [x, z] of [[-73, 1122.7], [-41.4, 1106.8]]) { g.set(L.blind, [226, 216, 194]); for (let k = 0; k < 90; k++) { const a = k * .42, Y = y + 6 + k * .37; g.box(x + Math.cos(a) * 2.02, Y, z + Math.sin(a) * 2.02, .5, .34, .85, a) } au.set(0); au.lathe(x, z, [[.1, y + 51], [.5, y + 51.7], [.1, y + 52.4], [0, y + 53]], 6) }
    } else if (l.key === 'parlament') this.portico(g, -986, 48, .95, -.31, y, 33, 15, 8, 9, [242, 239, 230])
    else if (l.key === 'secession') { au.set(0); const cx = -491.6, cz = 897.4, Y = y + 15.4; for (let k = 0; k < 900; k++) { const u = Math.acos(1 - 1.7 * ((k + .5) / 900)), a = k * 2.39996, R = 4.5, x = Math.sin(u) * Math.cos(a), v = Math.cos(u), z = Math.sin(u) * Math.sin(a), s = .26; const p = [cx + x * R, Y + v * R, cz + z * R], t = [-z * s, .1, x * s], w = [x * .3, .28, z * .3]; au.q([p[0] - t[0], p[1], p[2] - t[2]], [p[0] + t[0], p[1], p[2] + t[2]], [p[0] + w[0] + t[0] * .3, p[1] + w[1], p[2] + w[2] + t[2] * .3], [p[0] + w[0] - t[0] * .3, p[1] + w[1], p[2] + w[2] - t[2] * .3]) } au.lathe(cx, cz, Array.from({ length: 12 }, (_, i) => [Math.cos(i / 11 * 2.7 - 1.13) * 4.1, Y + Math.sin(i / 11 * 2.7 - 1.13) * 4.1]), 20) }
  }
  private donauturm(g: GB, l: LM, y: number) {
    const { x, z } = l, c: RGB = [214, 212, 204], ring = (r: number) => Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 6 * Math.PI) * r, z + Math.sin(i / 6 * Math.PI) * r] as [number, number]); this.w.ground.addTall(ring(9), y + 170); this.w.ground.addTall(ring(2.5), y + 250); g.set(L.blind, c); g.lathe(x, z, [[6.2, y - 1], [5.2, y + 14], [4.1, y + 60], [3.6, y + 120], [3.7, y + 150]], 24, 8); g.lathe(x, z, [[3.7, y + 146], [9, y + 151], [9.4, y + 153]], 32, 8); g.set(L.cur_u, [120, 130, 140], 1); g.lathe(x, z, [[9.4, y + 153], [10.2, y + 157]], 32, 20); g.set(L.blind, [236, 234, 228]); g.lathe(x, z, [[10.2, y + 157], [10.5, y + 157.4], [10.5, y + 158.4], [8.6, y + 158.6]], 32, 8); g.set(L.cur_u, [120, 130, 140], 1); g.lathe(x, z, [[8.6, y + 158.6], [9.6, y + 163], [9.4, y + 166]], 32, 20); g.set(L.blind, [236, 234, 228]); g.lathe(x, z, [[9.6, y + 166], [9.8, y + 167.4], [6, y + 170], [2.4, y + 171], [2.2, y + 184], [1.2, y + 188], [.9, y + 214], [.4, y + 216], [.3, y + 252], [0, y + 252.4]], 24, 6)
    g.set(L.blind, [196, 60, 50]); for (let k = 0; k < 4; k++) g.lathe(x, z, [[.5, y + 218 + k * 9], [.5, y + 222 + k * 9]], 10)
  }
  private gloriette(g: GB, l: LM, y: number) {
    const o = obb(l.outline[0]), c = CFG.gloriette.col, a = Math.atan2(o.uz, o.ux), P = (s: number, t: number): [number, number] => [o.cx + o.ux * s - o.uz * t, o.cz + o.uz * s + o.ux * t]
    const [bx, bz] = P(0, 0); g.set(L.blind, c); g.box(bx, y - 2, bz, 88, 2.9, 22, a); for (let k = 0; k < 6; k++) { const [x, z] = P(0, -13 + k * .4); g.box(x, y - 1.4, z, 60, .38 * (k + 1), 6, a) }
    for (const t of [-6.4, 6.4]) for (let i = 0; i <= 11; i++) { const s = -40 + i * 80 / 11, [x, z] = P(s, t); g.set(L.blind, c); g.box(x, y + .9, z, 2.1, 11, 2.1, a); if (i < 11) { const s1 = s + 40 / 11; for (let k = 0; k < 9; k++) { const u = k / 8 * Math.PI, w = 80 / 11 / 2 - 1; const [X, Z] = P(s1 + Math.cos(u) * w, t); g.box(X, y + 7.6 + Math.sin(u) * w, Z, .9, .9, 1.9, a) } } for (const e of [-1.2, 1.2]) { const [X, Z] = P(s + e, t + Math.sign(t) * 1.3); this.column(g, X, Z, y + .9, 8, .38, [244, 236, 214]) } }
    g.set(L.blind, c); g.box(bx, y + 11.9, bz, 84, 1.7, 15.6, a); g.set(L.blind, STONE); g.box(bx, y + 13.6, bz, 86, .5, 17, a); g.set(L.blind, c); g.box(bx, y + .9, bz, 20, 18.2, 14.6, a); g.set(L.bar_p, c, 1); for (const s of [-1, 1]) { const A = P(-10 * s, -7.4 * s), B = P(10 * s, -7.4 * s); g.wall(A, B, y + .9, y + 12.5, y + 12.5, 0, 3, 0, 1) }
    g.set(L.blind, STONE); g.box(bx, y + 19.1, bz, 21.6, .7, 16, a); for (let i = -3; i <= 3; i++) for (const t of [-7, 7]) { const [x, z] = P(i * 3.3, t); g.lathe(x, z, [[.3, y + 19.8], [.42, y + 20.6], [.2, y + 21.4], [0, y + 22]], 7) } for (const s of [-1, 1]) for (const t of [-7, 7]) { const [x, z] = P(s * 40, t); g.lathe(x, z, [[.7, y + 14.1], [1.1, y + 15.4], [.5, y + 16.8], [0, y + 17.6]], 8) } g.box(bx, y + 19.8, bz, 3, 2.6, 3, a)
  }
  private pest(x: number, z: number) {
    const y = this.w.ground.terrain(x, z), g = new GB(x, y, z), au = new GB(x, y, z), c: RGB = [232, 226, 212]; g.set(L.blind, c); g.lathe(x, z, [[4.2, y], [4.2, y + .5], [3.7, y + .5], [3.7, y + 1]], 6); g.lathe(x, z, [[2.4, y + 1], [2.6, y + 1.4], [2, y + 4.4], [2.3, y + 5], [1.8, y + 5.4]], 6)
    let s = 1; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 170; i++) { const h = R() * 12, r = 1.75 - h * .085, a = R() * 6.28, q = .32 + R() * .5; g.lathe(x + Math.cos(a) * r, z + Math.sin(a) * r, [[0, y + 5 + h - q], [q, y + 5 + h - q * .3], [q * .8, y + 5 + h + q * .4], [0, y + 5 + h + q]], 6) } g.lathe(x, z, [[1.5, y + 5], [.7, y + 17.5]], 8)
    for (let i = 0; i < 9; i++) { const h = 6.3 + i * 1.25, a = i * 2.4, r = 2.15 - i * .1; g.lathe(x + Math.cos(a) * r, z + Math.sin(a) * r, [[.3, y + h], [.38, y + h + .5], [.2, y + h + 1.1], [.16, y + h + 1.3], [0, y + h + 1.6]], 7) }
    au.set(0); au.lathe(x, z, [[.2, y + 17.4], [.75, y + 18], [.2, y + 18.8], [0, y + 19.2]], 10); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.28; au.rod([x, y + 19.3, z], [x + Math.cos(a) * 1.5, y + 19.3 + Math.sin(a) * 1.5, z], .05, 4) }
    for (const [b, m] of [[g, this.w.mats.wall], [au, std({ color: 0xd9a23a, metalness: 1, roughness: .28 })]] as [GB, THREE.Material][]) { const o = new THREE.Mesh(b.geometry(), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; this.group.add(o) }
    const e: number[] = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28, b = (i + 1) / 6 * 6.28; e.push(x + Math.cos(a) * 4, z + Math.sin(a) * 4, x + Math.cos(b) * 4, z + Math.sin(b) * 4, y - 1, y + 10) } this.w.ground.addWalls(-90, new Float32Array(e))
  }
  private riesenrad(x: number, z: number) {
    const y = this.w.ground.terrain(x, z), steel = std({ color: 0x6d6660, metalness: .55, roughness: .55 }), red = std({ color: 0x9c1f1c, roughness: .5, metalness: .1 }), g = new GB(), R = 30.5, hy = 34.2, N = 30
    for (const d of [-3.2, 3.2]) { for (let i = 0; i < N * 2; i++) { const a = i / N * Math.PI, b = (i + 1) / N * Math.PI, P = (t: number, r: number) => [Math.cos(t) * r, Math.sin(t) * r, d]; g.rod(P(a, R), P(b, R), .16, 5); g.rod(P(a, R - 2.1), P(b, R - 2.1), .13, 5); g.rod(P(a, R), P(b, R - 2.1), .07, 4); g.rod(P(b, R), P(a, R - 2.1), .07, 4) } for (let i = 0; i < N * 2; i++) { const a = i / N * Math.PI; g.rod([Math.cos(a + (i % 2 ? .7 : -.7)) * 1.2, Math.sin(a + (i % 2 ? .7 : -.7)) * 1.2, d * .8], [Math.cos(a) * (R - 2.1), Math.sin(a) * (R - 2.1), d], .035, 3) } }
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; g.rod([Math.cos(a) * R, Math.sin(a) * R, -3.2], [Math.cos(a) * R, Math.sin(a) * R, 3.2], .1, 4) } g.rod([0, 0, -6], [0, 0, 6], .6, 14); for (const d of [-3, 3]) g.rod([0, 0, d - .2], [0, 0, d + .2], 1.6, 18)
    const wm = new THREE.Mesh(g.geometry(), steel); wm.castShadow = true; this.wheel.add(wm); this.wheel.position.set(x, y + hy, z); this.wheel.rotation.order = 'YXZ'; const yaw = .9; this.wheel.rotation.y = yaw; { const cx = Math.cos(yaw) * 31, cz = -Math.sin(yaw) * 31, nx = Math.sin(yaw) * 4, nz = Math.cos(yaw) * 4; this.w.ground.addTall([[x - cx - nx, z - cz - nz], [x + cx - nx, z + cz - nz], [x + cx + nx, z + cz + nz], [x - cx + nx, z - cz + nz]], y + 65) }
    const s = new GB(); for (const d of [-5.6, 5.6]) for (const e of [-1, 1]) { for (const o of [-1, 1]) s.rod([e * 14 + o * 1.1, -hy, d * 1.9], [e * .5 + o * .35, 1, d], .28, 6); for (let k = 0; k < 11; k++) { const t = k / 11, u = (k + 1) / 11, Q = (q: number, o: number) => [e * (14 + (.5 - 14) * q) + o * (1.1 - .75 * q), -hy + (hy + 1) * q, d * (1.9 - .9 * q)]; s.rod(Q(t, -1), Q(u, 1), .1, 4); s.rod(Q(t, 1), Q(u, -1), .1, 4) } } s.box(0, -hy - .6, 0, 34, 1, 24)
    const sm = new THREE.Mesh(s.geometry(), steel); sm.position.copy(this.wheel.position); sm.rotation.y = yaw; sm.castShadow = true; this.group.add(sm, this.wheel)
    const c = new GB(); c.box(0, -3.1, 0, 5.4, .9, 2.7); c.box(0, -.75, 0, 5.4, .35, 2.7); c.box(0, -.42, 0, 4.2, .3, 1.9); for (let i = 0; i <= 6; i++) for (const d of [-1.28, 1.28]) c.box(-2.6 + i * 5.2 / 6, -2.2, d, .16, 1.5, .1); for (const e of [-2.62, 2.62]) for (const d of [-1.2, 0, 1.2]) c.box(e, -2.2, d, .1, 1.5, .16); c.rod([-2, -.3, 0], [0, 1.1, 0], .06); c.rod([2, -.3, 0], [0, 1.1, 0], .06); const cg = c.geometry(), gl = new THREE.BoxGeometry(5.1, 1.5, 2.45).translate(0, -1.5, 0), gm = std({ color: 0x1a2226, metalness: .7, roughness: .1, emissive: 0xffc070, emissiveIntensity: 0 })
    for (let i = 0; i < 15; i++) { const m = new THREE.Mesh(cg, red); m.add(new THREE.Mesh(gl, gm)); m.castShadow = true; m.userData.a = i / 15 * Math.PI * 2; this.cabins.push(m); this.wheel.add(m) } this.glow = gm
  }
  private glow!: THREE.MeshStandardMaterial
  /** Riesenrad: Tempo während einer Mitfahrt */ boost = 1; private lt = 0; private wa = 0
  update(t: number) { this.wa += Math.min(.2, Math.max(0, t - this.lt)) * .0123 * this.boost; this.lt = t; const a = this.wa; this.wheel.rotation.z = a; for (const m of this.cabins) { m.position.set(Math.cos(m.userData.a) * 30.5, Math.sin(m.userData.a) * 30.5, 0); m.rotation.z = -a } if (this.glow) this.glow.emissiveIntensity = U.uNight.value * 1.2 }
}
