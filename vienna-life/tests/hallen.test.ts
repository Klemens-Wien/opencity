import { expect, test } from 'vitest'
import { leinwand } from './leinwand'
import * as THREE from 'three'
import { Site } from '../src/interior/build'
import { siteDef, makeSite } from '../src/interior/sites'
import { HALLEN } from '../src/interior/hallen'
import { PROPS } from '../src/game/state'
import '../src/interior/heime'
leinwand()
/** Flutet den Boden ab dem Eingang */
const flut = (s: Site) => { const seen = new Map<string, [number, number, number]>(), q: [number, number, number][] = [[s.marks.in.x, s.marks.in.z, 0]], d = .25; while (q.length) { const [x, z, y] = q.pop()!, k = Math.round(x / d) + '_' + Math.round(z / d) + '_' + Math.round(y); if (seen.has(k)) continue; const [X, Z] = s.toWorld(x, z), p = { x: X, z: Z }; s.push(p, .28, s.y + y); if (Math.hypot(p.x - X, p.z - Z) > .1) continue; const h = s.height(X, Z, s.y + y + .1); if (h === null) continue; seen.set(k, [x, z, h - s.y]); for (const [a, b] of [[d, 0], [-d, 0], [0, d], [0, -d]]) q.push([x + a, z + b, h - s.y]) } return [...seen.values()] }
test('Prunkhallen nur in den Luxusadressen, gewöhnliche Häuser bleiben schlicht', () => {
  expect(Object.keys(HALLEN).sort()).toEqual(['as_pent', 'db_marina', 'db_sky', 'en_pent', 'graben', 'hk_loft', 'hk_pent', 'hk_sky', 'kb_pent', 'lc_pent', 'ld_pent', 'ld_sky', 'ny_loft', 'ny_pent', 'ny_sky', 'pa_loft', 'pa_pent', 'penthouse', 'ph_garten', 'ph_loft', 'ph_ring', 'ph_sky', 'rv_hafen', 'rv_nizza', 'rv_sky', 'zh_pent', 'zh_sky'])
  for (const p of PROPS) { const D = siteDef('lob_' + p.id); if (!D) continue; if (HALLEN[p.id]) { expect(p.price, p.id).toBeGreaterThan(1.5e6); expect(D.d).toBeGreaterThanOrEqual(20) } else expect(D.d, p.id).toBeLessThan(15) }
})
test.each(Object.keys(HALLEN))('%s: Eingang frei, alles zu Fuß erreichbar, Personal steht frei', id => {
  const s = makeSite(siteDef('lob_' + id)), F = flut(s); expect(F.length).toBeGreaterThan(900)
  expect(s.uses.filter(u => !F.some(([x, z, h]) => Math.hypot(x - u.x, z - u.z) < u.r && Math.abs(u.y - 1 - h) < 1.3)).map(u => u.label)).toEqual([])
  expect(F.some(([x, z]) => Math.hypot(x - s.marks.lift.x, z - s.marks.lift.z) < .4)).toBe(true)
  for (const n of s.npc.filter(n => !n.clip)) { const [X, Z] = s.toWorld(n.x, n.z), p = { x: X, z: Z }; s.push(p, .2, s.y); expect(Math.hypot(p.x - X, p.z - Z), id + ' ' + n.role).toBeLessThan(.12) }
  let t = 0; s.group.traverse(o => { if (o instanceof THREE.Mesh) t += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 }); console.log(id, 'Dreiecke', Math.round(t), 'Lampen', s.lamps.length); expect(t).toBeLessThan(230000)
})
