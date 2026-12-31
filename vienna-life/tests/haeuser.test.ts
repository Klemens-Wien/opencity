import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, test } from 'vitest'
import { Haeuser, bauzeit } from '../src/world/haeuser'
const d = JSON.parse(gunzipSync(readFileSync('public/world/haus.bin')).toString()), H = new Haeuser(); H.set(d)
test('Stadtführer kennt die Häuser der Stadt', () => { expect(H.n).toBeGreaterThan(50000); const mit = d.h.filter((h: any[]) => typeof h[2] === 'number').length; expect(mit).toBeGreaterThan(9000); for (const h of d.h) if (typeof h[2] === 'number') { expect(h[2]).toBeGreaterThan(1100); expect(h[2]).toBeLessThan(2027) } })
test('Das Haus vor einem wird gefunden, im Grünen keines', () => { const h = d.h.find((q: any[]) => q[4] === 'Paula-Hof'); expect(h).toBeTruthy(); const v = H.vor(h[0], h[1] - 9, 0)!; expect(v.name).toBe('Paula-Hof'); expect(v.adr).toBe('Westbahnstraße 26'); expect(H.vor(-9000, 5000, 0)).toBeNull() })
test('Bauzeit liest sich als Satz', () => { expect(bauzeit(1908)).toBe('Erbaut 1908'); expect(bauzeit('1848 -1918')).toBe('Erbaut 1848 bis 1918'); expect(bauzeit('nach 1945')).toBe('Erbaut nach 1945'); expect(bauzeit('Vor 1683')).toBe('Erbaut vor 1683'); expect(bauzeit('')).toBe('') })
