/** U-Bahn-Netz: Trasse, Fahrplan und Routensuche. Reine Logik ohne Three.js und DOM. */
export const STEP = 7.5, HL = 58, CARS = 6, CL = 18.4, TL = CARS * CL, DOORS = [-6, 0, 6], DWELL = 17, TURN = 34, VMAX = 20, ACC = 1.1
export interface RawSt { n: string; s: number; x: number; z: number; yaw: number; y: number; t: number; k: 'u' | 'e'; ex?: [number, number, number, number][]; up?: [number, number] }
export interface Stop extends RawSt { id: string; line: string; i: number; side: boolean }
interface Seg { t0: number; t1: number; run: boolean; d: 0 | 1; a: number; b: number }
export interface TrainPos { s: number; v: number; d: 0 | 1; at: number; next: number; open: number; left: number; lat: number; ld: 0 | 1; key: number; j: number; line: Line }
const sm = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x) }
export class Line {
  id: string; c: string; out: [string[], string[]]; st: Stop[]; x: number[]; y: number[]; z: number[]; k: string; L: number; segs: Seg[] = []; cycle = 0; N = 0; H = 0; arr: [number[], number[]] = [[], []]
  constructor(id: string, r: any) {
    this.id = id; this.c = r.c; this.out = [r.out0, r.out1]; this.x = r.x; this.y = r.y; this.z = r.z; this.k = r.k; this.L = (r.x.length - 1) * STEP; this.st = r.st.map((s: RawSt, i: number) => ({ ...s, id: `ub_${id}_${i}`, line: id, i, side: id === 'U4' || id === 'U6' || id[0] === 'M' }))
    let t = 0; const n = this.st.length; for (const d of [0, 1] as const) { const o = d ? this.st.map((_, i) => n - 1 - i) : this.st.map((_, i) => i); for (let q = 0; q < n; q++) { const i = o[q], dw = q === n - 1 ? TURN : q === 0 ? 0 : DWELL; if (q > 0) { const T = this.time(o[q - 1], i); this.segs.push({ t0: t, t1: t + T, run: true, d, a: o[q - 1], b: i }); t += T } this.arr[d][i] = t; if (dw) { this.segs.push({ t0: t, t1: t + dw, run: false, d, a: i, b: i }); t += dw } } }
    this.cycle = t; this.N = Math.round(t / 78); this.H = t / this.N
  }
  time(a: number, b: number) { const d = Math.abs(this.st[b].s - this.st[a].s); return d > VMAX * VMAX / ACC ? d / VMAX + VMAX / ACC : 2 * Math.sqrt(d / ACC) }
  /** Lage auf der Trassenmitte, seitlich um lat (links in Richtung +s) versetzt */
  at(s: number, lat = 0) { const n = this.x.length, u = s / STEP, i = Math.max(0, Math.min(n - 2, Math.floor(u))), f = u - i, p = (A: number[]) => A[i] + (A[i + 1] - A[i]) * f, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 2), g = Math.max(0, Math.min(1, f)), t0 = this.dir(i), t1 = this.dir(Math.min(n - 2, i + 1)); void a; void b; const tx = t0[0] + (t1[0] - t0[0]) * g, tz = t0[1] + (t1[1] - t0[1]) * g, l = Math.hypot(tx, tz) || 1; return { x: p(this.x) + tz / l * lat, y: p(this.y), z: p(this.z) - tx / l * lat, yaw: Math.atan2(tx, tz) } }
  private dir(i: number): [number, number] { const a = Math.max(0, i - 1), b = Math.min(this.x.length - 1, i + 1), x = this.x[b] - this.x[a], z = this.z[b] - this.z[a], l = Math.hypot(x, z) || 1; return [x / l, z / l] }
  code(s: number) { return this.k[Math.max(0, Math.min(this.k.length - 1, Math.floor(s / STEP)))] }
  /** Abstand der Gleise von der Mitte: Mittelbahnsteige brauchen Platz */
  off(s: number) { let w = 0; for (const q of this.st) if (!q.side) { const a = Math.abs(s - q.s); if (a < HL + 70) w = Math.max(w, sm(1 - (a - HL - 3) / 62)) } return 1.95 + 3.7 * w }
  lat(s: number, d: 0 | 1) { let g = d ? 1 : -1; const n = this.st.length, e = d ? this.st[0].s + HL + 8 : this.st[n - 1].s - HL - 8, q = d ? e - s : s - e; if (q > -70) g *= 1 - 2 * sm((q + 70) / 70); return g * this.off(s) }
  train(j: number, t: number): TrainPos {
    const C = this.cycle; let u = (t + j * this.H) % C; if (u < 0) u += C; let lo = 0, hi = this.segs.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.segs[m].t0 <= u) lo = m; else hi = m - 1 } const g = this.segs[lo], T = g.t1 - g.t0, e = u - g.t0, key = Math.floor((t + j * this.H) / C) * 1000 + lo
    if (!g.run) { const term = T > DWELL + 1, sB = this.st[g.a].s, op = Math.min(sm((e - .8) / 1.1), sm((T - e - 1.4) / 1.1)), end = g.d ? 0 : this.st.length - 1; return { s: sB, v: 0, d: term ? (1 - g.d) as 0 | 1 : g.d, at: g.a, next: term ? (g.a === end ? end + (g.d ? 1 : -1) : g.a) : g.a + (g.d ? -1 : 1), open: op, left: T - e, lat: this.lat(sB, g.d), ld: g.d, key, j, line: this } }
    const a = this.st[g.a].s, b = this.st[g.b].s, D = Math.abs(b - a), sg = b > a ? 1 : -1, V = Math.min(VMAX, Math.sqrt(D * ACC)), ta = V / ACC; let x: number, v: number; if (e < ta) { x = .5 * ACC * e * e; v = ACC * e } else if (e > T - ta) { const r = T - e; x = D - .5 * ACC * r * r; v = ACC * r } else { x = .5 * ACC * ta * ta + V * (e - ta); v = V } const s = a + sg * x; return { s, v: v * sg, d: g.d, at: -1, next: g.b, open: 0, left: T - e, lat: this.lat(s, g.d), ld: g.d, key, j, line: this }
  }
  /** Sekunden bis zu den nächsten Abfahrten; 0 = Zug steht in der Station */
  next(i: number, d: 0 | 1, t: number, n = 2) { const first = d ? this.st.length - 1 : 0, last = d ? 0 : this.st.length - 1; if (i === last) return []; const A = i === first ? this.arr[(1 - d) as 0 | 1][i] : this.arr[d][i], dw = i === first ? TURN : DWELL, C = this.cycle, L: number[] = []; for (let j = 0; j < this.N; j++) { let u = (A - (t + j * this.H)) % C; if (u < 0) u += C; if (C - u < dw - 1.5) u = 0; L.push(u) } return L.sort((a, b) => a - b).slice(0, n) }
  term(d: 0 | 1) { const o = this.out[d ? 0 : 1]; return o.length ? (d ? o[0] : o[o.length - 1]) : this.st[d ? 0 : this.st.length - 1].n }
  endHere(d: 0 | 1) { return this.st[d ? 0 : this.st.length - 1].n }
}
export interface Leg { line: string; from: Stop; to: Stop; d: 0 | 1; t: number }
export class Net {
  lines: Line[]; by: Record<string, Line> = {}; stops: Stop[] = []; private adj = new Map<string, [string, number][]>()
  constructor(raw: any) { this.lines = Object.keys(raw).map(k => new Line(k, raw[k])); for (const l of this.lines) { this.by[l.id] = l; this.stops.push(...l.st) } const add = (a: Stop, b: Stop, t: number) => { for (const [p, q] of [[a, b], [b, a]]) { if (!this.adj.has(p.id)) this.adj.set(p.id, []); this.adj.get(p.id)!.push([q.id, t]) } }; for (const l of this.lines) l.st.forEach((s, i) => { if (i) add(l.st[i - 1], s, l.time(i - 1, i) + DWELL) }); for (const a of this.stops) for (const b of this.stops) if (a.id < b.id && a.n === b.n) add(a, b, 75) }
  stop(id: string) { return this.stops.find(s => s.id === id) }
  /** Umsteigemöglichkeiten in derselben Station */
  xfer(s: Stop) { return this.stops.filter(q => q.n === s.n && q.line !== s.line) }
  names() { return [...new Set(this.stops.map(s => s.n))].sort((a, b) => a.localeCompare(b, 'de')) }
  nearest(x: number, z: number) { let b = this.stops[0], bd = 1e18; for (const s of this.stops) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; b = s } } return { s: b, d: Math.sqrt(bd) } }
  route(from: string, to: string): Leg[] | null {
    const D = new Map<string, number>(), P = new Map<string, string>(), Q = new Set<string>(); for (const s of this.stops) if (s.n === from) { D.set(s.id, 0); Q.add(s.id) } let end = ''; while (Q.size) { let u = '', d = 1e9; for (const q of Q) if (D.get(q)! < d) { d = D.get(q)!; u = q } Q.delete(u); if (this.stop(u)!.n === to) { end = u; break } for (const [v, w] of this.adj.get(u) ?? []) if (d + w < (D.get(v) ?? 1e9)) { D.set(v, d + w); P.set(v, u); Q.add(v) } }
    if (!end) return null; const I = [end]; while (P.has(I[0])) I.unshift(P.get(I[0])!); const S = I.map(i => this.stop(i)!), L: Leg[] = []; for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i]; if (a.line !== b.line) continue; const t = this.by[a.line].time(a.i, b.i) + DWELL, q = L[L.length - 1]; if (q && q.line === a.line && q.to === a) { q.to = b; q.t += t } else L.push({ line: a.line, from: a, to: b, d: b.i > a.i ? 0 : 1, t }) } return L
  }
}
export const fmtWait = (s: number) => s <= 0 ? 'steht' : s < 20 ? 'fährt ein' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} min`
