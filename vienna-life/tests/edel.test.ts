import { describe, expect, it } from 'vitest'
import { leinwand } from './leinwand'
leinwand()
import '../src/interior/orte'
import { PLACES, makeSite, siteDef, type Place } from '../src/interior/sites'
import { KABINE } from '../src/interior/jets'
import { CRAFT } from '../src/air/data'
/** Von marks.in aus zu Fuß erreichbare Felder */
const weg = (s: any, x0: number, x1: number, z0: number, z1: number) => { const q = .2, frei = (x: number, z: number) => x > x0 && x < x1 && z > z0 && z < z1 && !s.coll.some((c: any) => c.y0 < 1.5 && c.y1 > .35 && x > c.x0 - .2 && x < c.x1 + .2 && z > c.z0 - .2 && z < c.z1 + .2), K = (i: number, j: number) => i * 9999 + j, m = s.marks.in, L = [[Math.round(m.x / q), Math.round(m.z / q)]], G = new Set([K(L[0][0], L[0][1])]), P: [number, number][] = []; while (L.length) { const [i, j] = L.pop()!; P.push([i * q, j * q]); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(i + a, j + b); if (!G.has(k) && frei((i + a) * q, (j + b) * q)) { G.add(k); L.push([i + a, j + b]) } } } return P }
const erreichbar = (s: any, D: any) => { const P = weg(s, -D.w / 2, D.w / 2, 0, D.d); return s.uses.filter((u: any) => !P.some(([x, z]) => Math.hypot(x - u.x, z - u.z) < u.r)).map((u: any) => u.label) }
describe('Edle Ausstattung', () => {
  for (const id of ['s_nero', 's_rosso', 's_palais', 's_premium', 'hangar', 'gacenter', 'boutique', 'bank']) it(`${id}: jeder Punkt ist zu Fuß erreichbar`, () => { const D = siteDef(id); expect(erreichbar(makeSite(D), D)).toEqual([]) })
  for (const m of CRAFT.filter(c => c.kind === 'jet' && c.edel)) it(`Kabine der ${m.name}: durchgehend begehbar`, () => { PLACES.kabine ??= { ...PLACES.gacenter } as Place; KABINE.id = m.id; const D = siteDef('kabine'), s = makeSite(D); expect(erreichbar(s, D)).toEqual([]); expect(s.uses.map(u => u.act)).toEqual(expect.arrayContaining(['kabineraus', 'kabineflug', 'bar', 'sit'])); expect(s.raeume.length).toBe(({ imperial: 5, aurora: 4, pfeil: 2 } as Record<string, number>)[m.id] ?? 1) })
})
