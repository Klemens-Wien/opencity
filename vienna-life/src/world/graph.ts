import { WELT } from '../reise/ziel'
import { bin } from '../core/assets'
export interface Edge { a: number; b: number; c: number; one: boolean; w: number; name: string; p: number[]; h?: number[]; len: number; cum: number[]; /** Flugbetriebsfläche: keine Passanten, kein Straßenverkehr */ air?: boolean }
export const C = { motorway: 0, trunk: 1, primary: 2, secondary: 3, tertiary: 4, residential: 5, living: 6, unclassified: 7, service: 8, tram: 9, ped: 10 }
export const LIMIT = [130, 80, 50, 50, 50, 30, 20, 50, 15, 45, 0]
/** Straßennetz mit räumlichem Index, Ampelphasen und Routenplanung. */
export class Graph {
  nodes: number[][] = []; edges: Edge[] = []; adj: number[][] = []; signals = new Set<number>(); private cell = new Map<number, number[]>(); private axis = new Map<number, number>()
  async load() { this.set(JSON.parse(new TextDecoder().decode(await bin(WELT.ordner + '/roads.bin')))) }
  set(d: any) {
    this.nodes = d.nodes; this.signals = new Set(d.signals); this.adj = this.nodes.map(() => [])
    this.edges = d.edges.map((e: any[], i: number) => { const p = e[6] as number[], cum = [0]; for (let k = 2; k < p.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1])); this.adj[e[0]].push(i); if (e[1] !== e[0]) this.adj[e[1]].push(i); return { a: e[0], b: e[1], c: e[2], one: !!e[3], w: e[4], name: d.names[e[5]] ?? '', p, h: e[7], len: cum[cum.length - 1], cum } })
    this.edges.forEach((e, i) => { const s = new Set<number>(); for (let k = 0; k + 3 < e.p.length; k += 2) { const n = Math.ceil(Math.hypot(e.p[k + 2] - e.p[k], e.p[k + 3] - e.p[k + 1]) / 30) || 1; for (let j = 0; j <= n; j++) s.add(this.key(e.p[k] + (e.p[k + 2] - e.p[k]) * j / n, e.p[k + 1] + (e.p[k + 3] - e.p[k + 1]) * j / n)) } for (const q of s) { let l = this.cell.get(q); if (!l) this.cell.set(q, l = []); l.push(i) } })
    for (const n of this.signals) { let best = -1, a = 0; for (const i of this.adj[n]) { const e = this.edges[i]; if (e.c > 8) continue; const q = 100 - e.c * 10 + e.w; if (q > best) { best = q; a = this.dirAt(e, n) } } this.axis.set(n, a) }
    // Größter Teil des Netzes, in dem jede Kante von jeder anderen aus erreichbar ist
    const walk = (n0: number, back: boolean) => { const s = new Set([n0]), Q = [n0]; while (Q.length) { const n = Q.pop()!; for (const i of this.adj[n]) { const e = this.edges[i]; if (e.c > 8 || e.one && (back ? e.b : e.a) !== n) continue; const o = e.a === n ? e.b : e.a; if (!s.has(o)) { s.add(o); Q.push(o) } } } return s }; const big = this.edges.reduce((b, e, i) => e.c < 4 && !e.one && e.len > this.edges[b].len ? i : b, 0), F = walk(this.edges[big].a, false), K = walk(this.edges[big].a, true); this.edges.forEach(e => { if (e.c <= 8 && F.has(e.a) && F.has(e.b) && K.has(e.a) && K.has(e.b)) this.main.add(e) })
  }
  private main = new Set<Edge>()
  private key(x: number, z: number) { return (Math.floor(x / 60) + 4096) * 8192 + Math.floor(z / 60) + 4096 }
  /** Winkel (cos=x, sin=z), mit dem die Kante den Knoten verlässt */
  dirAt(e: Edge, n: number) { const p = e.p, k = p.length; return n === e.a ? Math.atan2(p[3] - p[1], p[2] - p[0]) : Math.atan2(p[k - 3] - p[k - 1], p[k - 4] - p[k - 2]) }
  at(e: Edge, s: number, out = { x: 0, z: 0, dx: 1, dz: 0, h: undefined as number | undefined }) { s = Math.min(Math.max(s, 0), e.len); let i = 0; while (i < e.cum.length - 2 && e.cum[i + 1] < s) i++; const l = e.cum[i + 1] - e.cum[i] || 1, t = (s - e.cum[i]) / l, p = e.p; out.dx = (p[i * 2 + 2] - p[i * 2]) / l; out.dz = (p[i * 2 + 3] - p[i * 2 + 1]) / l; out.x = p[i * 2] + out.dx * l * t; out.z = p[i * 2 + 1] + out.dz * l * t; out.h = e.h ? e.h[i] + (e.h[i + 1] - e.h[i]) * t : undefined; return out }
  near(x: number, z: number, r: number) { const s = new Set<number>(), n = Math.ceil(r / 60); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const e of this.cell.get(this.key(x + i * 60, z + j * 60)) ?? []) s.add(e); return s }
  /** Straßenname in der Nähe */
  name(x: number, z: number) { const n = this.nearest(x, z, e => e.c !== 9 && !!e.name, 120); return n ? this.edges[n.e].name : '' }
  nearest(x: number, z: number, ok: (e: Edge) => boolean = e => e.c <= 8, r = 120) {
    let best = { e: -1, s: 0, d: 1e9 }; for (const i of this.near(x, z, r)) { const e = this.edges[i]; if (!ok(e)) continue; const p = e.p; for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l2 = dx * dx + dz * dz || 1, t = Math.min(1, Math.max(0, ((x - p[k]) * dx + (z - p[k + 1]) * dz) / l2)), d = Math.hypot(x - p[k] - dx * t, z - p[k + 1] - dz * t); if (d < best.d) best = { e: i, s: e.cum[k / 2] + Math.sqrt(l2) * t, d } } } return best.e < 0 ? null : best
  }
  /** Schiebt feste Objekte (6er-Tupel: Typ,x,y,z,Winkel,Var) von Fahrbahnen an den Rand; was keinen Platz findet, entfällt. */
  offroad(p: Float32Array, cx: number, cz: number) {
    const L: [number, number, number, number, number][] = []; for (const i of this.near(cx, cz, 190)) { const e = this.edges[i]; if (e.c < 2 || e.c > 7 || e.h) continue; for (let k = 0; k + 3 < e.p.length; k += 2) L.push([e.p[k], e.p[k + 1], e.p[k + 2] - e.p[k], e.p[k + 3] - e.p[k + 1], e.w / 2]) } let out = 0
    for (let i = 0; i < p.length; i += 6) { const t = p[i]; if (t === 14 || t === 0) continue; const m = t === 8 ? 1.7 : t === 5 || t === 10 || t === 17 ? 1.3 : t === 1 ? .7 : .45; let bad = false; for (let n = 0; n < 4; n++) { bad = false; const x = p[i + 1], z = p[i + 3]; let q: typeof L[0] | null = null, bd = 0, bx = 0, bz = 0; for (const s of L) { if (Math.abs(x - s[0] - s[2] / 2) > Math.abs(s[2]) / 2 + 14 || Math.abs(z - s[1] - s[3] / 2) > Math.abs(s[3]) / 2 + 14) continue; const u = Math.min(1, Math.max(0, ((x - s[0]) * s[2] + (z - s[1]) * s[3]) / (s[2] * s[2] + s[3] * s[3] || 1))), dx = x - s[0] - s[2] * u, dz = z - s[1] - s[3] * u, d = Math.hypot(dx, dz), over = s[4] + m - d; if (over > .02 && over > bd) { bd = over; q = s; bx = dx / (d || 1); bz = dz / (d || 1); if (d < .05) { const l = Math.hypot(s[2], s[3]) || 1; bx = -s[3] / l; bz = s[2] / l } } } if (!q) break; bad = true; if (n < 3) { p[i + 1] += bx * (bd + .03); p[i + 3] += bz * (bd + .03) } } if (bad) { p[i] = 0; out++ } }
    return out
  }
  /** Ampelbild: Bit 0 grün, 1 gelb, 2 rot. ang = Fahrtrichtung zum Knoten. */
  phase(n: number, ang: number, t: number): number { const g = Math.abs(Math.cos(ang - (this.axis.get(n) ?? 0))) > .7 ? 0 : 1, T = 44, u = (t + (n * 17) % T + g * T / 2) % T; return u < 16 ? 1 : u < 18.5 ? (Math.floor(u * 2) % 2 ? 1 : 0) || 1 : u < 21 ? 2 : u < T - 1.5 ? 4 : 6 }
  /** Fahrweg von jedem Knoten im Umkreis bis zum Ziel, rückwärts vom Ziel aus gerechnet */
  field(x: number, z: number, max = 1100, cl = 8): Map<number, number> {
    const D = new Map<number, number>(), T = this.nearest(x, z, e => e.c <= cl && !e.h, 200); if (!T) return D; const t = this.edges[T.e], H = new Heap(), done = new Set<number>(), put = (n: number, d: number) => { if (d < max && d < (D.get(n) ?? 1e9)) { D.set(n, d); H.push(d, n) } }; put(t.a, T.s); if (!t.one) put(t.b, t.len - T.s)
    while (H.size) { const n = H.pop(), d = D.get(n)!; if (done.has(n)) continue; done.add(n); for (const i of this.adj[n]) { const e = this.edges[i]; if (e.c > cl || e.one && e.b !== n) continue; put(e.a === n ? e.b : e.a, d + e.len * (e.c === 8 ? 2 : 1)) } } return D
  }
  /** A* über befahrbare Kanten; liefert Punktliste */
  route(x0: number, z0: number, x1: number, z1: number, maxN = 60000): { pts: [number, number][]; len: number } | null {
    const ok = (e: Edge) => e.c <= 8, near = (e: Edge) => this.main.has(e), S = this.nearest(x0, z0, near, 300), T = this.nearest(x1, z1, near, 300); if (!S || !T) return null; const se = this.edges[S.e], te = this.edges[T.e]
    const cut = (e: Edge, s0: number, s1: number): [number, number][] => { const o: [number, number][] = [], a = this.at(e, s0); o.push([a.x, a.z]); if (s1 > s0) { for (let i = 0; i < e.cum.length; i++) if (e.cum[i] > s0 && e.cum[i] < s1) o.push([e.p[i * 2], e.p[i * 2 + 1]]) } else for (let i = e.cum.length - 1; i >= 0; i--) if (e.cum[i] < s0 && e.cum[i] > s1) o.push([e.p[i * 2], e.p[i * 2 + 1]]); const b = this.at(e, s1); o.push([b.x, b.z]); return o }
    const dd = Math.hypot(x1 - x0, z1 - z0); if (dd < 45) return { pts: [[x0, z0], [x1, z1]], len: dd }
    if (S.e === T.e && (!se.one || T.s >= S.s)) return { pts: cut(se, S.s, T.s), len: Math.abs(T.s - S.s) }
    const g = new Map<number, number>(), from = new Map<number, number>(), H = new Heap(), h = (n: number) => Math.hypot(this.nodes[n][0] - x1, this.nodes[n][1] - z1) / 22, sp = (e: Edge) => LIMIT[e.c] / 3.6 * (e.c === 8 ? .5 : .8)
    const push = (n: number, c: number, f: number) => { if (c < (g.get(n) ?? 1e12)) { g.set(n, c); from.set(n, f); H.push(c + h(n), n) } }; push(se.b, (se.len - S.s) / sp(se), -1 - S.e); if (!se.one) push(se.a, S.s / sp(se), -1 - S.e)
    let end = -1, bestC = 1e12, n = 0; const seen = new Set<number>()
    while (H.size && n++ < maxN) { const q = H.pop(); if (seen.has(q)) continue; seen.add(q); const c = g.get(q)!; if (c >= bestC) break; if (q === te.a || q === te.b && !te.one) { const k = c + (q === te.a ? T.s : te.len - T.s) / sp(te); if (k < bestC) { bestC = k; end = q } } for (const i of this.adj[q]) { const e = this.edges[i]; if (!ok(e) || e.one && e.a !== q) continue; const o = e.a === q ? e.b : e.a; push(o, c + e.len / sp(e) + (this.signals.has(o) ? 4 : 1), i) } }
    if (end < 0) return null; const list: number[] = []; let q = end; for (;;) { const f = from.get(q)!; if (f < 0) break; list.push(f); const e = this.edges[f]; q = e.a === q ? e.b : e.a } let pts = cut(se, S.s, q === se.b ? se.len : 0); for (const i of list.reverse()) { const e = this.edges[i], fwd = e.a === q; pts = pts.concat(cut(e, fwd ? 0 : e.len, fwd ? e.len : 0).slice(1)); q = fwd ? e.b : e.a } pts = pts.concat(cut(te, q === te.a ? 0 : te.len, T.s).slice(1)); let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { pts, len }
  }
}
class Heap { k: number[] = []; v: number[] = []; get size() { return this.k.length } push(a: number, b: number) { let i = this.k.length; this.k.push(a); this.v.push(b); while (i) { const p = (i - 1) >> 1; if (this.k[p] <= a) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p } this.k[i] = a; this.v[i] = b } pop() { const r = this.v[0], a = this.k.pop()!, b = this.v.pop()!, n = this.k.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && this.k[c + 1] < this.k[c]) c++; if (this.k[c] >= a) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c } this.k[i] = a; this.v[i] = b } return r } }
