import { CH, GRID, CX0, CZ0, HW, HH, HS, HM, HN, TM, TN, CURB, spiegel, Surf, type ChunkOut } from './format'
export interface Hit { y: number; surf: number; deck: boolean }
/** Höhen-, Oberflächen- und Wandabfragen für Physik und KI. */
export class Ground {
  /** Höhe über 100 m in Stufen von HS */ H!: Uint16Array; surf = new Map<number, Uint8Array>(); decks = new Map<number, { w: number; c: number; p: Float32Array }[]>(); walls = new Map<number, Float32Array>()
  private grid = new Map<number, number[]>(); private owner = new Map<number, number[]>(); extra: { x0: number; z0: number; x1: number; z1: number; y: number; surf: number }[] = []
  static key = (cx: number, cz: number) => (cx + 512) * 1024 + cz + 512
  setHeights(b: ArrayBuffer) { const d = new Int16Array(b), H = new Uint16Array(HW * HH); for (let j = 0, o = 0; j < HH; j++) { let v = 0; for (let i = 0; i < HW; i++, o++) { v += d[o]; H[o] = v + (j ? H[o - HW] : 0) } } this.H = H }
  /** Ausschnitt rund um einen Chunk für die Worker, am Kartenrand fortgesetzt */
  patch(cx: number, cz: number) { const P = new Uint16Array(HN * HN), i0 = (cx - CX0) * CH / GRID - HM, j0 = (cz - CZ0) * CH / GRID - HM; for (let j = 0; j < HN; j++) { const q = Math.min(HH - 1, Math.max(0, j0 + j)) * HW; for (let i = 0; i < HN; i++) P[j * HN + i] = this.H[q + Math.min(HW - 1, Math.max(0, i0 + i))] } return P }
  private hoch = (x: number, z: number) => this.terrain(x, z)
  terrain(x: number, z: number) {
    const H = this.H; let u = x / GRID - CX0 * CH / GRID, v = z / GRID - CZ0 * CH / GRID; u = Math.min(Math.max(u, 0), HW - 1.001); v = Math.min(Math.max(v, 0), HH - 1.001)
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * HW + i, h00 = H[o], h11 = H[o + HW + 1]
    return 100 + HS * (a > b ? h00 + (H[o + 1] - h00) * a + (h11 - H[o + 1]) * b : h00 + (H[o + HW] - h00) * b + (h11 - H[o + HW]) * a)
  }
  private tops = new Map<number, Uint16Array>(); /** Wahrzeichen: Umriss, Oberkante, Rahmen */ tall: { r: [number, number][]; y: number; b: [number, number, number, number] }[] = []
  setTops(cx: number, cz: number, t?: Uint16Array) { const k = Ground.key(cx, cz); t ? this.tops.set(k, t) : this.tops.delete(k) }
  /** Dachhöhe an dieser Stelle; -Infinity, wo kein Haus steht */
  top(x: number, z: number) {
    let v = 0, y = -Infinity; const cx = Math.floor(x / CH), cz = Math.floor(z / CH); if (this.tops.size) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const u = Math.floor((x - (cx + i) * CH + TM) / 2), w = Math.floor((z - (cz + j) * CH + TM) / 2); if (u < 0 || w < 0 || u >= TN || w >= TN) continue; const t = this.tops.get(Ground.key(cx + i, cz + j)); if (t && t[w * TN + u] > v) v = t[w * TN + u] } if (v) y = v * HS + 100
    for (const T of this.tall) if (T.y > y && x > T.b[0] && x < T.b[1] && z > T.b[2] && z < T.b[3]) { let c = false; const r = T.r; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; if (c) y = T.y } return y
  }
  addTall(r: [number, number][], y: number) { const X = r.map(p => p[0]), Z = r.map(p => p[1]); this.tall.push({ r, y, b: [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)] }) }
  /** Wasserspiegel an dieser Stelle */
  water(x: number, z: number) { return spiegel(this.hoch, x, z) }
  surface(x: number, z: number): number { const cx = Math.floor(x / CH), cz = Math.floor(z / CH), s = this.surf.get(Ground.key(cx, cz)); return s ? s[Math.min(255, Math.floor(z - cz * CH)) * CH + Math.min(255, Math.floor(x - cx * CH))] : Surf.Side }
  /** Bodenhöhe unter einem Bezugspunkt; Brücken nur, wenn man auf bzw. über ihnen ist. */
  at(x: number, z: number, yRef: number, out: Hit = { y: 0, surf: 0, deck: false }): Hit {
    const s = this.surface(x, z); out.surf = s; out.deck = false
    if (s === Surf.Water) out.y = spiegel(this.hoch, x, z) - 1.1; else out.y = this.terrain(x, z) + (s <= 1 ? 0 : s === Surf.Eis ? -.25 : CURB)
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const D = this.decks.get(Ground.key(cx + i, cz + j)); if (D) for (const d of D) { const y = deckY(d, x, z); if (y > out.y && y < yRef + .9) { out.y = y; out.surf = d.c <= 8 ? Surf.Asphalt : Surf.Side; out.deck = true } } }
    if (yRef > out.y + 1.8) { const t = this.top(x, z); if (t > out.y && t < yRef + .9) { out.y = t; out.surf = Surf.Side; out.deck = true } }
    for (const e of this.extra) if (x > e.x0 && x < e.x1 && z > e.z0 && z < e.z1 && e.y < yRef + .9 && e.y > out.y - 1) { out.y = e.y; out.surf = e.surf; out.deck = true }
    return out
  }
  add(o: ChunkOut) {
    const k = Ground.key(o.cx, o.cz); if (o.surf) this.surf.set(k, o.surf); if (o.decks?.length) this.decks.set(k, o.decks); if (o.edges) this.addWalls(k, o.edges)
  }
  addWalls(k: number, e: Float32Array) {
    this.dropWalls(k); this.walls.set(k, e); const own: number[] = []
    for (let i = 0; i < e.length; i += 6) {
      const x0 = Math.floor(Math.min(e[i], e[i + 2]) / 16), x1 = Math.floor(Math.max(e[i], e[i + 2]) / 16), z0 = Math.floor(Math.min(e[i + 1], e[i + 3]) / 16), z1 = Math.floor(Math.max(e[i + 1], e[i + 3]) / 16)
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const g = (x + 4096) * 8192 + z + 4096; let l = this.grid.get(g); if (!l) this.grid.set(g, l = []); l.push(k, i); own.push(g) }
    }
    this.owner.set(k, own)
  }
  dropWalls(k: number) { const own = this.owner.get(k); if (!own) return; for (const g of new Set(own)) { const l = this.grid.get(g); if (l) { const n: number[] = []; for (let i = 0; i < l.length; i += 2) if (l[i] !== k) n.push(l[i], l[i + 1]); if (n.length) this.grid.set(g, n); else this.grid.delete(g) } } this.owner.delete(k); this.walls.delete(k) }
  remove(cx: number, cz: number) { const k = Ground.key(cx, cz); this.surf.delete(k); this.decks.delete(k); this.dropWalls(k) }
  /** Ruft cb für jede Wand in der Nähe auf: ax,az,bx,bz (Außenseite rechts der Richtung). */
  near(x: number, z: number, r: number, y: number, cb: (ax: number, az: number, bx: number, bz: number) => void) {
    const x0 = Math.floor((x - r) / 16), x1 = Math.floor((x + r) / 16), z0 = Math.floor((z - r) / 16), z1 = Math.floor((z + r) / 16); stamp++
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const l = this.grid.get((i + 4096) * 8192 + j + 4096); if (l) for (let q = 0; q < l.length; q += 2) { const e = this.walls.get(l[q])!, o = l[q + 1]; if (y + 1.6 < e[o + 4] || y > e[o + 5]) continue; cb(e[o], e[o + 1], e[o + 2], e[o + 3]) } }
  }
  /** Schiebt einen Kreis aus Wänden; liefert true bei Kontakt. */
  pushCircle(p: { x: number; z: number }, r: number, y: number) {
    let hit = false
    for (let it = 0; it < 2; it++) this.near(p.x, p.z, r, y, (ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.min(1, Math.max(0, ((p.x - ax) * dx + (p.z - az) * dz) / l2)), ex = p.x - ax - dx * t, ez = p.z - az - dz * t, d = Math.hypot(ex, ez); if (d < r && d > 1e-5) { p.x += ex / d * (r - d); p.z += ez / d * (r - d); hit = true } })
    return hit
  }
  /** Sichtlinientest für Kamera: Anteil 0..1 bis zur ersten Wand. */
  ray(x0: number, z0: number, x1: number, z1: number, y: number) {
    let best = 1; const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, r = Math.hypot(x1 - x0, z1 - z0) / 2 + 1, dx = x1 - x0, dz = z1 - z0
    this.near(mx, mz, r, y, (ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, q = dx * ez - dz * ex; if (Math.abs(q) < 1e-9) return; const t = ((ax - x0) * ez - (az - z0) * ex) / q, u = ((ax - x0) * dz - (az - z0) * dx) / q; if (t > 0 && t < best && u >= 0 && u <= 1) best = t }); return best
  }
}
let stamp = 0
export function deckY(d: { w: number; c: number; p: Float32Array }, x: number, z: number) {
  const p = d.p, hw = d.w / 2 + (d.c <= 7 ? 2 : 0) + .05; let best = -1e9
  for (let i = 0; i + 5 < p.length; i += 3) { const ax = p[i], az = p[i + 2], dx = p[i + 3] - ax, dz = p[i + 5] - az, l2 = dx * dx + dz * dz; if (l2 < 1e-6) continue; const t = ((x - ax) * dx + (z - az) * dz) / l2; if (t < -.02 || t > 1.02) continue; const o = Math.abs((x - ax) * dz - (z - az) * dx) / Math.sqrt(l2); if (o <= hw) best = Math.max(best, p[i + 1] + (p[i + 4] - p[i + 1]) * t + (o > d.w / 2 ? CURB : 0)) }
  return best
}
