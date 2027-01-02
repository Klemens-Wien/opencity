/// <reference lib="webworker" />
import earcut from 'earcut'
import { hole, netz, packe } from '../core/netz'
import { CH, Q, GRID, CX0, CZ0, HM, HN, TM, TN, CURB, HS, HY, WIEN, MEER, FLUSS, spiegel, setFormat, L, ROOF0, Surf, type ChunkOut } from './format'
let H: Uint16Array, hx = 0, hz = 0, base = '', ordner = '', index: Record<string, [number, number, number][]> = {}
const regions = new Map<string, Promise<Map<string, DataView>>>()
netz.gleichzeitig = 2
const gunzip = (url: string) => hole(url, packe)
/** Manche Ablagen erlauben nur wenige Dateien: dann stecken die Regionen einer Spalte gemeinsam in einem Paket (tools/pakete.mjs) */
let paket = false; const pakete = new Map<string, Promise<ArrayBuffer>>()
function stueck(k: string) {
  if (!paket) return gunzip(`${base}${ordner}/r_${k}.bin`); const [i, j] = k.split('_'); let p = pakete.get(i); if (!p) { p = hole(`${base}${ordner}/p_${i}.bin`, b => b); pakete.set(i, p); p.catch(() => pakete.delete(i)); if (pakete.size > 4) pakete.delete(pakete.keys().next().value!) }
  return p.then(b => { const v = new DataView(b), o = v.getUint32(4 + +j * 8, true), n = v.getUint32(8 + +j * 8, true); return packe(b.slice(o, o + n)) })
}
function region(k: string) {
  let p = regions.get(k)
  if (!p) {
    p = stueck(k).then(b => { const m = new Map<string, DataView>(); let o = 0; for (const [x, z, n] of index[k]) { m.set(x + ',' + z, new DataView(b, o, n)); o += n } return m })
    regions.set(k, p); p.catch(() => regions.delete(k))
    if (regions.size > 9) regions.delete(regions.keys().next().value!)
  }
  return p
}
/** Höhe auf den Dreiecken des 8-m-Gitters (identisch zur Physik). */
function hAt(x: number, z: number) {
  let u = x / GRID - hx, v = z / GRID - hz
  u = Math.min(Math.max(u, 0), HN - 1.001); v = Math.min(Math.max(v, 0), HN - 1.001)
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * HN + i
  const h00 = H[o], h11 = H[o + HN + 1]
  return 100 + HS * (a > b ? h00 + (H[o + 1] - h00) * a + (h11 - H[o + 1]) * b : h00 + (H[o + HN] - h00) * b + (h11 - H[o + HN]) * a)
}
class Mesh {
  p: number[] = []; n: number[] = []; u: number[] = []; d: number[] = []; c: number[] = []; i: number[] = []
  get v() { return this.p.length / 3 }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, d0 = 0, d1 = 0, d2 = 0, d3 = 0, r = 255, g = 255, b = 255, a = 255) {
    this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.u.push(u, v); this.d.push(d0, d1, d2, d3); this.c.push(r, g, b, a); return this.v - 1
  }
  out() {
    return { position: new Float32Array(this.p), normal: new Int8Array(this.n), uv: new Float32Array(this.u), aD: new Uint8Array(this.d), aC: new Uint8Array(this.c), index: new Uint32Array(this.i) }
  }
}
type RGB = [number, number, number]
const PAL: Record<string, RGB[]> = {
  old: [[236, 214, 160], [240, 224, 184], [228, 205, 150], [226, 220, 205], [238, 232, 216], [214, 206, 190], [222, 196, 158], [205, 199, 188], [233, 208, 172], [224, 178, 140], [198, 204, 186], [230, 222, 196], [216, 190, 170], [243, 236, 222]],
  new: [[232, 230, 224], [214, 212, 206], [226, 214, 188], [198, 202, 200], [218, 196, 170], [204, 186, 160], [190, 176, 158], [236, 226, 204], [178, 186, 190], [222, 206, 190]],
  gem: [[214, 178, 130], [196, 132, 96], [222, 200, 150], [190, 170, 140], [208, 160, 128], [170, 176, 150], [226, 214, 186], [184, 120, 96]],
  house: [[242, 238, 228], [240, 226, 188], [232, 208, 160], [226, 222, 214], [214, 196, 170], [236, 214, 196], [206, 216, 200], [248, 244, 236]],
  met: [[200, 204, 206], [176, 184, 190], [150, 160, 168], [214, 210, 200], [130, 146, 160]], stone: [[222, 212, 192], [205, 194, 172], [232, 222, 200]]
}
const palOf = ['old', 'old', 'old', 'old', 'old', 'new', 'gem', 'new', 'new', 'met', 'house', 'met', 'new', 'stone', 'new', 'met']
const isOld = (s: number) => s <= 4 || s === 13
const hash = (n: number) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296 }
interface Ring { x: number[]; z: number[]; f: number[] }
interface Bld { s: number; seed: number; F: number; kind: number; /** Art des Hauses ohne Geschäft, 10 bis 15 */ art: number; nshop: number; H: number; y0: number; mn: number; /** Wandfarbe und Dachfarbe aus der Karte (565, 0 = unbekannt) */ wc: number; rc: number; /** Wandstoff | Dachdeckung << 4 */ mat: number; sl: number; rings: Ring[]; roof: number[][] }
class Rd {
  o = 0
  constructor(public d: DataView, public x0: number, public z0: number) {}
  u8() { return this.d.getUint8(this.o++) }
  u16() { this.o += 2; return this.d.getUint16(this.o - 2, true) }
  px() { this.o += 2; return this.d.getInt16(this.o - 2, true) / Q }
  ring(): Ring { const n = this.u16(), x = [], z = []; for (let i = 0; i < n; i++) { x.push(this.px()); z.push(this.px()) } return { x, z, f: [] } }
}
const rgb565 = (v: number): RGB => [(v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31]
/** Dach aus echter Farbe und Deckung: [Layer, Tönung]; die Textur gibt im Shader nur noch die Struktur vor */
function dach(c: RGB, stoff: number, flach: boolean): [number, RGB] {
  const [R, G, B] = c, l = stoff === 1 ? 0 : stoff === 3 ? 2 : stoff === 2 || stoff === 6 ? 3 : stoff === 7 ? 4 : stoff === 8 ? 1 : flach ? (Math.max(R, G, B) < 90 ? 4 : 3) : G > R + 12 ? 2 : R > B + 22 ? 0 : R + G + B < 330 ? 1 : 3
  return [ROOF0 + l, c.map(v => 255 * (v / 255) ** 1.1) as RGB]
}
function readBld(r: Rd): Bld {
  const s = r.u8(), seed = r.u8(), F = r.u8(), k = r.u8(), H = r.u16() / 20, y0 = r.u16() / HY + 100, mn = r.u16() / 20, wc = r.u16(), rc = r.u16(), mat = r.u8(), sl = r.u8() / 10, nr = r.u8(), rings: Ring[] = [], roof: number[][] = []
  for (let i = 0; i < nr; i++) { const g = r.ring(); for (let j = 0; j < g.x.length; j++) g.f.push(r.u8()); rings.push(g) }
  for (let n = r.u8(); n > 0; n--) { const k = r.u8(), m = k & 127, f = [], hs = k & 128 ? 2.5 : 20; /* Bit 7: hoher Turmhelm, grober Maßstab */ for (let j = 0; j < m; j++) f.push(r.px(), r.px(), r.u8() / hs); roof.push(f) }
  return { s, seed, F, kind: k >> 4 ? k & 15 : 0, art: k >> 4 ? 0 : k & 15, nshop: k >> 4, H, y0, mn, wc, rc, mat, sl, rings, roof }
}
/** Zuordnung Stil -> [EG, 1.OG(a/b), Regelgeschoß, Dachgeschoß, Achsbreite] */
const ST: Record<number, [number, number, number, number, number, number]> = {
  0: [L.rich_g, L.rich_p0, L.rich_p1, L.rich_u, L.rich_t, 2.75], 1: [L.plain_g, L.plain_u, L.plain_u, L.plain_u, L.plain_t, 2.7], 2: [L.bar_g, L.bar_p, L.bar_p, L.bar_u, L.bar_u, 3.0], 3: [L.plain_g, L.bied_u, L.bied_u, L.bied_u, L.bied_u, 2.7],
  4: [L.jug_g, L.jug_u, L.jug_u, L.jug_u, L.rich_t, 2.8], 5: [L.post_u, L.post_u, L.post_u, L.post_u, L.post_u, 2.7], 6: [L.gem_u, L.gem_u, L.gem_u, L.gem_u, L.gem_u, 3.2], 7: [L.mod_u0, L.mod_u1, L.mod_u0, L.mod_u1, L.mod_u0, 3.4],
  8: [L.off_g, L.off_u, L.off_u, L.off_u, L.off_u, 3], 9: [L.cur_u, L.cur_u, L.cur_u, L.cur_u, L.cur_u, 3], 10: [L.house_u, L.house_u, L.house_u, L.house_u, L.house_u, 3.2], 11: [L.ind0, L.ind1, L.ind1, L.ind0, L.ind1, 3], 12: [L.shed, L.shed, L.shed, L.shed, L.shed, 2],
  13: [L.ash, L.ash, L.ash, L.ash, L.ash, 3], 14: [L.blind, L.blind, L.blind, L.blind, L.blind, 3], 15: [L.green, L.green, L.green, L.green, L.green, 3]
}
/** Aufbauten auf flachen Dächern; sie stehen an den Schwerpunkten der größten Teilflächen und fluchten mit der längsten Hauswand */
function dachbauten(m: Mesh, b: Bld, P: number[], t: number[], y: number, lod: number, D: (l: number, k?: number) => readonly [number, number, number, number]) {
  const ny = /newyork/.test(ordner), T: [number, number, number, number][] = []; let bl = 0, ux = 1, uz = 0; const g = b.rings[0]
  for (let i = 0; i < g.x.length; i++) { const j = (i + 1) % g.x.length, dx = g.x[j] - g.x[i], dz = g.z[j] - g.z[i], l = Math.hypot(dx, dz); if (l > bl) { bl = l; ux = dx / l; uz = dz / l } }
  for (let i = 0; i < t.length; i += 3) { const [A, B, C] = [t[i] * 2, t[i + 1] * 2, t[i + 2] * 2], a = Math.hypot(P[B] - P[A], P[B + 1] - P[A + 1]), c = Math.hypot(P[C] - P[B], P[C + 1] - P[B + 1]), d = Math.hypot(P[A] - P[C], P[A + 1] - P[C + 1]), U = a + c + d, F = Math.abs((P[B] - P[A]) * (P[C + 1] - P[A + 1]) - (P[B + 1] - P[A + 1]) * (P[C] - P[A])) / 2; /* Inkreis */ T.push([(P[A] * c + P[B] * d + P[C] * a) / U, (P[A + 1] * c + P[B + 1] * d + P[C + 1] * a) / U, 2 * F / U, F]) }
  T.sort((a, c) => c[2] - a[2]); const w4 = (x: number, z: number, a: number, c: number, y0: number, y2: number, l: number, R: number, G: number, B: number, top = true) => {
    const K = [[-a, -c], [a, -c], [a, c], [-a, c]].map(([p, q]) => [x + ux * p - uz * q, z + uz * p + ux * q]), n = [[uz, -ux], [ux, uz], [-uz, ux], [-ux, -uz]], d = D(l)
    for (let k = 0; k < 4; k++) { const A = K[k], C = K[(k + 1) % 4], w = (k & 1 ? c : a) * 2 / 3, v = m.vert(A[0], y0, A[1], n[k][0], 0, n[k][1], 0, 0, ...d, R, G, B); m.vert(C[0], y0, C[1], n[k][0], 0, n[k][1], w, 0, ...d, R, G, B); m.vert(C[0], y2, C[1], n[k][0], 0, n[k][1], w, (y2 - y0) / 4, ...d, R, G, B); m.vert(A[0], y2, A[1], n[k][0], 0, n[k][1], 0, (y2 - y0) / 4, ...d, R, G, B); m.i.push(v, v + 2, v + 1, v, v + 3, v + 2) }
    if (top) { const e = D(ROOF0 + 3), v = m.vert(K[0][0], y2, K[0][1], 0, 1, 0, 0, 0, ...e, R, G, B); for (let k = 1; k < 4; k++) m.vert(K[k][0], y2, K[k][1], 0, 1, 0, k & 1, k >> 1, ...e, R, G, B); m.i.push(v, v + 2, v + 1, v, v + 3, v + 2) } }
  let n = 0; for (const [x, z, r, F] of T) { if (r < 2.2 || n > (lod ? 2 : 5)) break; const h = (k: number) => hash(b.seed * 97 + n * 31 + k), q = Math.min(r * .62, 4.2)
    if (n === 0) w4(x, z, Math.min(q, 2.6), Math.min(q, 1.9), y, y + 2.7 + h(1) * (b.F > 12 ? 2.6 : .4), L.blind, 200, 196, 188)
    else if (ny && n === 1 && b.F >= 6 && b.H < 130 && r > 2.6) { const R = 1.5 + h(2) * .7, y0 = y + 2.4, y2 = y0 + R * 2.1, d = D(L.shed), N = lod ? 8 : 12; for (const s of [-1, 1]) for (const e of [-1, 1]) w4(x + (ux * s - uz * e) * R * .62, z + (uz * s + ux * e) * R * .62, .09, .09, y, y0, L.blind, 60, 58, 56, false); w4(x, z, R * .8, R * .8, y0 - .14, y0, L.blind, 70, 66, 62)
      for (let k = 0; k < N; k++) { const a = k / N * 6.2832, c = (k + 1) / N * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cc = Math.cos(c), sc = Math.sin(c), v = m.vert(x + ca * R, y0, z + sa * R, ca, 0, sa, k / 3, 0, ...d, 138, 104, 78); m.vert(x + cc * R, y0, z + sc * R, cc, 0, sc, (k + 1) / 3, 0, ...d, 138, 104, 78); m.vert(x + cc * R, y2, z + sc * R, cc, 0, sc, (k + 1) / 3, 1, ...d, 138, 104, 78); m.vert(x + ca * R, y2, z + sa * R, ca, 0, sa, k / 3, 1, ...d, 138, 104, 78); m.i.push(v, v + 2, v + 1, v, v + 3, v + 2); const e = D(ROOF0 + 3), o = m.vert(x + ca * R * 1.08, y2, z + sa * R * 1.08, ca * .5, .86, sa * .5, 0, 0, ...e, 120, 104, 92); m.vert(x + cc * R * 1.08, y2, z + sc * R * 1.08, cc * .5, .86, sc * .5, 1, 0, ...e, 120, 104, 92); m.vert(x, y2 + R * .75, z, 0, 1, 0, .5, 1, ...e, 120, 104, 92); m.i.push(o, o + 2, o + 1) } }
    else if (!lod || F > 120) { const k = h(3) < .5 ? 1 : 2; for (let e = 0; e < k; e++) { const o = (e - (k - 1) / 2) * 2.1; w4(x + ux * o, z + uz * o, .85, .6 + h(4) * .4, y + .18, y + 1.25 + h(5) * .6, L.blind, 186, 190, 192) } }
    n++ }
}
function building(m: Mesh, b: Bld, lod: number, x0: number, z0: number, edges: number[], shops: number[], doors: number[] = [], fac: number[] = []) {
  // Flughafen: Pier und Terminal als weiße Fassade mit Fensterbändern, Fluggastbrücken einstöckig auf schlanken Stützen, Betriebsgebäude mit flachem Dach
  const ax0 = b.rings[0].x[0] + x0, az0 = b.rings[0].z[0] + z0; let flug = false
  if (WIEN && ax0 > 13250 && ax0 < 15300 && az0 > 9000 && az0 < 10700) { let A = 0; const R = b.rings[0], n = R.x.length; for (let i = 0, j = n - 1; i < n; j = i++) A += (R.x[j] - R.x[i]) * (R.z[j] + R.z[i]) / 2; A = Math.abs(A); flug = b.s === 9 || b.s === 12 || b.s === 11 && A > 1400; if ((b.s === 10 || b.s === 5) && A < 1400 && b.H < 8) { b.s = 11; b.roof = [] } if (flug && n === 4 && b.H < 9.5 && A < 190) { if (b.mn > 2) b.H = 6.4; else if (A < 60) { b.H = 3.2; const cx = (R.x[0] + R.x[1] + R.x[2] + R.x[3]) / 4, cz = (R.z[0] + R.z[1] + R.z[2] + R.z[3]) / 4; for (let i = 0; i < 4; i++) { const l = Math.hypot(R.x[i] - cx, R.z[i] - cz) || 1; R.x[i] = cx + (R.x[i] - cx) / l * .7; R.z[i] = cz + (R.z[i] - cz) / l * .7 } } } }
  const pal = PAL[palOf[b.s]], col = pal[Math.floor(hash(b.seed * 7919 + b.F) * pal.length)], old = isOld(b.s), st = ST[b.s]
  const stoff = b.mat & 15, r = hash(b.seed * 31 + 5), [cr, cg, cb] = b.wc ? rgb565(b.wc) : stoff === 1 ? [186 + 20 * r, 122 + 14 * r, 96 + 10 * r] as RGB : stoff === 5 ? [176 + 20 * r, 136 + 16 * r, 100 + 12 * r] as RGB : col.map(v => Math.min(255, v * (.93 + .12 * r))) as RGB
  const lift = Math.min(b.sl * .5, 1.4), yb = b.y0 + b.mn, y1 = b.y0 + lift + b.H, solid = b.mn < 2.2
  const gh = b.F > 1 ? Math.min(old ? 4.6 : b.s === 8 ? 4.4 : (b.H / b.F), b.H) : b.H
  const base = b.mn > .5 ? yb : b.y0 + lift
  const ziegel = stoff === 1 ? 1 : 0, D = (l: number, k = 0) => [l, b.seed, k, l < ROOF0 ? ziegel : 0] as const
  const quad = (ax: number, az: number, bx: number, bz: number, y: number, Y: number, nx: number, nz: number, u0: number, u1: number, v0: number, v1: number, l: number, k: number, R = cr, G = cg, B = cb) => {
    if (Y - y < .02) return
    const d = D(l, k), a = m.vert(ax, y, az, nx, 0, nz, u0, v0, ...d, R, G, B); m.vert(bx, y, bz, nx, 0, nz, u1, v0, ...d, R, G, B); m.vert(bx, Y, bz, nx, 0, nz, u1, v1, ...d, R, G, B); m.vert(ax, Y, az, nx, 0, nz, u0, v1, ...d, R, G, B); m.i.push(a, a + 2, a + 1, a, a + 3, a + 2)
  }
  let longest = 0; for (const g of b.rings) for (let i = 0; i < g.x.length; i++) if (g.f[i] === 0) { const j = (i + 1) % g.x.length; longest = Math.max(longest, Math.hypot(g.x[j] - g.x[i], g.z[j] - g.z[i])) }
  b.rings.forEach((g) => {
    const n = g.x.length, nx: number[] = [], nz: number[] = [], len: number[] = []
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = g.x[j] - g.x[i], dz = g.z[j] - g.z[i], l = Math.hypot(dx, dz) || 1e-6; len.push(l); nx.push(dz / l); nz.push(-dx / l) }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = g.x[i], az = g.z[i], bx = g.x[j], bz = g.z[j], w = len[i], N = nx[i], M = nz[i], f = g.f[i]
      if (w < .05) continue
      if (lod === 0 && solid) edges.push(ax + x0, az + z0, bx + x0, bz + z0, yb - 1, y1)
      let y = base, cover = f >= 2 ? (f - 2) : 0
      if (flug) { const y2 = f >= 2 ? Math.max(base, b.y0 + Math.min(cover, b.H) - 1.2) : base, T = y1 - y2, nf = T < 3.4 || w < 1.6 ? T < 2.4 || w < 1.6 ? 0 : 1 : Math.max(1, Math.round(T / 4.2)), fh = T / Math.max(1, nf), nw = Math.max(1, Math.round(w / 2.4)); if (T < .05) continue; if (f < 2 && b.mn < .5) quad(ax, az, bx, bz, b.y0 - .7, base, N, M, 0, w / 3, 0, .4, L.blind, 0, 170, 172, 174); if (!nf || b.mn > 20) { quad(ax, az, bx, bz, y2, y1, N, M, 0, w / 3, 0, T / 4, L.blind, 0, 232, 234, 236); continue } for (let k = 0; k < nf; k++) { const Y = y2 + k * fh, lo = b.mn > .5 || k || f >= 2 ? .85 : .25; quad(ax, az, bx, bz, Y, Y + lo, N, M, 0, w / 3, 0, lo / 4, L.blind, 0, 236, 238, 240); quad(ax, az, bx, bz, Y + lo, Y + fh - .55, N, M, 0, nw, 0, 1, L.cur_u, 2, 225, 230, 235); quad(ax, az, bx, bz, Y + fh - .55, Y + fh, N, M, 0, w / 3, 0, .14, L.blind, 0, 236, 238, 240) } continue }
      if (f >= 2) { const c = Math.max(base - 1, b.y0 + Math.min(cover, b.H) - 1.2); if (c < y1) {
          // Turm über Sockel oder niedrigerem Nachbarn: oberhalb laufen die Fensterreihen weiter. Nur niedrige Häuser haben eine blinde Feuermauer
          const uh = b.F > 1 ? (y1 - b.y0 - lift - gh) / (b.F - 1) : 99, bb = Math.round(w / st[5]), zeilen = Math.min(b.F - 1, Math.floor((y1 - c) / uh)), hoch = b.F >= (WIEN ? 10 : 8) && (!old || !WIEN) && b.s < 11 && bb >= 1 && w > 2.4 && zeilen >= 2, y2 = hoch ? y1 - zeilen * uh : y1
          if (c < y2 - .02) quad(ax, az, bx, bz, c, y2, N, M, 0, w / 3, c / 4, y2 / 4, L.blind, 0)
          if (hoch) { quad(ax, az, bx, bz, y2, y1, N, M, 0, bb, b.F - zeilen, b.F, st[3], 1); if (lod === 0) fac.push(ax + x0, y2, az + z0, bx + x0, bz + z0, zeilen * uh, N, M, bb, zeilen, st[3], b.seed, 0) }
        } continue }
      if (b.mn < .5) quad(ax, az, bx, bz, b.y0 - .7, base, N, M, 0, w / 3, 0, (base - b.y0 + .7) / 4, old ? L.ash : L.blind, 0, cr * .75, cg * .74, cb * .72)
      const nb = Math.round(w / st[5]), blank = nb < 1 || w < 1.5
      if (blank || b.s === 13 || b.s === 14) { const l = blank ? (b.s === 9 ? L.cur_u : b.s === 11 ? L.ind0 : b.s === 12 ? L.shed : L.blind) : st[0]; quad(ax, az, bx, bz, y, y1, N, M, 0, w / (l === L.shed ? 2 : 3), 0, (y1 - y) / 4, l, 0); continue }
      if (lod > 0) { quad(ax, az, bx, bz, y, y1, N, M, 0, nb, 0, b.F, f === 0 || !old ? st[3] : L.bied_u, 1); continue }
      const rec = (a: number, c: number, y: number, h: number, cells: number, rows: number, l: number, art = f === 1 ? 1 : 0) => fac.push(ax + (bx - ax) * a + x0, y, az + (bz - az) * a + z0, ax + (bx - ax) * c + x0, az + (bz - az) * c + z0, h, N, M, cells, rows, l, b.seed, art)
      if (f === 0 && w > 5 && solid && (old || b.s === 5 || b.s === 6 || b.s === 10)) rec(0, 1, base, y1 - base - (old ? .5 : .1), 1, 1, 0, 2)
      const court = f === 1 && old, X = (t: number) => ax + (bx - ax) * t, Z = (t: number) => az + (bz - az) * t
      // Erdgeschoß: Tore und Geschäfte achsweise
      const gY = y + gh, door = f === 0 && w > longest - .5 && b.s !== 9 && b.s !== 11 && b.s !== 12 ? (nb >> 1) : -1
      const shopw = f === 0 && (b.nshop > 0 || (b.s === 8)) && b.s !== 10 && b.F > 1 ? Math.min(nb, 2 + b.nshop * 3) : 0
      if (door < 0 && !shopw) { quad(ax, az, bx, bz, y, gY, N, M, 0, nb, 0, 1, court ? L.bied_u : st[0], 1); if (solid) rec(0, 1, y, gY - y, nb, 1, court ? L.bied_u : st[0], f === 1 ? 1 : 3) }
      else for (let k = 0; k < nb;) {
        if (k === door) { const t = (k + .5) / nb; doors.push(X(t) + x0, base, Z(t) + z0, N, M, b.s, b.seed, b.F, b.H, b.art); quad(X(k / nb), Z(k / nb), X((k + 1) / nb), Z((k + 1) / nb), y, gY, N, M, 0, 1, 0, 1, old ? L.door0 : b.s === 10 ? L.door1 : L.door1, 1); k++; continue }
        const side = k < door ? 0 : 1, end = side ? nb : (door < 0 ? nb : door), sh = shopw > 0 && (side ? (k - door - 1) : k) < (door < 0 ? shopw : Math.ceil(shopw / 2)), e = sh ? Math.min(end, k + 3) : end
        const l = sh ? (b.kind === 1 || b.kind === 2 ? L.shop2 : hash(b.seed + k * 13) < (old ? .45 : .1) ? L.shop0 : L.shop1) : court ? L.bied_u : st[0]
        quad(X(k / nb), Z(k / nb), X(e / nb), Z(e / nb), y, gY, N, M, k, e, 0, 1, l, sh ? 2 : 1); if (!sh && solid) rec(k / nb, e / nb, y, gY - y, e - k, 1, l, 3)
        if (sh && e - k >= 2) { const t = (k + e) / 2 / nb; shops.push(X(t) + x0, base, Z(t) + z0, N, M, b.kind, b.seed + k, (e - k) * w / nb) }
        k = e
      }
      y = gY
      if (b.F > 1) {
        const uh = (y1 - gY) / (b.F - 1), mid = b.F - 1
        const alt = hash(b.seed + 99) < .5 ? st[1] : st[2]
        for (let k = 0; k < mid;) {
          const top = k === mid - 1 && mid > 1, l = court ? L.bied_u : k === 0 ? alt : top ? st[4] : (b.s === 7 ? st[3] : st[3]), e = k === 0 || top ? k + 1 : mid - 1
          quad(ax, az, bx, bz, gY + k * uh, gY + e * uh, N, M, 0, nb, k + 1, e + 1, l, 1); rec(0, 1, gY + k * uh, (e - k) * uh, nb, e - k, l); k = e
        }
      }
      // Hauptgesims
      if (f === 0 && (old || b.s === 5 || b.s === 6)) {
        const pr = old ? .52 : .22, hh = old ? .55 : .16, prev = (i + n - 1) % n, c1 = g.f[prev] < 2 ? N * nx[prev] + M * nz[prev] : 1, c2 = g.f[j] < 2 ? N * nx[j] + M * nz[j] : 1
        const mt = (o: number, c: number) => c > -.5 ? [(N + (c < .999 ? nx[o] : N)) / (1 + Math.min(c, 1)), (M + (c < .999 ? nz[o] : M)) / (1 + Math.min(c, 1))] : [N, M]
        const A = mt(prev, c1), B = mt(j, c2), P: [number, number, number][] = old ? [[0, -hh, 0], [pr * .45, -hh * .55, .3], [pr * .55, -hh * .3, .5], [pr, -.12, .75], [pr, 0, 1]] : [[0, -hh, 0], [pr, -hh + .02, .5], [pr, 0, 1]]
        for (let k = 0; k + 1 < P.length; k++) {
          const [o0, h0] = P[k], [o1, h1] = P[k + 1], dy = h1 - h0, dO = o1 - o0, q = Math.hypot(dy, dO), ny = -dO / q, nh = dy / q, d = D(L.blind), T = 236
          const v = m.vert(ax + A[0] * o0, y1 + h0, az + A[1] * o0, N * nh, ny, M * nh, 0, 0, ...d, T, T - 5, T - 18); m.vert(bx + B[0] * o0, y1 + h0, bz + B[1] * o0, N * nh, ny, M * nh, w / 3, 0, ...d, T, T - 5, T - 18); m.vert(bx + B[0] * o1, y1 + h1, bz + B[1] * o1, N * nh, ny, M * nh, w / 3, .1, ...d, T, T - 5, T - 18); m.vert(ax + A[0] * o1, y1 + h1, az + A[1] * o1, N * nh, ny, M * nh, 0, .1, ...d, T, T - 5, T - 18); m.i.push(v, v + 2, v + 1, v, v + 3, v + 2)
        }
        const d = D(ROOF0 + 3), v = m.vert(ax, y1 + .1, az, 0, 1, 0, 0, 0, ...d); m.vert(bx, y1 + .1, bz, 0, 1, 0, w / 3, 0, ...d); m.vert(bx + B[0] * pr, y1, bz + B[1] * pr, 0, 1, 0, w / 3, .2, ...d); m.vert(ax + A[0] * pr, y1, az + A[1] * pr, 0, 1, 0, 0, .2, ...d); m.i.push(v, v + 1, v + 2, v, v + 2, v + 3)
      }
    }
  })
  // Eingang für Hallen, Kirchen, Glasbauten und Häuser abseits der Straße: ein Tor in der längsten freien Wand
  if (lod === 0 && solid && b.H > 2.5 && (longest === 0 || b.s === 9 || b.s > 10)) {
    let bw = 2.6, q: [number, number, number, number] | null = null; for (const g of b.rings.slice(0, 1)) for (let i = 0; i < g.x.length; i++) { const j = (i + 1) % g.x.length, w = Math.hypot(g.x[j] - g.x[i], g.z[j] - g.z[i]), k = w * (g.f[i] === 0 ? 1 : .4); if (g.f[i] < 2 && w > 2.6 && k > bw * (g.f[i] === 0 ? 1 : .4)) { bw = k; q = [g.x[i], g.z[i], g.x[j], g.z[j]] } }
    if (q) { const w = Math.hypot(q[2] - q[0], q[3] - q[1]), ux = (q[2] - q[0]) / w, uz = (q[3] - q[1]) / w, N = uz, M = -ux, big = b.s !== 10 && b.s !== 12 && b.H > 5 && w > 6, hw = big ? 1.6 : .8, h = Math.min(b.H - .2, big ? 3.6 : 2.5), x = (q[0] + q[2]) / 2 + N * .07, z = (q[1] + q[3]) / 2 + M * .07
      quad(x - ux * hw, z - uz * hw, x + ux * hw, z + uz * hw, base - .3, base + h, N, M, 0, big && b.s !== 13 ? 2 : 1, 0, 1, b.s === 13 || b.art === 10 ? L.door0 : b.s === 9 ? L.shop2 : L.door1, 1, 235, 230, 222); for (const e of [-1, 1]) quad(x + ux * hw * e - (e > 0 ? 0 : N * .07), z + uz * hw * e - (e > 0 ? 0 : M * .07), x + ux * hw * e - (e > 0 ? N * .07 : 0), z + uz * hw * e - (e > 0 ? M * .07 : 0), base - .3, base + h, ux * e, uz * e, 0, .1, 0, 1, L.blind, 0)
      doors.push((q[0] + q[2]) / 2 + x0, base, (q[1] + q[3]) / 2 + z0, N, M, b.s, b.seed, b.F, b.H, b.art) }
  }
  // Dach
  const rs = hash(b.seed * 17 + 3); let rl = ROOF0 + (b.s === 2 && rs < .12 ? 2 : old ? (rs < .52 ? 0 : rs < .8 ? 1 : 3) : b.s === 10 || b.s === 6 || b.s === 5 ? (rs < .62 ? 0 : 1) : b.s === 12 ? 1 : 3)
  const sh = 200 + 55 * hash(b.seed + 41), echt = b.rc ? rgb565(b.rc) : null; let tint: RGB = [sh, sh, sh], rk = 0
  if (echt) { [rl, tint] = dach(echt, b.mat >> 4, !b.roof.length); rk = 3 } else if (b.mat >> 4) rl = ROOF0 + ([0, 0, 3, 2, 3, 3, 3, 4, 1][b.mat >> 4] ?? 3)
  if (b.roof.length) {
    const R0 = b.rings
    for (const f of b.roof) {
      const n = f.length / 3; let ax = 0, ay = 0, az = 0
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, x1 = f[i * 3], z1 = f[i * 3 + 1], h1 = f[i * 3 + 2], x2 = f[j * 3], z2 = f[j * 3 + 1], h2 = f[j * 3 + 2]; ax += (h1 - h2) * (z1 + z2); ay += (z1 - z2) * (x1 + x2); az += (x1 - x2) * (h1 + h2) }
      const q = Math.hypot(ax, ay, az) || 1; ax /= q; ay /= q; az /= q; if (ay < 0) { ax = -ax; ay = -ay; az = -az }
      const flat = ay > .985, hl = Math.hypot(ax, az) || 1, ux = flat ? 1 : -az / hl, uz = flat ? 0 : ax / hl, l = flat && (old || b.s <= 8) ? ROOF0 + 3 : rl, d = D(l, l === rl ? rk : 0), v0 = m.v, fl: number[] = []
      for (let i = 0; i < n; i++) { const x = f[i * 3], z = f[i * 3 + 1], h = f[i * 3 + 2]; fl.push(x, z); m.vert(x, y1 + h + .1, z, ax, ay, az, (x * ux + z * uz) / 2.5, flat ? z / 2.5 : h / Math.max(.2, Math.sqrt(1 - ay * ay)) / 2.5, ...d, ...tint) }
      const t = earcut(fl); for (let i = 0; i < t.length; i += 3) { const [A, B, C] = [t[i], t[i + 1], t[i + 2]]; if (tops) topTri(f[A * 3], f[A * 3 + 1], y1 + f[A * 3 + 2], f[B * 3], f[B * 3 + 1], y1 + f[B * 3 + 2], f[C * 3], f[C * 3 + 1], y1 + f[C * 3 + 2]); const s = (fl[B * 2] - fl[A * 2]) * (fl[C * 2 + 1] - fl[A * 2 + 1]) - (fl[B * 2 + 1] - fl[A * 2 + 1]) * (fl[C * 2] - fl[A * 2]); s < 0 ? m.i.push(v0 + A, v0 + B, v0 + C) : m.i.push(v0 + A, v0 + C, v0 + B) }
      // Giebelwände
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, x1 = f[i * 3], z1 = f[i * 3 + 1], h1 = f[i * 3 + 2], x2 = f[j * 3], z2 = f[j * 3 + 1], h2 = f[j * 3 + 2]
        if (h1 < .12 && h2 < .12) continue
        out: for (const g of R0) for (let e = 0; e < g.x.length; e++) {
          const k = (e + 1) % g.x.length, dx = g.x[k] - g.x[e], dz = g.z[k] - g.z[e], w = Math.hypot(dx, dz) || 1e-6, nx = dz / w, nz = -dx / w
          const d1 = Math.abs((x1 - g.x[e]) * nx + (z1 - g.z[e]) * nz), d2 = Math.abs((x2 - g.x[e]) * nx + (z2 - g.z[e]) * nz); if (d1 > .09 || d2 > .09) continue
          const t1 = ((x1 - g.x[e]) * dx + (z1 - g.z[e]) * dz) / w, t2 = ((x2 - g.x[e]) * dx + (z2 - g.z[e]) * dz) / w; if (Math.min(t1, t2) < -.15 || Math.max(t1, t2) > w + .15 || Math.abs(t1 - t2) < .1) continue
          const [xa, za, ha, ta, xb, zb, hb, tb] = t1 < t2 ? [x1, z1, h1, t1, x2, z2, h2, t2] : [x2, z2, h2, t2, x1, z1, h1, t1], dd = D(L.blind)
          const v = m.vert(xa, y1 - .02, za, nx, 0, nz, ta / 3, y1 / 4, ...dd, cr, cg, cb); m.vert(xb, y1 - .02, zb, nx, 0, nz, tb / 3, y1 / 4, ...dd, cr, cg, cb); m.vert(xb, y1 + hb + .1, zb, nx, 0, nz, tb / 3, (y1 + hb) / 4, ...dd, cr, cg, cb); m.vert(xa, y1 + ha + .1, za, nx, 0, nz, ta / 3, (y1 + ha) / 4, ...dd, cr, cg, cb); m.i.push(v, v + 2, v + 1, v, v + 3, v + 2); break out
        }
      }
    }
  } else {
    const P: number[] = [], ho: number[] = []; b.rings.forEach((g, i) => { if (i) ho.push(P.length / 2); g.x.forEach((x, k) => P.push(x, g.z[k])) })
    const lip = b.s === 12 || b.s === 15 ? 0 : .35, v0 = m.v, d = D(b.s === 15 ? L.green : b.s === 12 ? ROOF0 + 3 : echt ? rl : ROOF0 + 4, b.s === 15 ? 0 : rk); for (let i = 0; i < P.length; i += 2) m.vert(P[i], y1 - lip, P[i + 1], 0, 1, 0, P[i] / 4, P[i + 1] / 4, ...d, ...tint)
    const t = earcut(P, ho); for (let i = 0; i < t.length; i += 3) { const [A, B, C] = [t[i], t[i + 1], t[i + 2]]; if (tops && b.mn < 2.6) topTri(P[A * 2], P[A * 2 + 1], y1 - lip, P[B * 2], P[B * 2 + 1], y1 - lip, P[C * 2], P[C * 2 + 1], y1 - lip); const s = (P[B * 2] - P[A * 2]) * (P[C * 2 + 1] - P[A * 2 + 1]) - (P[B * 2 + 1] - P[A * 2 + 1]) * (P[C * 2] - P[A * 2]); s < 0 ? m.i.push(v0 + A, v0 + B, v0 + C) : m.i.push(v0 + A, v0 + C, v0 + B) }
    if (lip && lod === 0) for (const g of b.rings) for (let i = 0; i < g.x.length; i++) { const j = (i + 1) % g.x.length, w = Math.hypot(g.x[j] - g.x[i], g.z[j] - g.z[i]) || 1; quad(g.x[j], g.z[j], g.x[i], g.z[i], y1 - lip, y1, -(g.z[j] - g.z[i]) / w, (g.x[j] - g.x[i]) / w, 0, w / 3, 0, .1, L.blind, 0) }
    // Flachdächer sind nicht leer: Ausstieg, Klimageräte, Lüfter und in New York die hölzernen Wassertanks
    if (lod <= 1 && t.length && b.F >= 3 && b.mn < 2.6 && b.s !== 13 && b.s !== 15 && b.s !== 12) dachbauten(m, b, P, t, y1 - lip, lod, D)
    // Frei schwebende Dachteile (Kolonnaden, Flugdächer) bekommen Säulen
    if (b.mn > 2.6 && b.H - b.mn < 4.5 && lod === 0) for (let i = 0; i < P.length; i += 2) { const j = (i + 2) % P.length, ex = P[j] - P[i], ez = P[j + 1] - P[i + 1], l = Math.hypot(ex, ez); if (l < 2.5) continue; const n = Math.max(1, Math.round(l / 5)), dx = ex / l * .28, dz = ez / l * .28; for (let k = 0; k < n; k++) { const f = (k + .5) / n, X = P[i] + ex * f - dz * 1.6, Z = P[i + 1] + ez * f + dx * 1.6; for (const [a, c] of [[dx, dz], [-dz, dx], [-dx, -dz], [dz, -dx]]) quad(X - a - c, Z - c + a, X + a - c, Z + c + a, b.y0 - .4, yb, -c / .28, a / .28, 0, .3, 0, b.mn / 4, L.blind, 0) } }
    if (b.mn > .5) { const v1 = m.v, dd = D(L.blind); for (let i = 0; i < P.length; i += 2) m.vert(P[i], yb, P[i + 1], 0, -1, 0, P[i] / 4, P[i + 1] / 4, ...dd, cr, cg, cb); for (let i = 0; i < t.length; i += 3) { const [A, B, C] = [t[i], t[i + 1], t[i + 2]]; const s = (P[B * 2] - P[A * 2]) * (P[C * 2 + 1] - P[A * 2 + 1]) - (P[B * 2 + 1] - P[A * 2 + 1]) * (P[C * 2] - P[A * 2]); s > 0 ? m.i.push(v1 + A, v1 + B, v1 + C) : m.i.push(v1 + A, v1 + C, v1 + B) } }
  }
  if (lod === 0 && b.roof.length && b.F >= 3) {
    const box = (x: number, z: number, y: number, Y: number, dx: number, dz: number, a: number, c: number, l: number, R: number, G: number, B: number, front = -1) => {
      const nx = dz, nz = -dx, c4 = [[-a, -c], [a, -c], [a, c], [-a, c]].map(([p, q]) => [x + dx * p - nx * q, z + dz * p - nz * q])
      const ns = [[nx, nz], [dx, dz], [-nx, -nz], [-dx, -dz]]
      for (let k = 0; k < 4; k++) { const A = c4[k], B2 = c4[(k + 1) % 4]; if (k === 0 && front >= 0) quad(A[0], A[1], B2[0], B2[1], y, Y, ns[k][0], ns[k][1], .12, .88, .16, .78, front, 1, 235, 230, 215); else quad(A[0], A[1], B2[0], B2[1], y, Y, ns[k][0], ns[k][1], 0, k & 1 ? c / 1.5 : a / 1.5, 0, (Y - y) / 4, l, 0, R, G, B) }
      const d = D(ROOF0 + 3), v = m.vert(c4[0][0], Y, c4[0][1], 0, 1, 0, 0, 0, ...d); for (let k = 1; k < 4; k++) m.vert(c4[k][0], Y, c4[k][1], 0, 1, 0, k & 1, k >> 1, ...d); m.i.push(v, v + 1, v + 2, v, v + 2, v + 3)
    }
    for (const g of b.rings) for (let i = 0; i < g.x.length; i++) {
      const j = (i + 1) % g.x.length, dx = (g.x[j] - g.x[i]), dz = (g.z[j] - g.z[i]), w = Math.hypot(dx, dz) || 1, ux = dx / w, uz = dz / w, nx = uz, nz = -ux
      if (g.f[i] >= 2 && w > 7) { const klein = !WIEN && (eis || /zuerich/.test(ordner)); if (klein && hash(b.seed * 3 + i) < .55) continue; for (const t of !klein && w > 14 ? [.3, .7] : [.5]) klein ? box(g.x[i] + dx * t - nx * .9, g.z[i] + dz * t - nz * .9, y1 + .6, y1 + 3.6 + hash(b.seed + i) * .9, ux, uz, .55, .42, L.blind, 222, 216, 204) : box(g.x[i] + dx * t - nx * .55, g.z[i] + dz * t - nz * .55, y1 + 1.5, y1 + 6.6 + hash(b.seed + i) * 1.2, ux, uz, 1.0, .32, L.blind, 168, 120, 96) }
      else if (g.f[i] === 0 && w > 9 && old && hash(b.seed + 7) < .55) { const nb = Math.round(w / st[5]), nd = Math.max(1, Math.floor(nb / 2)); for (let k = 0; k < nd; k++) { const t = (k * 2 + 1 + (nb % 2 ? .5 : 0)) / nb; if (t > .08 && t < .92) box(g.x[i] + dx * t - nx * 2.15, g.z[i] + dz * t - nz * 2.15, y1 + .7, y1 + 2.75, ux, uz, .72, 1.1, L.blind, 120, 116, 112, L.bied_u) } }
    }
  }
}
// ---------- Boden
function clipAxis(p: number[], ax: number, v: number, keepLess: boolean) {
  const o: number[] = [], n = p.length / 2
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = p[i * 2 + ax], b = p[j * 2 + ax], ia = keepLess ? a <= v : a >= v, ib = keepLess ? b <= v : b >= v; if (ia) o.push(p[i * 2], p[i * 2 + 1]); if (ia !== ib) { const t = (v - a) / (b - a); o.push(p[i * 2] + (p[j * 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[j * 2 + 1] - p[i * 2 + 1]) * t) } }
  return o
}
function clipDiag(p: number[], x: number, z: number, upper: boolean) {
  const o: number[] = [], n = p.length / 2, s = upper ? 1 : -1
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = s * ((p[i * 2] - x) - (p[i * 2 + 1] - z)), b = s * ((p[j * 2] - x) - (p[j * 2 + 1] - z)); if (a >= 0) o.push(p[i * 2], p[i * 2 + 1]); if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); o.push(p[i * 2] + (p[j * 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[j * 2 + 1] - p[i * 2 + 1]) * t) } }
  return o
}
const area = (p: number[]) => { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1] } return a / 2 }
const lift = (l: number) => l === Surf.Asphalt || l === Surf.Setts ? 0 : l === Surf.Water ? -1.1 : l === Surf.Ballast ? .02 : l === Surf.Eis ? -.25 : CURB
function nrm(x: number, z: number): RGB { const e = 6, a = hAt(x - e, z) - hAt(x + e, z), b = hAt(x, z - e) - hAt(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l] }
function drape(m: Mesh, tri: number[], x0: number, z0: number, y: number, layer: number, cell = GRID) {
  let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity
  for (let i = 0; i < 6; i += 2) { xa = Math.min(xa, tri[i]); xb = Math.max(xb, tri[i]); za = Math.min(za, tri[i + 1]); zb = Math.max(zb, tri[i + 1]) }
  for (let gx = Math.floor(xa / cell); gx * cell < xb; gx++) {
    let c = clipAxis(clipAxis(tri, 0, gx * cell, false), 0, (gx + 1) * cell, true); if (c.length < 6) continue
    for (let gz = Math.floor(za / cell); gz * cell < zb; gz++) {
      const q = clipAxis(clipAxis(c, 1, gz * cell, false), 1, (gz + 1) * cell, true); if (q.length < 6) continue
      for (const up of [true, false]) {
        const r = clipDiag(q, gx * cell, gz * cell, up); if (r.length < 6 || Math.abs(area(r)) < 1e-3) continue
        const v = m.v, n = r.length / 2; for (let i = 0; i < n; i++) { const X = r[i * 2] + x0, Z = r[i * 2 + 1] + z0; const N = nrm(X, Z); m.vert(r[i * 2], layer === Surf.Water ? spiegel(hAt, X, Z) : hAt(X, Z) + y, r[i * 2 + 1], ...(MEER && layer === Surf.Water ? [0, 1, 0] as RGB : N), X, Z, layer) }
        const cw = area(r) < 0; for (let i = 1; i + 1 < n; i++) cw ? m.i.push(v, v + i, v + i + 1) : m.i.push(v, v + i + 1, v + i)
      }
    }
  }
}
/** Trägt ein Dachdreieck (x, z, Höhe) ins Höhenraster ein */
let tops: Uint16Array | null = null
function topTri(ax: number, az: number, ay: number, bx: number, bz: number, by: number, cx: number, cz: number, cy: number) {
  const S = tops!, k = (bx - ax) * (cz - az) - (bz - az) * (cx - ax); if (Math.abs(k) < 1e-6) return
  const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) + TM) / 2)), j1 = Math.min(TN - 1, Math.floor((Math.max(az, bz, cz) + TM) / 2)), i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) + TM) / 2)), i1 = Math.min(TN - 1, Math.floor((Math.max(ax, bx, cx) + TM) / 2))
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i * 2 + 1 - TM, z = j * 2 + 1 - TM, u = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / k, v = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / k; if (u < -.001 || v < -.001 || u + v > 1.001) continue; const y = Math.max(1, Math.min(65535, Math.round((ay + (by - ay) * u + (cy - ay) * v - 100) / HS))), o = j * TN + i; if (y > S[o]) S[o] = y }
}
function raster(s: Uint8Array, t: number[], l: number) {
  const [x1, y1, x2, y2, x3, y3] = t, a = Math.max(0, Math.floor(Math.min(y1, y2, y3))), b = Math.min(CH - 1, Math.ceil(Math.max(y1, y2, y3)))
  for (let y = a; y <= b; y++) { const c = y + .5; let lo = 1e9, hi = -1e9; const e = (ax: number, ay: number, bx: number, by: number) => { if ((ay <= c) !== (by <= c)) { const x = ax + (c - ay) / (by - ay) * (bx - ax); if (x < lo) lo = x; if (x > hi) hi = x } }; e(x1, y1, x2, y2); e(x2, y2, x3, y3); e(x3, y3, x1, y1); for (let x = Math.max(0, Math.ceil(lo - .5)); x < Math.min(CH, hi - .5 + .001); x++) s[y * CH + x] = l }
}
function ribbon(m: Mesh, xs: number[], zs: number[], off: number, w: number, x0: number, z0: number, y: number, s0: number, s1: number, c: RGB, k = 0) {
  let s = 0
  for (let i = 0; i + 1 < xs.length; i++) {
    const dx = xs[i + 1] - xs[i], dz = zs[i + 1] - zs[i], l = Math.hypot(dx, dz); if (l < 1e-4) continue
    const a = Math.max(0, s0 - s), b = Math.min(l, s1 - s); s += l; if (b <= a) continue
    const nx = -dz / l, nz = dx / l, st = Math.max(1, Math.ceil((b - a) / 5)); let pv = -1
    for (let q = 0; q <= st; q++) { const t = (a + (b - a) * q / st) / l, X = xs[i] + dx * t, Z = zs[i] + dz * t, p = [X + nx * (off - w / 2), Z + nz * (off - w / 2), X + nx * (off + w / 2), Z + nz * (off + w / 2)], v = m.vert(p[0], hAt(p[0] + x0, p[1] + z0) + y, p[1], 0, 1, 0, 0, t * l, k, 0, 0, 0, ...c); m.vert(p[2], hAt(p[2] + x0, p[3] + z0) + y, p[3], 0, 1, 0, 1, t * l, k, 0, 0, 0, ...c); if (pv >= 0) m.i.push(pv, pv + 1, v, pv + 1, v + 1, v); pv = v }
  }
}
/** Häuser aus den Karten, die in einem eigens gebauten Wahrzeichen stecken: Mitte des umschließenden Rechtecks */
const FREMD = [[-4459.1, 2589.6], [-643.9, 400.7], [-360.2, 294.2], [-351.4, 334], [-341.5, 338.6], [-1058.1, -247], [-201, -23.4]]
function fremd(r: Ring, x0: number, z0: number) { const m = (a: number[]) => (Math.min(...a) + Math.max(...a)) / 2, x = m(r.x) + x0, z = m(r.z) + z0; return FREMD.some(f => Math.abs(f[0] - x) < .6 && Math.abs(f[1] - z) < .6) }
/** Reiseziele: Häuser, an deren Stelle ein eigenes Modell steht (x, z, Radius) */
let eis = false
let fort: [number, number, number][] = []
/** Flugplätze: entlang dieser Strecken [x, z, x, z, Abstand] wächst kein Baum */
let frei: number[][] = [], nah: number[][] = []
const kahl = (x: number, z: number) => { for (const s of nah) { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z) < s[4]) return true } return false }
function weg(r: Ring, x0: number, z0: number) { const m = (a: number[]) => (Math.min(...a) + Math.max(...a)) / 2, x = m(r.x) + x0, z = m(r.z) + z0; return fort.some(f => Math.hypot(f[0] - x, f[1] - z) < f[2]) }
function build(cx: number, cz: number, lod: number, dv: DataView): [ChunkOut, Transferable[]] {
  const t0 = performance.now(), x0 = cx * CH, z0 = cz * CH, r = new Rd(dv, x0, z0), wall = new Mesh(), edges: number[] = [], shops: number[] = [], doors: number[] = [], fac: number[] = []
  tops = lod === 0 || lod === 3 ? new Uint16Array(TN * TN) : null
  for (let n = r.u16(); n > 0; n--) { const b = readBld(r); if (WIEN && b.H > 100 && cx === 8 && cz === -3) continue; /* Praterturm: steht als bewegtes Fahrgeschäft da */ if (WIEN ? fremd(b.rings[0], x0, z0) : fort.length && weg(b.rings[0], x0, z0)) continue; if (lod !== 2 || b.H > 7) building(wall, b, lod, x0, z0, edges, shops, doors, fac) }
  const out: ChunkOut = { cx, cz, lod, ms: 0 }, tr: Transferable[] = []
  const put = (k: 'wall' | 'ground' | 'mark' | 'rail' | 'water', m: Mesh) => { if (m.i.length) { const o = m.out(); out[k] = o; for (const v of Object.values(o)) tr.push(v.buffer as ArrayBuffer) } }
  put('wall', wall); if (tops) { out.tops = tops; tr.push(tops.buffer as ArrayBuffer); tops = null }
  nah = frei.filter(s => Math.min(s[0], s[2]) - s[4] < x0 + CH && Math.max(s[0], s[2]) + s[4] > x0 && Math.min(s[1], s[3]) - s[4] < z0 + CH && Math.max(s[1], s[3]) + s[4] > z0)
  /** Ferne Bäume aus Baumkataster und Waldflächen */
  const far = (r: Rd, surf: Uint8Array) => {
    const T: number[] = []; for (let n = r.u16(); n > 0; n--) { const t = r.u8(), x = r.px() + x0, z = r.px() + z0; r.u8(); const v = r.u8(); if (t === 1 && !kahl(x, z)) T.push(x, hAt(x, z), z, v) }
    for (let j = 0; j < CH; j += 9) for (let i = 0; i < CH; i += 9) if (surf[j * CH + i] === Surf.Forest) { const h = (cx * 73856093) ^ (cz * 19349663) ^ (i * 83492791) ^ (j * 2654435), x = x0 + i + hash(h) * 9, z = z0 + j + hash(h + 1) * 9; if (!kahl(x, z)) T.push(x, hAt(x, z), z, 128 + hash(h + 4) * 127) }
    if (T.length) { out.trees = new Float32Array(T); tr.push(out.trees.buffer as ArrayBuffer) }
  }
  if (lod === 0 || lod === 3) {
    const full = lod === 0, cell = full ? GRID : 32, g = new Mesh(), wa = new Mesh(), mk = new Mesh(), rl = new Mesh(), surf = new Uint8Array(CH * CH).fill(Surf.Side), props: number[] = [], zeb: number[] = []
    for (let n = r.u16(); n > 0; n--) {
      const l0 = r.u8(), l = eis && l0 === Surf.Water ? Surf.Eis : l0, nr = r.u8(), P: number[] = [], ho: number[] = [], R: Ring[] = []
      for (let i = 0; i < nr; i++) { const q = r.ring(); R.push(q); if (i) ho.push(P.length / 2); q.x.forEach((x, k) => P.push(x, q.z[k])) }
      const t = earcut(P, ho), y = lift(l)
      for (let i = 0; i < t.length; i += 3) { const T = [P[t[i] * 2], P[t[i] * 2 + 1], P[t[i + 1] * 2], P[t[i + 1] * 2 + 1], P[t[i + 2] * 2], P[t[i + 2] * 2 + 1]]; raster(surf, T, l); drape(l === Surf.Water ? wa : g, T, x0, z0, y, l, cell) }
      if (full && (l <= 1 || l === Surf.Water || l === Surf.Eis)) for (const q of R) for (let i = 0, k = q.x.length; i < k; i++) {
        const j = (i + 1) % k, ax = q.x[i], az = q.z[i], bx = q.x[j], bz = q.z[j], on = (a: number, b: number) => (a < .03 && b < .03) || (a > CH - .03 && b > CH - .03); if (on(ax, bx) || on(az, bz)) continue
        const w = Math.hypot(bx - ax, bz - az); if (w < .02) continue; const st = Math.ceil(w / 6), nx = -(bz - az) / w, nz = (bx - ax) / w, lo = y - .02, hi = CURB, L2 = l === 7 && FLUSS ? Surf.Slabs : l === 7 || l === 16 ? Surf.Side : Surf.Slabs; let pv = -1
        // Außenring gegen UZS (y nach Süden): Normale zeigt zur Fahrbahn
        for (let s = 0; s <= st; s++) { const f = s / st, X = ax + (bx - ax) * f, Z = az + (bz - az) * f, h = hAt(X + x0, Z + z0), kai = (MEER || FLUSS) && l === Surf.Water, yu = kai ? spiegel(hAt, X + x0, Z + z0) - .3 : h + lo, v = g.vert(X, yu, Z, nx, .2, nz, f * w, 0, L2); g.vert(X, h + hi, Z, nx, .2, nz, f * w, kai ? Math.max(.3, h + hi - yu) : .3, L2); g.vert(X - nx * .16, h + hi + .004, Z - nz * .16, 0, 1, 0, f * w, .5, L2); if (pv >= 0) for (const o of [0, 1]) g.i.push(pv + o, pv + o + 1, v + o, pv + o + 1, v + o + 1, v + o); pv = v }
      }
    }
    for (let n = r.u16(); n > 0; n--) {
      const t = r.u8(), w = r.u8() / 10, q = r.ring(), W: RGB = [226, 226, 220]; let len = 0; for (let i = 0; i + 1 < q.x.length; i++) len += Math.hypot(q.x[i + 1] - q.x[i], q.z[i + 1] - q.z[i])
      if (t === 1) { const dx = q.x[1] - q.x[0], dz = q.z[1] - q.z[0], l = Math.hypot(dx, dz) || 1; zeb.push((q.x[0]) + x0, (q.z[0]) + z0, dx / l, dz / l, w); for (let o = -w / 2 + .5; o < w / 2 - .2; o += 1) ribbon(mk, [q.x[0] - dx / l * 1.6, q.x[0] + dx / l * 1.6], [q.z[0] - dz / l * 1.6, q.z[0] + dz / l * 1.6], o, .5, x0, z0, .018, 0, 9, W) }
      else if (t === 5 || t === 6) ribbon(mk, q.x, q.z, 0, full ? w : Math.max(w, .5), x0, z0, CURB + (t === 5 ? .012 : .02), 0, 1e9, t === 5 ? [236, 186, 40] : [238, 238, 234])
      else if (!full) continue
      else if (t === 2 || t === 3) ribbon(mk, q.x, q.z, 0, w, x0, z0, .017, 0, 1e9, W)
      else for (let s = 3; s < len - 3; s += 9) ribbon(mk, q.x, q.z, 0, w, x0, z0, .017, s, s + 3, W)
    }
    for (let n = r.u16(); n > 0; n--) { const q = r.ring(); if (full) for (const o of [-.7175, .7175]) { ribbon(rl, q.x, q.z, o, .07, x0, z0, .024, 0, 1e9, [150, 150, 155], 1); ribbon(mk, q.x, q.z, o + .055, .045, x0, z0, .02, 0, 1e9, [18, 18, 18]) } }
    out.decks = []
    for (let n = r.u16(); n > 0; n--) { const c = r.u8(), w = r.u8() / 10, k = r.u16(), p = new Float32Array(k * 3); for (let i = 0; i < k; i++) { p[i * 3] = r.px() + x0; p[i * 3 + 2] = r.px() + z0; p[i * 3 + 1] = r.u16() / HY + 100 } if (WIEN && Math.abs(p[0] + 975.6) < .5 && Math.abs(p[2] - 29.6) < .5) continue; /* Rampe vor dem Parlament: liefe mitten durch die Säulen */ out.decks.push({ c, w, p }); deck(g, p, w, c, x0, z0) }
    if (!full) { put('ground', g); put('water', wa); put('mark', mk); far(r, surf); out.ms = performance.now() - t0; return [out, tr] }
    for (let n = r.u16(); n > 0; n--) { const t = r.u8(), x = r.px() + x0, z = r.px() + z0, a = r.u8() / 256 * 6.28318, v = r.u8(), s = surf[Math.min(CH - 1, Math.max(0, Math.floor(z - z0))) * CH + Math.min(CH - 1, Math.max(0, Math.floor(x - x0)))]; if ((s === Surf.Water || s === Surf.Eis) && t !== 14 || t === 1 && kahl(x, z)) continue; props.push(t, x, hAt(x, z) + (t === 14 || s <= 1 ? 0 : CURB), z, a, v) }
    // Wald- und Weinbergstreuung
    for (let j = 0; j < CH; j += 7) for (let i = 0; i < CH; i += 7) { const h = (cx * 73856093) ^ (cz * 19349663) ^ (i * 83492791) ^ (j * 2654435); const x = Math.min(CH - 1, i + hash(h) * 7), z = Math.min(CH - 1, j + hash(h + 1) * 7), s = surf[Math.floor(z) * CH + Math.floor(x)]; if (s === Surf.Forest && hash(h + 2) < .85 && !kahl(x + x0, z + z0)) props.push(1, x + x0, hAt(x + x0, z + z0), z + z0, hash(h + 3) * 6.28, 128 + hash(h + 4) * 127) }
    for (let j = 0; j < CH; j += 2.4) for (let i = 0; i < CH; i += 1.6) { if (surf[Math.floor(j) * CH + Math.floor(i)] === Surf.Vine) props.push(19, i + x0, hAt(i + x0, j + z0), j + z0, 0, 0) }
    put('ground', g); put('water', wa); put('mark', mk); put('rail', rl)
    out.surf = surf; out.props = new Float32Array(props); out.edges = new Float32Array(edges); out.shops = new Float32Array(shops); out.doors = new Float32Array(doors); tr.push(out.doors.buffer as ArrayBuffer); out.fac = new Float32Array(fac); tr.push(out.fac.buffer as ArrayBuffer); out.zebra = new Float32Array(zeb); tr.push(out.zebra.buffer as ArrayBuffer, surf.buffer, out.props.buffer as ArrayBuffer, out.edges.buffer as ArrayBuffer, out.shops.buffer as ArrayBuffer); for (const d of out.decks) tr.push(d.p.buffer as ArrayBuffer)
  }
  else if (lod === 1) {
    // Ferne Bäume: nur Waldflächen rastern, Rest überlesen
    const surf = new Uint8Array(CH * CH)
    for (let n = r.u16(); n > 0; n--) { const l = r.u8(), nr = r.u8(), P: number[] = [], ho: number[] = []; for (let i = 0; i < nr; i++) { const q = r.ring(); if (i) ho.push(P.length / 2); if (l === Surf.Forest) q.x.forEach((x, k) => P.push(x, q.z[k])) } if (l === Surf.Forest) { const t = earcut(P, ho); for (let i = 0; i < t.length; i += 3) raster(surf, [P[t[i] * 2], P[t[i] * 2 + 1], P[t[i + 1] * 2], P[t[i + 1] * 2 + 1], P[t[i + 2] * 2], P[t[i + 2] * 2 + 1]], Surf.Forest) } }
    for (let n = r.u16(); n > 0; n--) { r.u8(); r.u8(); r.ring() } for (let n = r.u16(); n > 0; n--) r.ring()
    for (let n = r.u16(); n > 0; n--) { r.u8(); r.u8(); const k = r.u16(); for (let i = 0; i < k; i++) { r.px(); r.px(); r.u16() } }
    far(r, surf)
  }
  out.ms = performance.now() - t0; return [out, tr]
}
function deck(g: Mesh, p: Float32Array, w: number, c: number, x0: number, z0: number) {
  const n = p.length / 3, walk = c <= 7 ? 2 : 0, hw = w / 2, layer = c === 9 || c === 11 && w > 3 ? Surf.Ballast : c <= 8 ? Surf.Asphalt : Surf.Slabs
  // Profil: [Versatz, Höhe, Layer]
  const P: [number, number, number, number, number][] = [[-hw - walk, -1, -1, 0, Surf.Side], ...(walk ? [[-hw - walk, 0, 0, 1, Surf.Side], [-hw, 0, 1, 0, Surf.Slabs]] as any : []), [-hw, 1, 0, 1, layer], ...(walk ? [[hw, 1, -1, 0, Surf.Slabs], [hw, 0, 0, 1, Surf.Side]] as any : []), [hw + walk, 0, 1, 0, Surf.Side], [hw + walk, -1, 0, -1, Surf.Side]]
  const Y = (k: number) => k === 0 ? CURB : k === 1 ? 0 : -.9, sec: number[][] = []
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 3] - p[a * 3], dz = p[b * 3 + 2] - p[a * 3 + 2], l = Math.hypot(dx, dz) || 1; sec.push([-dz / l, dx / l]) }
  let s = 0
  for (let i = 0; i + 1 < n; i++) {
    const l = Math.hypot(p[i * 3 + 3] - p[i * 3], p[i * 3 + 5] - p[i * 3 + 2])
    for (let k = 0; k < P.length; k++) {
      const A = P[k], B = P[(k + 1) % P.length], lay = A[4], vs = [[i, A], [i, B], [i + 1, A], [i + 1, B]] as [number, typeof A][], v = g.v
      for (const [q, S] of vs) { const X = p[q * 3] + sec[q][0] * S[0], Z = p[q * 3 + 2] + sec[q][1] * S[0], nx = sec[q][0] * A[2], nz = sec[q][1] * A[2], top = A[3] === 1; g.vert(X - x0, p[q * 3 + 1] + Y(S[1]), Z - z0, nx, A[3], nz, top ? X : (q === i ? s : s + l), top ? Z : S[1] * .5, lay) }
      g.i.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
    }
    if (w > 2) for (const sd of [-1, 1]) for (const [y0, y1, t] of [[1.02, 1.1, .05], [.55, .58, .02], [CURB, .2, .04]]) { const o = sd * (hw + walk - .1), v = g.v; for (const [q, y] of [[i, y0], [i + 1, y0], [i + 1, y1], [i, y1]]) g.vert(p[q * 3] + sec[q][0] * o - x0, p[q * 3 + 1] + y, p[q * 3 + 2] + sec[q][1] * o - z0, sec[q][0] * sd, 0, sec[q][1] * sd, 0, 0, Surf.Ballast, 1); g.i.push(v, v + 1, v + 2, v, v + 2, v + 3, v, v + 2, v + 1, v, v + 3, v + 2) }
    // Pfeiler
    if (Math.floor((s + l) / 34) > Math.floor(s / 34) && w > 3.5) { const x = p[i * 3], z = p[i * 3 + 2], h = hAt(x, z), top = p[i * 3 + 1] - .8; if (top - h > 2.6 && !(MEER && h < 121.5 && top - h > 15)) { const [nx, nz] = sec[i], a = hw * .8, b = .7, C = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + nx * u - nz * v, z + nz * u + nx * v]); for (let k = 0; k < 4; k++) { const A = C[k], B = C[(k + 1) % 4], w2 = Math.hypot(B[0] - A[0], B[1] - A[1]), nX = (B[1] - A[1]) / w2, nZ = -(B[0] - A[0]) / w2, v = g.vert(A[0] - x0, h - 2.5, A[1] - z0, nX, 0, nZ, 0, 0, Surf.Side); g.vert(B[0] - x0, h - 2.5, B[1] - z0, nX, 0, nZ, w2, 0, Surf.Side); g.vert(B[0] - x0, top, B[1] - z0, nX, 0, nZ, w2, top - h, Surf.Side); g.vert(A[0] - x0, top, A[1] - z0, nX, 0, nZ, 0, top - h, Surf.Side); g.i.push(v, v + 2, v + 1, v, v + 3, v + 2) } } }
    s += l
  }
}
self.onmessage = async (e: MessageEvent) => {
  const m = e.data
  if (m.t === 'init') { base = m.base; ordner = m.ordner; fort = m.fort ?? []; frei = m.frei ?? []; eis = !!m.eis; index = m.regions; paket = !!m.paket; setFormat(m.format); return }
  const k = `${Math.floor((m.cx - CX0) / 8)}_${Math.floor((m.cz - CZ0) / 8)}`
  try { const dv = (await region(k)).get(m.cx + ',' + m.cz); if (!dv) throw new Error('kein Chunk ' + m.cx + ',' + m.cz); H = m.h; hx = m.cx * CH / GRID - HM; hz = m.cz * CH / GRID - HM; const [o, tr] = build(m.cx, m.cz, m.lod, new DataView(dv.buffer, dv.byteOffset, dv.byteLength)); (self as any).postMessage(o, tr) }
  catch (err) { (self as any).postMessage({ err: String(err), cx: m.cx, cz: m.cz, lod: m.lod }) }
}
