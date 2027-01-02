import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CLIP, CUT, lit } from '../render/materials'
import { L, type ChunkOut } from './format'
import { WELT } from '../reise/ziel'
/** Bauweise der Stadt: eiserne Balkone in Paris, Feuerleitern in New York, Vorgartengitter und Säulenportale in London */
const PARIS = WELT.id === 'paris', NY = WELT.id === 'newyork', LON = WELT.id === 'london', SUED = WELT.id === 'riviera'
/** Plastische Fassadenteile nahe der Kamera: Fensterbänke, Verdachungen, Balkone, Markisen, Fallrohre …
 *  Der Worker liefert je Wandstück nur einen kurzen Datensatz (FR Werte); hier wird daraus bei Annäherung echte Geometrie als Instanzen. */
export const FR = 13 // ax, y, az, bx, bz, Höhe, nx, nz, Achsen, Zeilen, Layer, Zahl, Art (0 Straße, 1 Hof, 2 Fallrohr, 3 Erdgeschoß)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
type G = THREE.BufferGeometry
const W = 0xd8d2c4, ST = 0xbdb6a6, IR = 0x1b1d1f, ZN = 0x8d9294
const tint = (g: G, c: number) => { const C = new THREE.Color(c); g = g.index ? g.toNonIndexed() : g; const m = g.getAttribute('position').count, b = new Float32Array(m * 3); for (let i = 0; i < m; i++) b.set([C.r, C.g, C.b], i * 3); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(b, 3)); return g }
/** Quader von x0..x1, y0..y1, z0..z1 (z = aus der Wand heraus); die Rückseite an der Wand entfällt */
const bx = (x0: number, x1: number, y0: number, y1: number, z1: number, c = W, z0 = -.02) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); if (z0 < 0) { const I = Array.from(g.index!.array); g.setIndex(I.slice(0, 30)) } return tint(g, c) }
/** Profil [z, y] entlang x gezogen, mit Stirnseiten */
const mold = (x0: number, x1: number, P: [number, number][], c = W) => { const p: number[] = [], q = (a: number[], b: number[], d: number[], e: number[]) => p.push(...a, ...b, ...d, ...a, ...d, ...e); for (let i = 0; i + 1 < P.length; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1]; q([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]) } for (const [x, s] of [[x0, -1], [x1, 1]]) for (let i = 1; i + 1 < P.length; i++) { const a = [x, P[0][1], P[0][0]], b = [x, P[i][1], P[i][0]], d = [x, P[i + 1][1], P[i + 1][0]]; s > 0 ? p.push(...a, ...b.map((v, j) => d[j]), ...b) : p.push(...a, ...b, ...d) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return tint(g, c) }
const cx = (c: number, w: number): [number, number] => [c - w / 2, c + w / 2]
const cyl = (r: number, h: number, x: number, y: number, z: number, c: number, s = 6) => tint(new THREE.CylinderGeometry(r, r, h, s).translate(x, y, z), c)
// Bausteine in Kachelmaßen der Fassadentextur (Meter), Ursprung links unten in der Fensterachse
const sill = (c: number, y: number, w: number, d = .15, cons = false) => { const [a, b] = cx(c, w + .08), o = [mold(a, b, [[0, y - .1], [d * .5, y - .09], [d * .62, y - .055], [d, y - .045], [d, y], [0, y + .012]])]; if (cons) for (const x of [a + .14, b - .14]) o.push(mold(x - .055, x + .055, [[0, y - .3], [.05, y - .28], [.1, y - .15], [d * .8, y - .1], [0, y - .1]])); return o }
const rahmen = (c: number, y: number, w: number, h: number, fw: number, d = .045) => [bx(c - w / 2 - fw, c - w / 2 - .02, y, y + h + fw, d), bx(c + w / 2 + .02, c + w / 2 + fw, y, y + h + fw, d), bx(c - w / 2 - fw, c + w / 2 + fw, y + h + .02, y + h + fw, d + .012)]
const hood = (c: number, y: number, w: number, d = .2) => { const [a, b] = cx(c, w); return [mold(a + .04, b - .04, [[0, y - .24], [.05, y - .23], [.07, y - .06], [d * .6, y - .02], [0, y]]), mold(a - .03, b + .03, [[0, y - .02], [d * .7, y], [d, y + .05], [d, y + .1], [d * .9, y + .115], [0, y + .15]]), ...[a + .1, b - .1].map(x => mold(x - .06, x + .06, [[0, y - .42], [.05, y - .4], [.13, y - .14], [d * .8, y - .02], [0, y - .02]]))] }
/** Giebelverdachung: Dreieck oder Segmentbogen */
const giebel = (c: number, y: number, w: number, hh: number, d: number, bogen: boolean) => { const n = bogen ? 10 : 2, f = (t: number) => bogen ? Math.sin(Math.acos(2 * t - 1)) * .9 + .1 : 1 - Math.abs(2 * t - 1), T = .085, p: number[] = [], q = (a: number[], b: number[], e: number[], g: number[]) => p.push(...a, ...b, ...e, ...a, ...e, ...g), X = (t: number) => c - w / 2 + t * w, Y = (t: number) => y + .1 + f(t) * (hh - .1)
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, x0 = X(a), x1 = X(b), y0 = Y(a), y1 = Y(b); q([x0, y0, d], [x1, y1, d], [x1, y1 + T, d], [x0, y0 + T, d]); q([x0, y0 + T, d], [x1, y1 + T, d], [x1, y1 + T, 0], [x0, y0 + T, 0]); q([x0, y0, 0], [x1, y1, 0], [x1, y1, d], [x0, y0, d]) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return [tint(g, W), ...hood(c, y - .02, w - .04, d * .9)] }
const kons = (n: number, w: number, y0: number, y1: number, d: number, bw = .11) => Array.from({ length: n }, (_, i) => mold((i + .5) * w / n - bw / 2, (i + .5) * w / n + bw / 2, [[0, y0], [d * .4, y0 + .03], [d * .75, y0 + (y1 - y0) * .6], [d, y1], [0, y1]]))
const band = (w: number, y0: number, y1: number, d: number) => [mold(0, w, [[0, y0], [d * .5, y0 + .01], [d * .6, y0 + (y1 - y0) * .5], [d, y0 + (y1 - y0) * .62], [d, y1 - .02], [0, y1]])]
/** Kachelbreite, Kachelhöhe, Teile */
const KIT: [number, number, number, () => G[]][] = [
  [L.rich_g, 2.7, 4.6, () => [...sill(1.35, 1.15, 1.5, .17, true), mold(1.23, 1.47, [[0, 3.42], [.1, 3.44], [.17, 3.95], [.12, 4.0], [0, 4.0]]), ...band(2.7, 4.27, 4.58, .17), ...band(2.7, .36, .5, .08)]],
  [L.rich_p0, 2.7, 4, () => [...rahmen(1.35, .82, 1.02, 2.15, .13), ...giebel(1.35, 3.07, 1.66, .5, .26, false), ...band(2.7, .7, .82, .15), ...[.45, 2.25].map(x => bx(x - .06, x + .06, .1, .7, .08)), ...band(2.7, 0, .1, .1)]],
  [L.rich_p1, 2.7, 4, () => [...rahmen(1.35, .82, 1.02, 2.15, .13), ...giebel(1.35, 3.07, 1.66, .44, .26, true), ...band(2.7, .7, .82, .15), ...[.45, 2.25].map(x => bx(x - .06, x + .06, .1, .7, .08)), ...band(2.7, 0, .1, .1)]],
  [L.rich_u, 2.7, 4, () => [...rahmen(1.35, .85, 1.05, 2.05, .17), ...hood(1.35, 3.14, 1.5, .22), ...sill(1.35, .85, 1.5, .17, true)]],
  [L.rich_t, 2.7, 4, () => [...rahmen(1.35, .6, 1, 1.6, .14), ...sill(1.35, .6, 1.35, .14), ...band(2.7, 2.62, 2.78, .1), ...[.17, .85, 1.85, 2.53].map(x => mold(x - .1, x + .1, [[0, 2.85], [.09, 2.87], [.13, 3.1], [.27, 3.42], [.27, 3.6], [0, 3.6]]))]],
  [L.plain_g, 2.7, 4.6, () => [...sill(1.35, 1.2, 1.4), ...rahmen(1.35, 1.2, 1.1, 2.2, .12), ...band(2.7, 4.32, 4.58, .13)]],
  [L.plain_u, 2.7, 4, () => [...rahmen(1.35, .9, 1.05, 2, .15), ...hood(1.35, 3.12, 1.35, .16), ...sill(1.35, .9, 1.35)]],
  [L.plain_t, 2.7, 4, () => [...rahmen(1.35, .8, 1.05, 1.75, .14), ...sill(1.35, .8, 1.3), ...kons(9, 2.7, 3.32, 3.56, .16)]],
  [L.bar_g, 3, 4.6, () => [...sill(1.5, 1.2, 1.5, .17, true), ...band(3, 4.22, 4.58, .16), ...Array.from({ length: 7 }, (_, i) => cyl(.011, 2.1, 1.05 + i * .15, 2.25, .06, IR, 4)), ...[1.5, 2.9].map(y => bx(.98, 2.02, y - .012, y + .012, .072, IR, .048))]],
  [L.bar_p, 3, 4, () => [...rahmen(1.5, .7, 1.15, 2.3, .17), ...giebel(1.5, 3.13, 1.72, .4, .25, true), ...sill(1.5, .7, 1.5, .16), ...[0, 3].map(x => mold(x - .2, x + .2, [[0, 3.5], [.13, 3.52], [.2, 3.7], [.2, 3.78], [0, 3.78]]))]],
  [L.bar_u, 3, 4, () => [...rahmen(1.5, .95, 1.1, 1.85, .16), ...sill(1.5, .95, 1.45, .16, true), ...[0, 3].map(x => mold(x - .2, x + .2, [[0, 3.5], [.13, 3.52], [.2, 3.7], [.2, 3.78], [0, 3.78]]))]],
  [L.bied_u, 2.7, 4, () => [...rahmen(1.35, .95, 1.05, 1.85, .11, .03), ...sill(1.35, .95, 1.25, .11)]],
  [L.jug_g, 2.8, 4.6, () => [...sill(1.4, 1, 1.7, .14), ...band(2.8, 4.32, 4.58, .12)]],
  [L.jug_u, 2.8, 4, () => [...sill(1.4, .85, 1.45, .14), ...[3.3, 3.5, 3.7].map(y => bx(0, 2.8, y, y + .035, .04))]],
  [L.post_u, 2.7, 3.1, () => [...sill(1.35, .9, 1.6, .1)]],
  [L.gem_u, 3.2, 3.1, () => [...sill(2.2, .9, 1.45, .1), ...sill(.75, 1.1, .8, .08)]],
  [L.house_u, 3.2, 3, () => [...sill(1.6, .85, 1.45, .12), ...[-1, 1].map(s => bx(1.6 + s * .95 - .28, 1.6 + s * .95 + .28, .84, 2.26, .05, 0x2c4a38))]],
  [L.off_u, 3, 3.6, () => [bx(0, 3, .82, .9, .1, 0x9a9d9f), bx(-.04, .04, 0, 3.6, .09, 0x8b8e90)]]
]
const rail = (w: number, d: number, y: number, c = IR, bars = .115) => { const o = [bx(-w / 2, w / 2, y + .96, y + 1.0, d, c, d - .045), ...[-1, 1].map(s => bx(s * w / 2 - .02, s * w / 2 + .02, y + .96, y + 1.0, d, c, 0)), bx(-w / 2, w / 2, y + .08, y + .1, d - .01, c, d - .03)], n = Math.round(w / bars), m = Math.round(d / bars); for (let i = 0; i <= n; i++) o.push(cyl(.008, .9, -w / 2 + i * w / n, y + .53, d - .02, c, 4)); for (const s of [-1, 1]) for (let i = 1; i < m; i++) o.push(cyl(.008, .9, s * w / 2, y + .53, i * d / m, c, 4)); return o }
const flowers = (w: number, y: number, z: number, c: number[]) => { const o = [bx(-w / 2, w / 2, y, y + .15, z + .16, 0x6d3f2a, z)]; for (let i = 0; i < 16; i++) { const r = (k: number) => { const t = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return t - Math.floor(t) }, X = (r(1) - .5) * w * .95, Y = y + .15 + r(2) * .13, Z = z + .04 + r(3) * .15; o.push(tint(new THREE.IcosahedronGeometry(.055 + r(4) * .035, 0).translate(X, Y - (Z > z + .13 ? .1 : 0), Z), i % 3 ? c[i % c.length] : 0x3c6a2a)) } return o }
const stab = (x0: number, y0: number, x1: number, y1: number, z: number, r = .012, c = IR) => { const l = Math.hypot(x1 - x0, y1 - y0); return tint(new THREE.BoxGeometry(l, r * 2, r * 2).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, z), c) }
/** Schmiedeeisernes Feld zwischen x0 und x1: Stäbe, Bogenornament und Handlauf */
const gitterwerk = (x0: number, x1: number, y: number, z: number, h = .92, n = 9) => { const o: G[] = [bx(x0, x1, y + h - .035, y + h, z, IR, z - .045), bx(x0, x1, y + .06, y + .085, z, IR, z - .025), bx(x0, x1, y + h * .76, y + h * .76 + .016, z - .006, IR, z - .02)], w = (x1 - x0) / n; for (let i = 0; i < n; i++) o.push(bx(x0 + (i + .5) * w - .009, x0 + (i + .5) * w + .009, y + .07, y + h - .03, z - .005, IR, z - .023)); for (let i = 0; i < 3; i++) { const c = x0 + (i + .5) * (x1 - x0) / 3; o.push(tint(new THREE.TorusGeometry((x1 - x0) / 9, .011, 4, 12).translate(c, y + h * .4, z - .014), IR)) } return o }
/** Freie Teile: Ursprung an der Wand, x mittig */
const EXTRA: Record<string, () => G[]> = {
  ...(PARIS || SUED ? { // durchlaufender Balkon (ein Feld je Fensterachse) und niedriges Gitter vor dem Fenster
    gitter: () => [mold(-.5, .5, [[0, -.16], [.42, -.13], [.6, -.06], [.64, .02], [.64, .07], [0, .07]], ST), ...[-.3, .3].map(x => mold(x - .035, x + .035, [[0, -.55], [.08, -.5], [.18, -.28], [.5, -.12], [0, -.12]], ST)), ...gitterwerk(-.5, .5, .07, .6, .9, 8)],
    fgitter: () => gitterwerk(-.58, .58, 0, .13, .42, 9) } : {}),
  ...(NY ? { // Feuertreppe je Geschoß, Klimagerät im Fenster, Baldachin vor dem Eingang
    feuer: () => [bx(-1.7, 1.7, .0, .035, 1.02, IR, .02), ...[-1, 1].map(s => bx(s * 1.69 - .018, s * 1.69 + .018, .0, 1.02, 1.0, IR, .97)), bx(-1.7, 1.7, .97, 1.0, 1.02, IR, .985), bx(-1.7, 1.7, .5, .52, 1.01, IR, .99), ...Array.from({ length: 22 }, (_, i) => bx(-1.66 + i * .158 - .007, -1.66 + i * .158 + .007, .03, .98, 1.008, IR, .992)), ...[-1, 1].flatMap(s => [bx(s * 1.69 - .01, s * 1.69 + .01, .97, 1.0, 1.0, IR, .02), bx(s * 1.69 - .01, s * 1.69 + .01, .5, .52, 1.0, IR, .02)]), ...[.5, .88].map(z => stab(-1.15, .02, 1.05, 3.02, z, .022)), ...Array.from({ length: 11 }, (_, i) => { const t = (i + .5) / 11; return bx(-1.15 + 2.2 * t - .09, -1.15 + 2.2 * t + .09, 3 * t, 3 * t + .018, .88, IR, .5) })],
    klima: () => [bx(-.3, .3, 0, .36, .36, 0xb9b8b0), ...Array.from({ length: 6 }, (_, i) => bx(-.27, .27, .05 + i * .05, .065 + i * .05, .372, 0x8a8a84, .35))],
    baldachin: () => { const o: G[] = [], n = 8, r = 1.05, p: number[] = []; for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, A = [Math.cos(a) * r, 2.55 + Math.sin(a) * .5], B = [Math.cos(b) * r, 2.55 + Math.sin(b) * .5]; p.push(A[0], A[1], 3.4, B[0], B[1], 3.4, B[0], B[1], 0, A[0], A[1], 3.4, B[0], B[1], 0, A[0], A[1], 0, B[0], B[1], 3.4, A[0], A[1], 3.4, 0, 2.5, 3.4) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); o.push(tint(g, 0xffffff), ...[-1, 1].flatMap(s => [cyl(.03, 2.55, s * 1.02, 1.27, 3.32, 0xb89a50, 8), bx(s * 1.05 - .015, s * 1.05 + .015, 2.32, 2.58, 3.4, 0xffffff, 0)])); return o } } : {}),
  ...(LON ? { // Gitter vor dem Kellergeschoß und weißes Säulenportal
    zaun: () => [bx(-.5, .5, 0, .14, .98, 0xb9b3a6, .82), bx(-.5, .5, .98, 1.01, .92, IR, .88), bx(-.5, .5, .22, .245, .915, IR, .885), ...Array.from({ length: 8 }, (_, i) => bx(-.4375 + i * .125 - .01, -.4375 + i * .125 + .01, .12, 1.1, .91, IR, .89)), ...Array.from({ length: 8 }, (_, i) => tint(new THREE.ConeGeometry(.026, .1, 4).translate(-.4375 + i * .125, 1.15, .9), IR))],
    portal: () => [...[-1, 1].flatMap(s => [tint(new THREE.CylinderGeometry(.15, .18, 2.75, 14).translate(s * 1.12, 1.52, 1.0), W), bx(s * 1.12 - .24, s * 1.12 + .24, 0, .16, 1.24, W, .76), bx(s * 1.12 - .22, s * 1.12 + .22, 2.88, 3.0, 1.22, W, .78), bx(s * 1.12 - .16, s * 1.12 + .16, 0, 2.95, .1, W)]), mold(-1.42, 1.42, [[0, 3], [1.26, 3], [1.26, 3.28], [1.34, 3.3], [1.42, 3.42], [1.42, 3.5], [0, 3.52]]), ...Array.from({ length: 13 }, (_, i) => bx(-1.2 + i * .2 - .045, -1.2 + i * .2 + .045, 3.56, 3.98, 1.22, W, 1.13)), bx(-1.34, 1.34, 3.98, 4.08, 1.28, W, 1.08), bx(-1.3, 1.3, -.02, .08, 1.5, 0xcfcabd)] } : {}),
  balkon: () => [mold(-1.25, 1.25, [[0, -.02], [.85, .02], [.95, .06], [.95, .14], [0, .14]], ST), ...[-.9, .9].map(x => mold(x - .1, x + .1, [[0, -.75], [.1, -.7], [.2, -.4], [.45, -.2], [.8, -.02], [0, -.02]], ST)), ...rail(2.4, .92, .12)],
  loggia: () => [bx(-1.45, 1.45, -.02, .14, 1.35, 0xb9bab6), ...rail(2.84, 1.32, .12, 0x3a3e42), bx(-1.4, 1.4, .24, 1.0, 1.25, 0x9fb0b4, 1.235)],
  blumen: () => flowers(1.05, 0, .02, [0xc0202c, 0xd8485a, 0xe8e0dc]), blumen2: () => flowers(1.05, 0, .02, [0x8a4fb0, 0xe0b030, 0xf0e8e0]),
  rohr: () => [cyl(.055, 1, 0, .5, .09, 0xffffff, 8)], schelle: () => [bx(-.075, .075, -.02, .02, .16, ZN, .0)], kessel: () => [mold(-.14, .14, [[0, 0], [.12, .02], [.26, .2], [.26, .3], [0, .3]], ZN)],
  schuessel: () => [tint(new THREE.SphereGeometry(.38, 12, 5, 0, Math.PI * 2, 0, .75).rotateX(-Math.PI / 2 - .35).translate(0, .25, .32), 0xb8babb), cyl(.018, .5, 0, 0, .15, 0x777a7c), bx(-.02, .02, .2, .24, .75, 0x777a7c)],
  leuchte: () => [bx(-.03, .03, -.02, .02, .22, IR), tint(new THREE.CylinderGeometry(.11, .07, .3, 6).translate(0, -.05, .24), 0xf2e2b8), tint(new THREE.ConeGeometry(.15, .13, 6).translate(0, .165, .24), IR), tint(new THREE.CylinderGeometry(.075, .05, .04, 6).translate(0, -.22, .24), IR)],
  klingel: () => [bx(-.13, .13, -.2, .2, .025, 0xb8a878), ...Array.from({ length: 10 }, (_, i) => bx(-.09 + (i % 2) * .1, -.02 + (i % 2) * .1, .12 - (i >> 1) * .062, .15 - (i >> 1) * .062, .031, i % 2 ? 0x2a2420 : 0xe8e4d8))],
  tafel: () => [bx(-.2, .2, -.14, .14, .02, 0x1b3f86), bx(-.18, .18, .115, .125, .023, 0xf0f0ec), bx(-.18, .18, -.125, -.115, .023, 0xf0f0ec)],
  schild: () => [bx(-.02, .02, .62, .66, 1.0, IR), tint(new THREE.CylinderGeometry(.36, .36, .06, 20).rotateZ(Math.PI / 2).translate(0, .2, .6), 0xffffff), tint(new THREE.TorusGeometry(.36, .025, 6, 20).rotateY(Math.PI / 2).translate(0, .2, .6), IR), bx(-.035, .035, .16, .24, .8, 0xf4efe2, .4), bx(-.035, .035, .3, .34, .72, 0xf4efe2, .48), bx(-.035, .035, .06, .1, .72, 0xf4efe2, .48)],
  markise: () => { const o: G[] = [], n = 12; for (let i = 0; i < n; i++) { const a = -.5 + i / n, b = a + 1 / n, c = i % 2 ? 0xf3eee2 : 0xffffff, p = [[a, 0, .06], [a, -.62, 1.25], [b, -.62, 1.25], [b, 0, .06], [a, -.84, 1.26], [b, -.84, 1.26]], t = (ix: number[]) => ix.flatMap(k => p[k]), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...t([0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2]), ...t([0, 2, 1, 0, 3, 2, 1, 5, 4, 1, 2, 5]).map((v, k) => k % 3 === 1 ? v - .012 : v)], 3)); g.computeVertexNormals(); const e = tint(g, c); const m = e.getAttribute('color') as THREE.BufferAttribute; if (i % 2) for (let k = 0; k < m.count; k++) m.setXYZ(k, -1, -1, -1); o.push(e) } o.push(bx(-.5, .5, -.06, .1, .14, 0x55585a)); return o }
}
interface Kit { w: number; h: number; m: THREE.InstancedMesh }
const hash = (n: number) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296 }
const TUCH = [0x7a1f24, 0x1f4a36, 0x23407a, 0xb8862c, 0x5a5d60, 0x8a3b1c], ZINK = [0x9a9fa1, 0x6c5040, 0x5f8a78, 0x808488]
export class Facade {
  root = new THREE.Group(); private kits = new Map<number, Kit>(); private ex = new Map<string, THREE.InstancedMesh>(); private data = new Map<number, ChunkOut>(); private at = V(1e9, 0, 0); private dirty = true; private M = new THREE.Matrix4(); private B = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)]; private C = new THREE.Color(); count = 0
  constructor(public radius: number, shadow: boolean) {
    this.root.name = 'fassadenteile'
    const mat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif(color.r<-.5) vColor.rgb=vec3(.86,.83,.75);\n#endif').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + CLIP).replace('#include <map_fragment>', CUT)
    }, 'fasteil', true)
    const mk = (g: G[], cap: number) => { const m = new THREE.InstancedMesh(mergeGeometries(g)!, mat, cap); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, this.C.set(0xffffff)); m.instanceColor!.setUsage(THREE.DynamicDrawUsage); this.root.add(m); return m }
    for (const [l, w, h, f] of KIT) this.kits.set(l, { w, h, m: mk(f(), 900) }); for (const k in EXTRA) this.ex.set(k, mk(EXTRA[k](), /^(schelle|blumen|klima|fgitter|gitter|zaun|feuer)/.test(k) ? 620 : 260))
  }
  chunk(o: ChunkOut, on: boolean) { const k = (o.cx + 512) * 1024 + o.cz + 512; on ? this.data.set(k, o) : this.data.delete(k); this.dirty = true }
  private put(m: THREE.InstancedMesh, x: number, y: number, z: number, nx: number, nz: number, sx = 1, sy = 1, sz = 1, c = 0xffffff) { if (m.count >= m.instanceMatrix.count) return; this.B[0].set(nz * sx, 0, -nx * sx); this.B[1].set(0, sy, 0); this.B[2].set(nx * sz, 0, nz * sz); this.M.makeBasis(this.B[0], this.B[1], this.B[2]).setPosition(x, y, z); m.setMatrixAt(m.count, this.M); m.setColorAt(m.count++, this.C.set(c)) }
  update(p: THREE.Vector3) {
    if (!this.dirty && p.distanceToSquared(this.at) < 25) return; this.dirty = false; this.at.copy(p); const R = this.radius, all = [...[...this.kits.values()].map(k => k.m), ...this.ex.values()]; for (const m of all) m.count = 0
    const X = (k: string) => this.ex.get(k)!, near = (x: number, z: number, r = R) => (x - p.x) ** 2 + (z - p.z) ** 2 < r * r
    for (const o of this.data.values()) {
      if (p.x < o.cx * 256 - R - 60 || p.x > o.cx * 256 + 316 + R || p.z < o.cz * 256 - R - 60 || p.z > o.cz * 256 + 316 + R) continue
      const f = o.fac; if (f) for (let i = 0; i < f.length; i += FR) {
        const ax = f[i], y = f[i + 1], az = f[i + 2], bx = f[i + 3], bz = f[i + 4], H = f[i + 5], nx = f[i + 6], nz = f[i + 7], nb = f[i + 8], rows = f[i + 9], l = f[i + 10], sd = f[i + 11], art = f[i + 12], ux = bx - ax, uz = bz - az, len = Math.hypot(ux, uz) || 1, t = Math.max(0, Math.min(1, ((p.x - ax) * ux + (p.z - az) * uz) / (len * len)))
        if (!near(ax + ux * t, az + uz * t) || (p.x - ax) * nx + (p.z - az) * nz < -1) continue
        if (art === 2) { const c = ZINK[Math.floor(hash(sd * 7 + 1) * 4)], x = ax + ux / len * .22, z = az + uz / len * .22; this.put(X('rohr'), x, y, z, nx, nz, 1, H, 1, c); this.put(X('kessel'), x, y + H - .3, z, nx, nz, 1, 1, 1, c); for (let q = 1.2; q < H - 1; q += 3) this.put(X('schelle'), x, y + q, z, nx, nz); continue }
        const K = this.kits.get(l); if (!K) continue; const cw = len / nb, rh = H / rows, sx = cw / K.w, sy = rh / K.h, flip = (nz * ux - nx * uz) < 0
        for (let a = 0; a < nb; a++) { const q = (a + .5) / nb, X0 = ax + ux * q, Z0 = az + uz * q; if (!near(X0, Z0)) continue; const s = flip ? 1 : 0, ox = ax + ux * (a + s) / nb, oz = az + uz * (a + s) / nb
          for (let r = 0; r < rows; r++) { const Y = y + r * rh; if (Math.abs(Y - p.y) > R) continue; this.put(K.m, ox, Y, oz, nx, nz, sx, sy, 1); this.zier(l, K, sd, a, r, Y, sx, sy, X0, Z0, nx, nz, art, nb, rows) } }
      }
      const d = o.doors; if (d) for (let i = 0; i < d.length; i += 10) { const [x, y, z, nx, nz, st, sd, F, H] = d.subarray(i, i + 10); if (!near(x, z)) continue; const old = st <= 4, tx = nz, tz = -nx
        if (LON && st <= 4 && F > 1 && F < 7) { this.put(X('portal'), x, y, z, nx, nz); this.put(X('klingel'), x + tx * 1.5, y + 1.45, z + tz * 1.5, nx, nz); continue }
        if (NY && F > 6 && st !== 8 && st !== 9) this.put(X('baldachin'), x, y, z, nx, nz, 1, 1, 1, [0x1d4a33, 0x6e1f26, 0x1c2b52, 0x2a2a2c][Math.floor(hash(sd * 3 + 7) * 4)])
        if (old && F > 2 && !PARIS && !NY && hash(sd * 13 + 2) < .6) { const gh = Math.min(4.6, H); this.put(X('balkon'), x, y + gh + .02, z, nx, nz) }
        if (old) for (const s of [-1, 1]) this.put(X('leuchte'), x + tx * s * 1.22, y + 2.75, z + tz * s * 1.22, nx, nz); this.put(X('klingel'), x + tx * 1.17, y + 1.45, z + tz * 1.17, nx, nz); this.put(X('tafel'), x - tx * 1.2, y + 2.2, z - tz * 1.2, nx, nz) }
      const h = o.shops; if (h) for (let i = 0; i < h.length; i += 8) { const [x, y, z, nx, nz, kind, sd, w] = h.subarray(i, i + 8); if (!near(x, z)) continue; const q = hash(sd * 17 + 3), c = TUCH[Math.floor(hash(sd * 5 + 9) * TUCH.length)]; if (q < .5) this.put(X('markise'), x, y + 3.32, z, nx, nz, Math.min(w - .3, 8), 1, kind === 1 ? 1.15 : .9, c); if (hash(sd * 23 + 1) < .55) this.put(X('schild'), x + nz * (w / 2 - .12), y + 3.45, z - nx * (w / 2 - .12), nx, nz, 1, 1, 1, c) }
    }
    this.count = 0; for (const m of all) { m.visible = m.count > 0; this.count += m.count; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true } }
  }
  /** Zufällige, aber je Fenster feste Zutaten: Blumenkasten, Balkon, Satellitenschüssel */
  private zier(l: number, K: Kit, sd: number, a: number, r: number, Y: number, sx: number, sy: number, x: number, z: number, nx: number, nz: number, art: number, nb: number, rows: number) {
    if (art === 3 && LON && (l === L.plain_g || l === L.bied_u || l === L.rich_g) && hash(sd * 7 + 3) < .55) this.put(this.ex.get('zaun')!, x, Y, z, nx, nz, K.w * sx)
    if (art === 0 && PARIS) { const bel = l === L.rich_p0 || l === L.rich_p1, ob = (l === L.rich_u || l === L.plain_u) && rows > 1 && r === rows - 1; if (bel && hash(sd * 7 + 3) < .62 || ob && hash(sd * 11 + 5) < .85) { this.put(this.ex.get('gitter')!, x, Y + .06, z, nx, nz, K.w * sx); return } if (l === L.rich_u || l === L.plain_u || l === L.rich_t) { this.put(this.ex.get('fgitter')!, x, Y + (l === L.rich_t ? .62 : .88) * sy, z, nx, nz, sx); return } }
    if (art === 0 && NY && rows < 8 && nb >= 3 && (l === L.plain_u || l === L.plain_t || l === L.bied_u || l === L.rich_u || l === L.rich_p0 || l === L.rich_p1 || l === L.rich_t || l === L.post_u) && hash(sd * 7 + 3) < .5 && a === nb >> 1) this.put(this.ex.get('feuer')!, x, Y + .1, z, nx, nz, 1, K.h * sy / 3.02)
    const h = hash(sd * 131 + a * 17 + r * 71 + 5), E = (k: string) => this.ex.get(k)!; if (art === 3 || l === L.rich_g || l === L.plain_g || l === L.bar_g || l === L.jug_g || art === 1 && h > .06) return;
    const gem = l === L.gem_u, si: Record<number, number> = { [L.rich_u]: .85, [L.plain_u]: .9, [L.bied_u]: .95, [L.bar_u]: .95, [L.jug_u]: .85, [L.house_u]: .85, [L.post_u]: .9, [L.gem_u]: .9 }, y = si[l]
    if ((gem || l === L.post_u) && nb >= 3) { const col = hash(sd * 3 + a * 37); if (col < .3 && !(a % 2)) { this.put(E('loggia'), x + (gem ? .6 * sx * nz : 0), Y + .02, z - (gem ? .6 * sx * nx : 0), nx, nz, Math.min(1, sx * .95), 1, 1); return } if (h > .965) this.put(E('schuessel'), x + nz * .9, Y + 1.2, z - nx * .9, nx, nz) }
    if (NY && y && h > .13 && h < .24) { this.put(E('klima'), x, Y + y * sy + .02, z, nx, nz); return }
    if (y && h < (l === L.house_u ? .45 : .13)) this.put(E(h * 1000 % 1 < .6 ? 'blumen' : 'blumen2'), x + (gem ? .6 * sx * nz : 0), Y + y * sy + .012, z - (gem ? .6 * sx * nx : 0), nx, nz, sx)
  }
}
