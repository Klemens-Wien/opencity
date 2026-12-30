import { beforeAll, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { Graph } from '../src/world/graph'
import { Traffic, type Agent, type Obst } from '../src/vehicles/traffic'
import { CARS, NPC } from '../src/vehicles/data'
import { profile } from '../src/vehicles/body'
import { BIKES } from '../src/vehicles/bikes'
import { Sicht, Weiche, tiefe, type Hind, type Lage } from '../src/vehicles/weiche'
const G = new Graph(); beforeAll(() => { let b = readFileSync('public/world/roads.bin') as Buffer; if (b[0] === 0x1f) b = gunzipSync(b) as Buffer; G.set(JSON.parse(b.toString())) })
/** Verkehr ohne Grafik: nur Fahrlogik auf dem echten Straßennetz */
function verkehr(max: number, seed: number, nurRad = false) {
  const t = Object.create(Traffic.prototype) as any; let x = seed; Object.assign(t, { g: G, max, agents: [], types: [], uid: 1, parked: new Map(), gone: new Set(), time: 0, onHonk() {}, onHit() {}, menschen: () => false, chase: null, fd: new Map(), fd2: new Map(), fdT: 0, goal: -1, goal2: -1, vor: { x: 0, z: 0 }, enabled: true, R: () => (x = x * 16807 % 2147483647) / 2147483647, o: [0, 0, 0], Si: new Sicht(), nah: [], fremd: [], kx: 0, kz: 0, bx: 0, bz: 1, gr: { at: () => ({ y: 0, surf: 0 }), ray: () => 1, pushCircle: () => false, surface: () => 0 } })
  const M: [any, number][] = [[CARS[0], 14], [CARS[1], 20], [CARS[3], 9], [CARS[4], 13], [CARS[5], 9], [CARS[2], 9], [CARS[7], 5], [CARS[9], 2], [CARS[13], 1.5], [NPC[0], 11], [NPC[1], 1.6], [NPC[2], 1.3], [NPC[3], 3], [NPC[NPC.length - 1], 0]]; for (const [m, w] of M) { const q = profile(m.body); t.types.push({ m, w: nurRad ? w * .5 : w, zf: q.zf, zb: q.zb }) } for (const [i, d] of BIKES.entries()) t.types.push({ m: d.m, w: [3.4, 3, 2.2, 2.4][i] * (nurRad ? 6 : 1), zf: d.m.body.L * .3, zb: -d.m.body.L * .3 }); void THREE; return t as Traffic
}
/** Größte Überschneidung zweier Fahrzeuge */
function stoss(L: Agent[]) { let m = 0, wer = ''; for (const a of L) { if (a.t === 13) continue; const H = L.filter(b => b !== a && Math.abs(b.x - a.x) + Math.abs(b.z - a.z) < 60).flatMap(b => b.hs ?? []); const t = tiefe(H, a.x, a.z, a.yaw, a.m.body.L / 2, a.m.body.W / 2); if (t > m) { m = t; wer = `${a.id}/${a.t} ${a.x.toFixed(0)},${a.z.toFixed(0)}` } } return { m, wer } }
test('Niemand fährt durch ein anderes Fahrzeug, der Verkehr bleibt in Bewegung', () => {
  for (const [x, z, seed, rad] of [[-120, 420, 11, false], [900, 300, 77, true], [-1500, 200, 5, false]] as const) {
    const T = verkehr(46, seed, rad); let schlimm = 0, wer = '', weg = 0, n = 0, bad = 0, ticks = 0; for (let i = 0; i < 30 * 100; i++) { T.update(1 / 30, i / 30, x, z, 0, 1, 1, [], i === 0); if (i < 60) continue; for (const a of T.agents) { weg += Math.abs(a.v) / 30; n++ } if (i % 3 === 0) { const s = stoss(T.agents); ticks++; if (s.m > .3) bad++; if (s.m > schlimm) { schlimm = s.m; wer = s.wer + ' t=' + (i / 30).toFixed(1) } } }
    const v = weg / n * 30; console.log({ x, z, schlimm: +schlimm.toFixed(2), wer, bad, ticks, v: +v.toFixed(2), n: T.agents.length, steht: T.agents.filter(a => (a.stuck ?? 0) > 10).length }); expect(v).toBeGreaterThan(2.4); expect(bad / ticks).toBeLessThan(.02)
  }
}, 60000)
const gerade = (S: Sicht, x: number, z: number, von: number, bis: number) => S.lies(von, bis, (d, o) => { o[0] = x; o[1] = z + d; return o })
/** Ein Auto auf gerader Straße hinter etwas Langsamem */
function fahr(H: (t: number) => Hind[], sek = 30) { const W = new Weiche(), S = new Sicht(), hl = 2.2, hw = .92; let z = 0, v = 8, q = 0, max = 0; for (let i = 0; i < sek * 60; i++) { const h = H(i / 60).filter(k => Math.abs(k.z - z) < 90), L: Lage = { v, lim: 13, hl, hw, li: 5, re: 2 }; gerade(S, 0, z, -hl - 3, Math.min(56, 12 + v * 3.2) + hl); const g = W.luecke(S, h, L); W.denk(S, h, L, g, 1 / 60, () => true); const soll = Math.min(13, Math.sqrt(g.vl ** 2 + 5.6 * Math.max(0, g.gap - 1.5))); v += Math.max(-7.5 / 60, Math.min(3 / 60, soll - v)); if (W.rueck > 0) { v = -1.3; W.rueck -= 1.3 / 60 } z += v / 60; W.roll(v, 1 / 60); q = Math.min(q, W.sh); max = Math.max(max, tiefe(h, -W.sh, z, 0, hl, hw)) } return { z, v, q, sh: W.sh, max } }
test('Ein Fahrrad wird mit Abstand überholt, danach geht es zurück auf die eigene Spur', () => { const r = fahr(t => [{ x: -1.1, z: 40 + t * 4.5, yaw: 0, hl: .9, hw: .3, v: 4.5, art: 1 }]); expect(r.z).toBeGreaterThan(40 + 30 * 4.5 + 30); expect(r.q).toBeLessThan(-.5); expect(r.max).toBe(0); expect(Math.abs(r.sh)).toBeLessThan(.1) })
test('Bei Gegenverkehr wird gewartet, erst danach überholt', () => {
  const W = new Weiche(), S = new Sicht(), L: Lage = { v: 0, lim: 13, hl: 2.2, hw: .92, li: 5, re: 2 }, steht: Hind = { x: 0, z: 12, yaw: 0, hl: 2.2, hw: .9, v: 0, art: 3 }, gegen: Hind = { x: 2.8, z: 60, yaw: Math.PI, hl: 2.2, hw: .9, v: 12, art: 0 }
  gerade(S, 0, 0, -5.2, 40); for (let i = 0; i < 180; i++) W.denk(S, [steht, gegen], L, W.luecke(S, [steht, gegen], L), 1 / 60, () => false); expect(W.ziel).toBe(0); for (let i = 0; i < 180; i++) W.denk(S, [steht], L, W.luecke(S, [steht], L), 1 / 60, () => false); expect(W.ziel).toBeLessThan(-1.5)
})
test('Wo kein Platz ist, bleibt das Auto stehen und fährt nicht hindurch', () => { const r = fahr(() => [{ x: 0, z: 60, yaw: Math.PI / 2, hl: 8, hw: 1.2, v: 0, art: 3 }], 40); expect(r.z).toBeLessThan(57); expect(r.max).toBe(0) })
void 0 as unknown as Obst
