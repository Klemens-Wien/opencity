import { expect, test } from 'vitest'
import { CARS, NPC } from '../src/vehicles/data'
import { details } from '../src/vehicles/detail'
import { wheelGeometry } from '../src/vehicles/wheel'
test('Anbauteile sind vollständig, endlich und bleiben am Auto', () => {
  for (const m of [...CARS, ...NPC]) if (!m.hero) for (const lite of [false, true]) {
    const d = details(m, lite), n = d.pos.length / 3; expect(n, m.id).toBeGreaterThan(500); expect(d.nor.length).toBe(n * 3); expect(d.dat.length).toBe(n * 4); expect(d.pos.every(Number.isFinite) && d.nor.every(Number.isFinite), m.id).toBe(true); expect(d.idx.every(i => i >= 0 && i < n)).toBe(true)
    let bad = 0; for (let i = 0; i < n; i++) if (Math.abs(d.pos[i * 3]) > m.body.W / 2 + .3 || Math.abs(d.pos[i * 3 + 2]) > m.body.L / 2 + .12 || d.pos[i * 3 + 1] < .03 || d.pos[i * 3 + 1] > m.body.H + .15) bad++; expect(bad, m.id).toBe(0)
  }
})
test('Räder halten den Reifenradius ein', () => { for (const k of [0, 1, 2, 3, 4, 5]) for (const l of [0, 1]) { const p = wheelGeometry(k, .35, .25, l).getAttribute('position'); let r = 0; for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getY(i), p.getZ(i))); expect(r).toBeCloseTo(.35, 2) } })
