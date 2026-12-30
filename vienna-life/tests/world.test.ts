import { voraus } from '../src/game/sperre'
import { describe, expect, it, beforeAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Graph } from '../src/world/graph'
import { SITES, PLACES, makeSite, siteDef } from '../src/interior/sites'
import '../src/interior/houses'
import '../src/interior/orte'
import { PROPS, JOBS, BIZ } from '../src/game/state'
import { CARS } from '../src/vehicles/data'
// Zeichenfläche für Bilder und Tafeln: hier zählt nur die Begehbarkeit
const ctx: any = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? (_a: number, _b: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'canvas' ? {} : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
(globalThis as any).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) }
const g = new Graph()
beforeAll(() => { let b = readFileSync('public/world/roads.bin') as Buffer; if (b[0] === 0x1f) b = gunzipSync(b) as Buffer; g.set(JSON.parse(b.toString())) })
describe('Straßennetz', () => {
  it('findet Routen zwischen allen Schauplätzen', () => { const p0 = PLACES.start; for (const D of SITES) { const p = PLACES[D.place], r = g.route(p0.x, p0.z, p.x + p.nx * 6, p.z + p.nz * 6); if (D.id === 'start') continue; expect(r, D.id).toBeTruthy(); const d = Math.hypot(p.x - p0.x, p.z - p0.z); expect(r!.len, D.id).toBeGreaterThan(d * .8); expect(r!.len, D.id).toBeLessThan(d * 3 + 1500) } })
  it('Ampeln zeigen kreuzenden Richtungen nie gleichzeitig Grün', () => { for (const n of [...g.signals].slice(0, 60)) for (let t = 0; t < 44; t += .5) { const ax = (g as any).axis.get(n) ?? 0; expect((g.phase(n, ax, t) & 1) && (g.phase(n, ax + Math.PI / 2, t) & 1)).toBeFalsy() } })
  it('schiebt Stadtmöbel von der Fahrbahn', () => { const e = g.edges.find(q => q.c === 4 && q.len > 60 && !q.h)!, m = g.at(e, e.len / 2), p = new Float32Array([8, m.x + .3, 0, m.z, 0, 0, 14, m.x, 0, m.z, 0, 0]); g.offroad(p, m.x, m.z); if (p[0]) { const d = g.nearest(p[1], p[3], q => q.c >= 2 && q.c <= 7 && !q.h)!; expect(d.d).toBeGreaterThan(g.edges[d.e].w / 2) } expect(p[6]).toBe(14); expect(p[7]).toBeCloseTo(m.x, 2) })
})
describe('Räume', () => {
  it.each([...SITES.map(s => s.id), ...[10, 11, 12, 13, 14, 15, 16].flatMap(a => [3, 88, 201].map(n => ['o', 1800, 1750, 1700, 0, a, n, 60 + n].join('_')))])('%s: alle Interaktionen sind zu Fuß erreichbar', id => {
    const D = siteDef(id), s = makeSite(D), P = .2, B = s.bounds, y0 = s.y, start = D.plot ? s.marks.gate ?? { x: D.kind === 'villa' ? -5 : 0, z: 1.5 } : s.marks.in, key = (i: number, j: number, l: number) => (i + 500) * 4000 + (j + 500) * 4 + l; expect(start, 'Startpunkt').toBeTruthy()
    const st: [number, number, number][] = [[Math.round(start.x / P), Math.round(start.z / P), y0 + ((start as any).y ?? 0)], /* Aufzüge führen auf andere Ebenen */ ...s.uses.filter(u => u.act === 'heben').map(u => [Math.round(u.arg.x / P), Math.round(u.arg.z / P), y0 + u.arg.y] as [number, number, number])], seen = new Map<number, [number, number, number]>()
    while (st.length) { const [i, j, y] = st.pop()!, x = i * P, z = j * P; if (x < B[0] || x > B[1] || z < B[2] || z > B[3]) continue; const w = s.toWorld(x, z), q = { x: w[0], z: w[1] }; const h = s.height(q.x, q.z, y + .1); if (h === null || Math.abs(h - y) > .65) continue; const k = key(i, j, h > y0 + 2 ? 1 : h > y0 + 1 ? 2 : 0); if (seen.has(k)) continue; s.push(q, .28, h); const l = s.toLocal(q.x, q.z); if (Math.hypot(l[0] - x, l[1] - z) > .16) continue; seen.set(k, [x, z, h]); st.push([i + 1, j, h], [i - 1, j, h], [i, j + 1, h], [i, j - 1, h]) }
    expect(seen.size).toBeGreaterThan(80); const bad = s.uses.filter(u => u.act !== 'fuel' && ![...seen.values()].some(([x, z, h]) => Math.hypot(x - u.x, z - u.z) < u.r && Math.abs(y0 + u.y - 1 - h) < 1.4)).map(u => u.label); expect(bad).toEqual([])
  })
})
describe('Daten', () => {
  it('Verweise stimmen', () => { for (const p of PROPS) expect(siteDef(p.site)).toBeTruthy(); for (const j of JOBS) if (!j.at && !['taxi', 'unternehmer'].includes(j.id)) expect(siteDef(j.site), j.id).toBeTruthy(); for (const b of BIZ) expect(siteDef(b.site), b.id).toBeTruthy(); expect(new Set(CARS.map(c => c.id)).size).toBe(CARS.length) })
  it('jedes Auto wird in einem Autohaus verkauft', () => { const K = SITES.filter(s => s.kind === 'salon').map(s => s.id.replace('s_', '')); for (const c of CARS) expect(K, c.id).toContain(c.dealer) })
})
it('Straßensperren finden die Straße voraus, nicht dahinter', () => { let n = 0, weit = 0; for (const e of g.edges) { if (e.c > 5 || e.h || e.air || e.len < 60 || n >= 200) continue; n++; const p = g.at(e, e.len / 2), o = voraus(g, p.x, p.z, p.dx * 15, p.dz * 15, 150); if (!o) continue; weit++; expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeLessThan(215); expect(o.e.c).toBeLessThan(8); expect(Math.abs(Math.hypot(o.dx, o.dz) - 1)).toBeLessThan(.02) } expect(n).toBe(200); expect(weit).toBeGreaterThan(120) })
