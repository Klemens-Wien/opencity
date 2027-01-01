import * as THREE from 'three'
import { CH, CX0, CX1, CZ0, CZ1, HS, HY, HW, HH, WIEN, MEER, GRID, FAC, type ChunkOut, type Buf } from './format'
import { WELT, DAHEIM, KARTEN } from '../reise/ziel'
import { Ground } from './ground'
import { BASE, bin, json, tex, texArray } from '../core/assets'
import { NOISE, U, facadeMaterial, farMaterial, groundMaterial, waterMaterial, fernMaterial, lit } from '../render/materials'
import CW from './chunk.worker?worker'
interface Slot { cx: number; cz: number; lod: number; want: number; busy: number; group: THREE.Group | null; out?: ChunkOut; next?: THREE.Group; seen: number }
export interface Detail { near: number; mid: number; far: number; tex: number; interiors: number }
export class World {
  ground = new Ground(); root = new THREE.Group(); slots = new Map<number, Slot>(); mats!: Record<'wall' | 'ground' | 'mark' | 'rail' | 'water' | 'far', THREE.Material>
  private pool: { w: Worker; n: number }[] = []; private queue: ChunkOut[] = []; private mask!: THREE.DataTexture; onChunk: ((o: ChunkOut, on: boolean) => void)[] = []; onFar: ((o: ChunkOut, on: boolean) => void)[] = []; errors: string[] = []; stats = { built: 0, ms: 0 }; removed = new Set<string>(); /** Häuser, an deren Stelle ein eigenes Modell steht */ fort: [number, number, number][] = []; mapTex!: THREE.Texture
  private last = { x: 1e9, z: 1e9 }
  constructor(public detail: Detail) { this.root.name = 'welt' }
  async init(aniso: number, step: (s: string, f: number) => void) {
    const D = this.detail; step('Geländemodell', .05)
    const [hb, meta] = await Promise.all([bin(WELT.ordner + '/height.bin'), json(WELT.ordner + '/meta.json')]); this.ground.setHeights(hb)
    step('Fassaden und Oberflächen', .2)
    const [fa, fn, ga, gn, map] = await Promise.all([texArray([['fac_a', FAC.length], ['roof_a', 5]], D.tex, true, aniso), texArray([['fac_n', FAC.length], ['roof_n', 5]], D.tex, false, aniso), texArray([['gnd_a', 13]], D.tex, true, aniso), texArray([['gnd_n', 13]], D.tex, false, aniso), tex(WELT.ordner + '/map.webp'), tex(WELT.ordner + '/flow.webp', false).then(t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; U.tFlow.value = t })])
    this.mapTex = map; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter
    const mark = lit(new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xb9b9b4, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMk;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMk=(modelMatrix*vec4(transformed,1.)).xz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMk;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n{ float w=vn(vMk*13.)*.5+vn(vMk*31.)*.5; float a=.30+.30*vn(vMk*.35); if(w<a*.62) discard; diffuseColor.rgb*=.72+.36*vn(vMk*2.1); }')
    }, 'mark', true)
    const rail = lit(new THREE.MeshStandardMaterial({ color: 0xaaaaae, roughness: .28, metalness: .95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }))
    this.mats = { wall: facadeMaterial(fa, fn, D.interiors), ground: groundMaterial(ga, gn), mark, rail, water: waterMaterial(), far: farMaterial(map) }
    const mw = CX1 - CX0, mh = CZ1 - CZ0; this.mask = new THREE.DataTexture(new Uint8Array(mw * mh), mw, mh, THREE.RedFormat); this.mask.needsUpdate = true; U.tMask.value = this.mask
    step('Fernterrain', .5); this.farTerrain(); const frei: number[][] = []; if (!DAHEIM) try { const A = await json(WELT.ordner + '/airport.json'); for (const r of A.runways) { const l = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), u = (r.b[0] - r.a[0]) / l * 400, v = (r.b[1] - r.a[1]) / l * 400; frei.push([r.a[0] - u, r.a[1] - v, r.b[0] + u, r.b[1] + v, 140]) } for (const [a, b, k] of A.edges) if (k !== 2) frei.push([...A.nodes[a], ...A.nodes[b], 42]) } catch { /* ohne Flugplatz */ }
    for (let i = 0, n = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)); i < n; i++) { const w = new CW(); w.postMessage({ t: 'init', base: BASE, ordner: WELT.ordner, format: { cx0: CX0, cx1: CX1, cz0: CZ0, cz1: CZ1, hs: HS, hy: HY, wien: WIEN, meer: MEER }, eis: WELT.id === 'engadin', fort: this.fort, frei, regions: meta.regions, paket: meta.paket }); const s = { w, n: 0 }; w.onmessage = e => { s.n--; this.receive(e.data) }; w.onerror = e => this.errors.push('worker ' + e.message); this.pool.push(s) }
  }
  private tiles: { m: THREE.Mesh; x: number; z: number; fine: THREE.BufferAttribute; coarse: THREE.BufferAttribute; near: boolean }[] = []
  /** Fernterrain in 2-km-Kacheln: nahe mit 32 m, ferne mit 128 m Maschenweite; eine Schürze verdeckt die Fugen */
  private farTerrain() {
    const st = 4, N = 64, W = (HW - 1) / st, Hh = (HH - 1) / st, tris = (nx: number, nz: number, q: number) => {
      const ix: number[] = [], V = (i: number, j: number) => j * (nx + 1) + i, S0 = (nx + 1) * (nz + 1); for (let j = 0; j < nz; j += q) for (let i = 0; i < nx; i += q) { const o = V(i, j), a = V(i, j + q), b = V(i + q, j + q), c = V(i + q, j); ix.push(o, a, b, o, b, c) }
      const rim: number[] = []; for (let i = 0; i < nx; i += q) rim.push(V(i, 0)); for (let j = 0; j < nz; j += q) rim.push(V(nx, j)); for (let i = nx; i > 0; i -= q) rim.push(V(i, nz)); for (let j = nz; j > 0; j -= q) rim.push(V(0, j))
      const sk = (v: number) => { const i = v % (nx + 1), j = Math.floor(v / (nx + 1)); return S0 + (j === 0 ? i : i === nx ? nx + j : j === nz ? nx + nz + (nx - i) : 2 * nx + nz + (nz - j)) }; for (let k = 0; k < rim.length; k++) { const a = rim[k], b = rim[(k + 1) % rim.length]; ix.push(a, b, sk(b), a, sk(b), sk(a)) } return new THREE.BufferAttribute(new Uint16Array(ix), 1) }
    const IX = new Map<string, [THREE.BufferAttribute, THREE.BufferAttribute]>()
    for (let tz = 0; tz * N < Hh; tz++) for (let tx = 0; tx * N < W; tx++) {
      const nx = Math.min(N, W - tx * N), nz = Math.min(N, Hh - tz * N), S0 = (nx + 1) * (nz + 1), n = S0 + 2 * (nx + nz), p = new Float32Array(n * 3), uv = new Float32Array(n * 2), no = new Int8Array(n * 4), Y = (i: number, j: number) => this.ground.H[Math.min(HH - 1, Math.max(0, j)) * HW + Math.min(HW - 1, Math.max(0, i))] * HS + 100
      const put = (o: number, i: number, j: number, dy: number) => { const gi = (tx * N + i) * st, gj = (tz * N + j) * st, ax = Y(gi - st, gj) - Y(gi + st, gj), az = Y(gi, gj - st) - Y(gi, gj + st), l = Math.hypot(ax, 64, az); p.set([CX0 * CH + gi * GRID, Y(gi, gj) - .25 - dy, CZ0 * CH + gj * GRID], o * 3); uv.set([gi / (HW - 1), gj / (HH - 1)], o * 2); no.set([ax / l * 127, 64 / l * 127, az / l * 127, 0], o * 4) }
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) put(j * (nx + 1) + i, i, j, 0); let o = S0; for (let i = 0; i < nx; i++) put(o++, i, 0, 9); for (let j = 0; j < nz; j++) put(o++, nx, j, 9); for (let i = nx; i > 0; i--) put(o++, i, nz, 9); for (let j = nz; j > 0; j--) put(o++, 0, j, 9)
      const k = nx + ',' + nz; let I = IX.get(k); if (!I) IX.set(k, I = [tris(nx, nz, 1), tris(nx, nz, 4)]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(I[1]); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.mats.far); m.receiveShadow = true; m.matrixAutoUpdate = false; this.root.add(m); this.tiles.push({ m, x: CX0 * CH + (tx * N + nx / 2) * st * GRID, z: CZ0 * CH + (tz * N + nz / 2) * st * GRID, fine: I[0], coarse: I[1], near: false })
    }
    if (!DAHEIM) { this.fern(); return }
    // Umland jenseits der Karte: Ringe, die von den Höhen am Rand nach außen flach auslaufen
    const x0 = CX0 * CH, x1 = CX1 * CH, z0 = CZ0 * CH, z1 = CZ1 * CH, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, Q: number[][] = [], E = (x: number, z: number) => this.ground.H[Math.max(0, Math.min(HH - 1, Math.round((z - z0) / GRID))) * HW + Math.max(0, Math.min(HW - 1, Math.round((x - x0) / GRID)))] * HS + 100
    for (let x = x0; x < x1; x += CH) Q.push([x, z0]); for (let z = z0; z < z1; z += CH) Q.push([x1, z]); for (let x = x1; x > x0; x -= CH) Q.push([x, z1]); for (let z = z1; z > z0; z -= CH) Q.push([x0, z]); const n = Q.length, L = [0, .012, .03, .06, .1, .16, .25, .38, .58, .9, 1.5, 2.8], h = Q.map(q => E(q[0], q[1])), P: number[] = [], C: number[] = [], I: number[] = [], co = new THREE.Color(), rnd = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }
    L.forEach((l, k) => { const w = Math.round(Math.min(90, k * k * 1.2)); for (let i = 0; i < n; i++) { let y = 0; for (let j = -w; j <= w; j += Math.max(1, w >> 3)) y += h[(i + j + n * 4) % n]; let c = 0; for (let j = -w; j <= w; j += Math.max(1, w >> 3)) c++; y = y / c; const x = mx + (Q[i][0] - mx) * (1 + l), z = mz + (Q[i][1] - mz) * (1 + l), hill = Math.max(0, Math.min(1, (y - 230) / 90)); P.push(x, y - .4 + (k ? (Math.sin(x * .0011) + Math.cos(z * .0014 + x * .0004)) * (4 + 34 * hill) * Math.min(1, l * 9) : 0), z); const r = rnd(i, k); hill > .45 ? co.setRGB(.075 + r * .02, .105 + r * .025, .045) : r < .45 ? co.setRGB(.13 + r * .05, .16 + r * .05, .06) : co.setRGB(.26 + r * .06, .21 + r * .05, .1); C.push(co.r, co.g, co.b) } })
    for (let k = 0; k + 1 < L.length; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); m.frustumCulled = false; m.matrixAutoUpdate = false; this.root.add(m)
  }
  /** Echtes Gelände bis zum Horizont, in der Mitte für die gebaute Karte ausgespart */
  private async fern() {
    const b = await bin(WELT.ordner + '/fern.bin'), v = new DataView(b), N = v.getUint16(0, true), meer = v.getInt16(2, true) === 1, X = v.getFloat32(4, true), Z = v.getFloat32(8, true), Q = v.getFloat32(12, true), H = new Int16Array(b, 16, N * N), h = (i: number, j: number) => H[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))] / 4
    const x0 = CX0 * CH, x1 = CX1 * CH, z0 = CZ0 * CH, z1 = CZ1 * CH, mY = this.meerY, P = new Float32Array(N * N * 3), I: number[] = [], auf = (x: number, z: number) => this.ground.terrain(x, z); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X + i * Q, z = Z + j * Q, o = (j * N + i) * 3, drin = x > x0 && x < x1 && z > z0 && z < z1; P[o] = x; P[o + 2] = z; P[o + 1] = drin ? Math.min(h(i, j), auf(x, z)) - 30 : meer && h(i, j) > mY ? Math.max(h(i, j) - 6, Math.min(h(i, j), mY + 1.4)) : h(i, j) - 6 }
    for (let j = 0; j + 1 < N; j++) for (let i = 0; i + 1 < N; i++) { const x = X + i * Q, z = Z + j * Q; if (x > x0 && x + Q < x1 && z > z0 && z + Q < z1) continue; const a = j * N + i; if (meer && [a, a + 1, a + N, a + N + 1].every(k => P[k * 3 + 1] < mY - 10)) continue; I.push(a, a + N, a + 1, a + 1, a + N, a + N + 1) }
    // Saum: verbindet den Kartenrand mit dem groben Gelände
    const V: number[] = [...P], rand = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 64); let p = -1, war = false; for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, c = V.length / 3, fx = (x + nx * 420 - X) / Q, fz = (z + nz * 420 - Z) / Q, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j, y2 = (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w, y = auf(Math.max(x0 + 2, Math.min(x1 - 2, x)), Math.max(z0 + 2, Math.min(z1 - 2, z))); V.push(x, y - .4, z, x + nx * 420, meer && y2 < mY - 5 ? mY - 9 : meer ? Math.max(y2 - 9, mY + .6) : y2 - 9, z + nz * 420); const nass = meer && y < mY - .2 && y2 < mY - 5; if (p >= 0 && !(nass && war)) I.push(p, p + 1, c, c, p + 1, c + 1, p, c, p + 1, c, c + 1, p + 1); p = c; war = nass } }
    rand(x0, z0, x1, z0, 0, -1); rand(x1, z0, x1, z1, 1, 0); rand(x1, z1, x0, z1, 0, 1); rand(x0, z1, x0, z0, -1, 0)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, fernMaterial()); m.frustumCulled = false; m.matrixAutoUpdate = false; this.root.add(m)
    if (meer) { const W = 60000, r: number[] = [], f = (ax: number, az: number, bx: number, bz: number) => { for (let k = 0; k < 8; k++) { const q = ax + (bx - ax) * k / 8, e = ax + (bx - ax) * (k + 1) / 8; r.push(q, 0, az, q, 0, bz, e, 0, az, e, 0, az, q, 0, bz, e, 0, bz) } }; f(x0 - W, z0 - W, x1 + W, z0); f(x0 - W, z1, x1 + W, z1 + W); f(x0 - W, z0, x0, z1); f(x1, z0, x1 + W, z1); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(r, 3)); q.translate(0, mY - .15, 0); q.computeVertexNormals(); const s = new THREE.Mesh(q, lit(new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...(WELT.id === 'dubai' ? [.012, .135, .165] : [.006, .040, .085]) as [number, number, number]), roughness: .16 }), undefined, 'fernmeer')); s.matrixAutoUpdate = false; s.frustumCulled = false; this.root.add(s) }
  }
  /** Höhe des Meeresspiegels in der Spielwelt */
  get meerY() { return KARTEN[WELT.id]?.off ?? 100 }
  private geo(b: Buf) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.position as Float32Array, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.normal as Int8Array, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(b.uv as Float32Array, 2)); g.setAttribute('aD', new THREE.BufferAttribute(b.aD as Uint8Array, 4)); g.setAttribute('aC', new THREE.BufferAttribute(b.aC as Uint8Array, 4, true)); g.setIndex(new THREE.BufferAttribute(b.index as Uint32Array, 1)); g.computeBoundingSphere(); return g }
  private receive(o: ChunkOut & { err?: string }) { const s = this.slots.get(Ground.key(o.cx, o.cz)); if (s) s.busy = -1; if (o.err) { this.errors.push(o.err); return } this.queue.push(o); this.stats.built++; this.stats.ms += o.ms }
  private install(o: ChunkOut) {
    const k = Ground.key(o.cx, o.cz), s = this.slots.get(k); if (!s || s.want !== o.lod) return
    const g = new THREE.Group(); g.position.set(o.cx * CH, 0, o.cz * CH)
    for (const n of ['wall', 'ground', 'mark', 'rail', 'water'] as const) { const b = o[n]; if (!b) continue; const ge = this.geo(b); if (n === 'mark') { const c = ge.getAttribute('aC') as THREE.BufferAttribute; ge.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(c.array as Uint8Array), 4, true)) } const m = new THREE.Mesh(ge, this.mats[n]); m.castShadow = n === 'wall'; m.receiveShadow = true; m.name = n; g.add(m) }
    g.traverse(q => { q.updateMatrixWorld(); q.matrixAutoUpdate = false }); g.updateMatrixWorld(true)
    this.drop(s); s.group = g; s.lod = o.lod; s.out = o; this.root.add(g); if (o.tops) this.ground.setTops(o.cx, o.cz, o.tops)
    if (o.lod === 0) { this.ground.add(o); this.onChunk.forEach(f => f(o, true)); this.setMask(o.cx, o.cz, 255) } else { if (o.lod === 3) this.setMask(o.cx, o.cz, 255); if (o.trees) this.onFar.forEach(f => f(o, true)) }
    o.wall = o.ground = o.mark = o.rail = o.water = undefined
  }
  private setMask(cx: number, cz: number, v: number) { (this.mask.image.data as Uint8Array)[(cz - CZ0) * (CX1 - CX0) + cx - CX0] = v; this.mask.needsUpdate = true }
  private drop(s: Slot) { if (!s.group) return; this.root.remove(s.group); s.group.traverse(o => (o as THREE.Mesh).geometry?.dispose()); s.group = null; this.ground.setTops(s.cx, s.cz); if (s.lod === 0 && s.out) { this.ground.remove(s.cx, s.cz); this.onChunk.forEach(f => f(s.out!, false)); this.setMask(s.cx, s.cz, 0) } else if (s.lod === 3) this.setMask(s.cx, s.cz, 0); if (s.lod !== 0 && s.out?.trees) this.onFar.forEach(f => f(s.out!, false)); s.out = undefined; s.lod = -1 }
  ready(x: number, z: number, r = 200) { for (let i = Math.floor((x - r) / CH); i <= Math.floor((x + r) / CH); i++) for (let j = Math.floor((z - r) / CH); j <= Math.floor((z + r) / CH); j++) { if (i < CX0 || i >= CX1 || j < CZ0 || j >= CZ1 || Math.hypot(Math.max(i * CH - x, 0, x - (i + 1) * CH), Math.max(j * CH - z, 0, z - (j + 1) * CH)) > Math.min(r, this.detail.near - 30)) continue; const s = this.slots.get(Ground.key(i, j)); if (!s || s.lod !== 0) return false } return true }
  /** Boden und Häuser in der Nähe da, egal ob volle oder Luftstufe */
  solid(x: number, z: number) { const l = this.slots.get(Ground.key(Math.floor(x / CH), Math.floor(z / CH)))?.lod; return l === 0 || l === 3 }
  progress() { let n = 0, d = 0; for (const s of this.slots.values()) if (s.want === 0) { n++; if (s.lod === 0) d++ } return n ? d / n : 0 }
  /** Höhe der Kamera über Grund: ab 45 m wird der Boden auch in mittlerer Entfernung geladen, ab 170 m entfällt die volle Stufe */
  alt = 0; private air = 0
  update(x: number, z: number, dx = 0, dz = 0, budget = 2) {
    const air = this.alt > (this.air === 2 ? 130 : 170) ? 2 : this.alt > (this.air ? 30 : 45) ? 1 : 0
    if (Math.hypot(x - this.last.x, z - this.last.z) > 24 || air !== this.air) {
      this.air = air; for (const t of this.tiles) { const n = Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) < (t.near ? 5200 : 4600); if (n !== t.near) { t.near = n; t.m.geometry.setIndex(n ? t.fine : t.coarse) } }
      this.last = { x, z }; const D = this.detail, near = air === 2 ? -1 : D.near, mid = air ? Math.max(D.mid, 900) : D.mid, far = air ? Math.min(D.far * 1.35, D.far + 1200) : D.far, r = Math.ceil(far / CH), cx = Math.floor(x / CH), cz = Math.floor(z / CH), keep = new Set<number>()
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        const a = cx + i, b = cz + j; if (a < CX0 || a >= CX1 || b < CZ0 || b >= CZ1) continue
        const px = Math.max(a * CH - x, 0, x - (a + 1) * CH), pz = Math.max(b * CH - z, 0, z - (b + 1) * CH), d = Math.hypot(px, pz); const k = Ground.key(a, b); let s = this.slots.get(k), h = s ? 60 : 0
        const lod = d < near + (s?.want === 0 && near > 0 ? h : 0) ? 0 : d < mid + (s?.want === 1 || s?.want === 3 ? h : 0) ? air ? 3 : 1 : d < far + h ? 2 : -1; if (lod < 0) continue
        keep.add(k); if (!s) this.slots.set(k, s = { cx: a, cz: b, lod: -1, want: lod, busy: -1, group: null, seen: 0 }); s.want = lod
      }
      for (const [k, s] of this.slots) if (!keep.has(k)) { this.drop(s); this.slots.delete(k) }
    }
    // Aufträge nach Entfernung und Blickrichtung
    if (this.pool.some(p => p.n < 2)) {
      const L: [number, Slot][] = []; for (const s of this.slots.values()) if (s.want !== s.lod && s.busy !== s.want && !this.queue.some(q => q.cx === s.cx && q.cz === s.cz && q.lod === s.want)) { const ex = (s.cx + .5) * CH - x, ez = (s.cz + .5) * CH - z, d = Math.hypot(ex, ez) || 1; L.push([d * (1 - .35 * (ex * dx + ez * dz) / d) + (s.want === 3 ? 1 : s.want) * 260, s]) }
      L.sort((a, b) => a[0] - b[0]); for (const [, s] of L) { const p = this.pool.reduce((a, b) => b.n < a.n ? b : a); if (p.n >= 2) break; p.n++; s.busy = s.want; const h = this.ground.patch(s.cx, s.cz); p.w.postMessage({ t: 'chunk', cx: s.cx, cz: s.cz, lod: s.want, h }, [h.buffer]) }
    }
    this.queue.sort((a, b) => a.lod % 3 - b.lod % 3); for (let i = 0; i < budget && this.queue.length; i++) this.install(this.queue.shift()!)
  }
}
