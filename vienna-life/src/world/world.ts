import * as THREE from 'three'
import { CH, CX0, CX1, CZ0, CZ1, HW, HH, GRID, FAC, type ChunkOut, type Buf } from './format'
import { Ground } from './ground'
import { BASE, bin, tex, texArray } from '../core/assets'
import { NOISE, U, facadeMaterial, farMaterial, groundMaterial, waterMaterial, lit } from '../render/materials'
import CW from './chunk.worker?worker'
interface Slot { cx: number; cz: number; lod: number; want: number; busy: number; group: THREE.Group | null; out?: ChunkOut; next?: THREE.Group; seen: number }
export interface Detail { near: number; mid: number; far: number; tex: number; interiors: number }
export class World {
  ground = new Ground(); root = new THREE.Group(); slots = new Map<number, Slot>(); mats!: Record<'wall' | 'ground' | 'mark' | 'rail' | 'water' | 'far', THREE.Material>
  private pool: { w: Worker; n: number }[] = []; private queue: ChunkOut[] = []; private mask!: THREE.DataTexture; onChunk: ((o: ChunkOut, on: boolean) => void)[] = []; onFar: ((o: ChunkOut, on: boolean) => void)[] = []; errors: string[] = []; stats = { built: 0, ms: 0 }; removed = new Set<string>(); mapTex!: THREE.Texture
  private last = { x: 1e9, z: 1e9 }
  constructor(public detail: Detail) { this.root.name = 'welt' }
  async init(aniso: number, step: (s: string, f: number) => void) {
    const D = this.detail; step('Geländemodell', .05)
    const [hb, meta] = await Promise.all([bin('world/height.bin'), fetch(BASE + 'world/meta.json').then(r => r.json())]); this.ground.setHeights(hb)
    step('Fassaden und Oberflächen', .2)
    const [fa, fn, ga, gn, map] = await Promise.all([texArray([['fac_a', FAC.length], ['roof_a', 5]], D.tex, true, aniso), texArray([['fac_n', FAC.length], ['roof_n', 5]], D.tex, false, aniso), texArray([['gnd_a', 13]], D.tex, true, aniso), texArray([['gnd_n', 13]], D.tex, false, aniso), tex('world/map.webp'), tex('world/flow.webp', false).then(t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; U.tFlow.value = t })])
    this.mapTex = map; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter
    const mark = lit(new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xb9b9b4, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMk;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMk=(modelMatrix*vec4(transformed,1.)).xz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMk;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n{ float w=vn(vMk*13.)*.5+vn(vMk*31.)*.5; float a=.30+.30*vn(vMk*.35); if(w<a*.62) discard; diffuseColor.rgb*=.72+.36*vn(vMk*2.1); }')
    }, 'mark', true)
    const rail = lit(new THREE.MeshStandardMaterial({ color: 0xaaaaae, roughness: .28, metalness: .95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }))
    this.mats = { wall: facadeMaterial(fa, fn, D.interiors), ground: groundMaterial(ga, gn), mark, rail, water: waterMaterial(), far: farMaterial(map) }
    const mw = CX1 - CX0, mh = CZ1 - CZ0; this.mask = new THREE.DataTexture(new Uint8Array(mw * mh), mw, mh, THREE.RedFormat); this.mask.needsUpdate = true; U.tMask.value = this.mask
    step('Fernterrain', .5); this.farTerrain()
    for (let i = 0, n = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)); i < n; i++) { const w = new CW(); w.postMessage({ t: 'init', base: BASE, regions: meta.regions, h: this.ground.H }); const s = { w, n: 0 }; w.onmessage = e => { s.n--; this.receive(e.data) }; w.onerror = e => this.errors.push('worker ' + e.message); this.pool.push(s) }
  }
  private farTerrain() {
    const st = 4, T = 32 * 1; void T; const W = (HW - 1) / st, Hh = (HH - 1) / st, bw = 43, bh = 51 // 8x8 Kacheln
    for (let tz = 0; tz * bh < Hh; tz++) for (let tx = 0; tx * bw < W; tx++) {
      const nx = Math.min(bw, W - tx * bw), nz = Math.min(bh, Hh - tz * bh), p = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2), ix: number[] = []
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const gi = (tx * bw + i) * st, gj = (tz * bh + j) * st, o = j * (nx + 1) + i; p.set([CX0 * CH + gi * GRID, this.ground.H[gj * HW + gi] - .25, CZ0 * CH + gj * GRID], o * 3); uv.set([gi / (HW - 1), gj / (HH - 1)], o * 2); if (i < nx && j < nz) ix.push(o, o + nx + 1, o + nx + 2, o, o + nx + 2, o + 1) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.mats.far); m.receiveShadow = true; m.matrixAutoUpdate = false; this.root.add(m)
    }
  }
  private geo(b: Buf) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.position as Float32Array, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.normal as Int8Array, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(b.uv as Float32Array, 2)); g.setAttribute('aD', new THREE.BufferAttribute(b.aD as Uint8Array, 4)); g.setAttribute('aC', new THREE.BufferAttribute(b.aC as Uint8Array, 4, true)); g.setIndex(new THREE.BufferAttribute(b.index as Uint32Array, 1)); g.computeBoundingSphere(); return g }
  private receive(o: ChunkOut & { err?: string }) { const s = this.slots.get(Ground.key(o.cx, o.cz)); if (s) s.busy = -1; if (o.err) { this.errors.push(o.err); return } this.queue.push(o); this.stats.built++; this.stats.ms += o.ms }
  private install(o: ChunkOut) {
    const k = Ground.key(o.cx, o.cz), s = this.slots.get(k); if (!s || s.want !== o.lod) return
    const g = new THREE.Group(); g.position.set(o.cx * CH, 0, o.cz * CH)
    for (const n of ['wall', 'ground', 'mark', 'rail', 'water'] as const) { const b = o[n]; if (!b) continue; const ge = this.geo(b); if (n === 'mark') { const c = ge.getAttribute('aC') as THREE.BufferAttribute; ge.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(c.array as Uint8Array), 4, true)) } const m = new THREE.Mesh(ge, this.mats[n]); m.castShadow = n === 'wall'; m.receiveShadow = true; m.name = n; g.add(m) }
    g.traverse(q => { q.updateMatrixWorld(); q.matrixAutoUpdate = false }); g.updateMatrixWorld(true)
    this.drop(s); s.group = g; s.lod = o.lod; s.out = o; this.root.add(g)
    if (o.lod === 0) { this.ground.add(o); this.onChunk.forEach(f => f(o, true)); this.setMask(o.cx, o.cz, 255) } else if (o.trees) this.onFar.forEach(f => f(o, true))
    o.wall = o.ground = o.mark = o.rail = o.water = undefined
  }
  private setMask(cx: number, cz: number, v: number) { (this.mask.image.data as Uint8Array)[(cz - CZ0) * (CX1 - CX0) + cx - CX0] = v; this.mask.needsUpdate = true }
  private drop(s: Slot) { if (!s.group) return; this.root.remove(s.group); s.group.traverse(o => (o as THREE.Mesh).geometry?.dispose()); s.group = null; if (s.lod === 0 && s.out) { this.ground.remove(s.cx, s.cz); this.onChunk.forEach(f => f(s.out!, false)); this.setMask(s.cx, s.cz, 0) } else if (s.out?.trees) this.onFar.forEach(f => f(s.out!, false)); s.out = undefined; s.lod = -1 }
  ready(x: number, z: number, r = 200) { for (let i = Math.floor((x - r) / CH); i <= Math.floor((x + r) / CH); i++) for (let j = Math.floor((z - r) / CH); j <= Math.floor((z + r) / CH); j++) { if (i < CX0 || i >= CX1 || j < CZ0 || j >= CZ1) continue; const s = this.slots.get(Ground.key(i, j)); if (!s || s.lod !== 0) return false } return true }
  progress() { let n = 0, d = 0; for (const s of this.slots.values()) if (s.want === 0) { n++; if (s.lod === 0) d++ } return n ? d / n : 0 }
  update(x: number, z: number, dx = 0, dz = 0, budget = 2) {
    if (Math.hypot(x - this.last.x, z - this.last.z) > 24) {
      this.last = { x, z }; const D = this.detail, r = Math.ceil(D.far / CH), cx = Math.floor(x / CH), cz = Math.floor(z / CH), keep = new Set<number>()
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        const a = cx + i, b = cz + j; if (a < CX0 || a >= CX1 || b < CZ0 || b >= CZ1) continue
        const px = Math.max(a * CH - x, 0, x - (a + 1) * CH), pz = Math.max(b * CH - z, 0, z - (b + 1) * CH), d = Math.hypot(px, pz); const k = Ground.key(a, b); let s = this.slots.get(k), h = s ? 60 : 0
        const lod = d < D.near + (s?.want === 0 ? h : 0) ? 0 : d < D.mid + (s?.want === 1 ? h : 0) ? 1 : d < D.far + h ? 2 : -1; if (lod < 0) continue
        keep.add(k); if (!s) this.slots.set(k, s = { cx: a, cz: b, lod: -1, want: lod, busy: -1, group: null, seen: 0 }); s.want = lod
      }
      for (const [k, s] of this.slots) if (!keep.has(k)) { this.drop(s); this.slots.delete(k) }
    }
    // Aufträge nach Entfernung und Blickrichtung
    if (this.pool.some(p => p.n < 2)) {
      const L: [number, Slot][] = []; for (const s of this.slots.values()) if (s.want !== s.lod && s.busy !== s.want && !this.queue.some(q => q.cx === s.cx && q.cz === s.cz && q.lod === s.want)) { const ex = (s.cx + .5) * CH - x, ez = (s.cz + .5) * CH - z, d = Math.hypot(ex, ez) || 1; L.push([d * (1 - .35 * (ex * dx + ez * dz) / d) + s.want * 260, s]) }
      L.sort((a, b) => a[0] - b[0]); for (const [, s] of L) { const p = this.pool.reduce((a, b) => b.n < a.n ? b : a); if (p.n >= 2) break; p.n++; s.busy = s.want; p.w.postMessage({ t: 'chunk', cx: s.cx, cz: s.cz, lod: s.want }) }
    }
    this.queue.sort((a, b) => a.lod - b.lod); for (let i = 0; i < budget && this.queue.length; i++) this.install(this.queue.shift()!)
  }
}
