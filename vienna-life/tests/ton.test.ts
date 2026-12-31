import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { kennung, klang, lage, saetze, stumm } from '../src/game/satz'
import { NACHRICHT, SENDER, VERKEHR, WERBUNG, WETTER } from '../src/game/radiotexte'
import { STATIONS } from '../src/game/audio'
const b = readFileSync('public/ton1/stimmen2.bin'), n = b.readUInt32LE(0), I = JSON.parse(b.subarray(4, 4 + n).toString()) as Record<string, [number, number]>
const fehlt = (g: string, t: string) => saetze(t).filter(s => !I[g + kennung(s)])
describe('Stimmen und Radio', () => {
  it('zerlegt Texte in Sätze', () => { expect(saetze('Nächste Station: Karlsplatz. Umsteigen zu U2 und U4.')).toEqual(['Nächste Station:', 'Karlsplatz.', 'Umsteigen zu U2 und U4.']); expect(saetze('Er kostet 2.600 Euro. Na gut!')).toHaveLength(2) })
  it('ordnet Stimmlagen zu', () => { for (const w of ['Würstelfrau', 'Geigerin', 'Hanna', 'Frau Lehner', 'Durchsage', 'Inspektorin Novak']) expect(lage(w), w).toBe('f'); for (const m of ['Fiakerfahrer', 'Polier', 'Herr Radić', 'Lukas Gruber', 'Viktor Arndt', 'Marko Huber', 'Fahrer:in']) expect(lage(m), m).toBe('m'); expect(stumm('Tafel')).toBe(true); expect(klang('Hanna')).toBe(klang('Hanna')); expect(klang('x')).toBeGreaterThan(.92); expect(klang('x')).toBeLessThan(1.08) })
  it('hat für jede Radiomoderation eine Aufnahme', () => { for (const S of Object.values(SENDER)) for (const t of [...S.plausch, ...S.T.map(q => q[2]), S.motto + '.']) expect(fehlt(S.g, t)).toEqual([]); for (const t of [...VERKEHR, ...NACHRICHT.map(q => q[1]), ...Object.values(WETTER).flat()]) expect(fehlt('f', t)).toEqual([]); for (const t of WERBUNG) expect(fehlt('m', t)).toEqual([]) })
  it('hat für jeden Sender Musik auf der Platte', () => { for (const s of STATIONS) if (s !== 'aus') for (const [d] of SENDER[s].T) expect(existsSync(`public/ton1/${d}.bin`), d).toBe(true); for (const d of ['akkordeon', 'geige', 'gitarre']) expect(existsSync(`public/ton1/${d}.bin`)).toBe(true) })
  it('packt gültige Ausschnitte', () => { const L = Object.values(I); expect(L.length).toBeGreaterThan(1500); for (const [o, l] of L) { expect(4 + n + o + l).toBeLessThanOrEqual(b.length); expect(l).toBeGreaterThan(100) } })
})
