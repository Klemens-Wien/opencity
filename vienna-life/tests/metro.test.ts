import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { Net, HL, STEP } from '../src/transit/net'
const net = new Net(JSON.parse(readFileSync('src/reise/metro.json', 'utf8')))
describe('Metro Dubai', () => {
  it('hat zwei Linien, 37 Stationen und zwei Umsteigeknoten', () => { expect(net.lines.map(l => l.id)).toEqual(['M1', 'M2']); expect(net.stops.length).toBe(37); for (const n of ['BurJuman', 'Union']) expect(net.stops.filter(s => s.n === n).map(s => s.line).sort().join(), n).toBe('M1,M2') })
  it('alle Hochstationen haben einen Lift, Tunnelstationen zwei Ausgänge', () => { for (const s of net.stops) { expect(s.side, s.n).toBe(true); if (s.k === 'u') { expect(s.ex!.length, s.n).toBe(2); expect(s.t - s.y, s.n).toBeGreaterThan(9) } else { expect(s.up, s.n).toBeTruthy(); expect(s.y - s.t, s.n).toBeGreaterThan(5.5); expect(s.y - s.t, s.n).toBeLessThan(20) } } })
  it('Stationen liegen gerade und eben', () => { for (const l of net.lines) for (const s of l.st) { const a = l.at(s.s - HL + STEP), b = l.at(s.s + HL - STEP), c = l.at(s.s); expect(Math.hypot((a.x + b.x) / 2 - c.x, (a.z + b.z) / 2 - c.z), s.n).toBeLessThan(.6); expect(Math.abs(a.y - b.y), s.n).toBeLessThan(.15) } })
  it('Züge fahren ohne Sprünge und ohne Zusammenstoß', () => { for (const l of net.lines) { let p = l.train(0, 0); for (let t = .5; t < l.cycle + 5; t += .5) { const q = l.train(0, t); expect(Math.abs(q.s - p.s)).toBeLessThan(12); p = q } for (let t = 0; t < l.H; t += 4) { const T = Array.from({ length: l.N }, (_, j) => l.train(j, t)); for (const a of T) for (const b of T) if (a.j < b.j && Math.abs(a.s - b.s) < 110) expect(Math.abs(a.lat - b.lat), `${l.id} ${t}`).toBeGreaterThan(1) } } })
  it('findet den Weg vom Creek zum Flughafen', () => { const r = net.route('Creek', 'Airport Terminal 3')!; expect(r.map(l => l.line)).toEqual(['M2', 'M1']); for (const a of net.names()) expect(net.route('BurJuman', a), a).not.toBeNull() })
})
