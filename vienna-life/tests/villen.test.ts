import { describe, expect, it } from 'vitest'
import { leinwand } from './leinwand'
import { makeSite, siteDef } from '../src/interior/sites'
import { STILE } from '../src/interior/villen'
leinwand()
const V = ['villa1', 'villa2', 'villa3', 'villa4'].map(id => makeSite(siteDef(id)))
describe('Villen', () => {
  it('haben je einen eigenen Stil', () => { const S = Object.values(STILE); expect(S).toHaveLength(4); for (const k of ['aussen', 'dach', 'lampe', 'eck', 'zimmer'] as const) expect(new Set(S.map(s => JSON.stringify(s[k]))).size, k).toBe(4) })
  it('zeigen alle Räume auf zwei Geschoßen, ohne dass sich Räume überschneiden', () => { for (const s of V) { expect(s.raeume.length, s.id).toBeGreaterThan(16); expect(s.raeume.filter(r => r.y! > 3).length).toBeGreaterThan(6); for (const a of s.raeume) for (const b of s.raeume) if (a !== b && a.y === b.y) expect(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > .1 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > .1, `${s.id}: ${a.name} und ${b.name}`).toBe(false) } })
  it('behalten alles, was man zu Hause tun kann', () => { for (const s of V) { for (const a of ['garage', 'sit', 'eat', 'pc', 'sleep', 'wardrobe', 'swim', 'shower']) expect(s.uses.some(u => u.act === a), `${s.id} ${a}`).toBe(true); expect(s.betten.length).toBeGreaterThan(1); for (const m of ['in', 'gate', 'garage']) expect(s.marks[m], m).toBeTruthy() } })
  it('lassen Einfahrt, Gehweg und Garage frei', () => { for (const s of V) for (const c of s.coll) { if (c.y0 > 1) continue; const auf = (x0: number, x1: number, z0: number, z1: number) => c.x1 > x0 && c.x0 < x1 && c.z1 > z0 && c.z0 < z1; expect(auf(-19.7, -12.3, -.5, 14.5), s.id + ' Einfahrt').toBe(false); expect(auf(-18.9, -10.3, 12, 15.1), s.id + ' Tor').toBe(false); expect(auf(-5.7, -4.3, -.5, 16), s.id + ' Weg').toBe(false); expect(auf(-19.2, -9.9, 17.9, 23.1), s.id + ' Garage').toBe(false) } })
  it('haben echte Bäume und blenden die Einrichtung in der Ferne aus', () => { for (const s of V) { expect(s.gruen.length).toBeGreaterThan(20); const n = (m: any) => m.geometry.attributes.position.count; expect(s.nah).toBeTruthy(); expect(n(s.nah)).toBeGreaterThan(n(s.group.children[0])) } })
})
