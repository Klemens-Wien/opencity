import { expect, test } from 'vitest'
import * as S from '../src/game/state'
import { byId, sortiment } from '../src/vehicles/data'
import { fensterBei, stufe } from '../src/world/schaden'
import { L } from '../src/world/format'
import { PLACES, SITES } from '../src/interior/sites'
import '../src/interior/orte'
import { VORBAU } from '../src/interior/luxus'
import { WARE, stil, stilName } from '../src/game/luxus'
import P from '../src/game/places.json'
/** Eine 27 m lange Wand entlang +x mit Straßenseite −z, zehn Achsen, zwei Zeilen */
const wand = (art = 0) => [0, 180, 0, 27, 0, 8, 0, -1, 10, 2, L.plain_u, 0, art]
test('Fenster rund um den Einschlag werden gefunden, weit entfernte und die Rückseite nicht', () => {
  const f = fensterBei(wand(), 13.5, 181, 0, 0, -1, 4); expect(f.length).toBeGreaterThan(1); for (const w of f) { expect(Math.abs(w.u)).toBeLessThanOrEqual(4.01); expect(w.w).toBeGreaterThan(.4); expect(w.h).toBeGreaterThan(.4) }
  expect(fensterBei(wand(), 13.5, 181, 0, 0, 1, 4)).toHaveLength(0); expect(fensterBei(wand(), 13.5, 181, 9, 0, -1, 4)).toHaveLength(0); expect(fensterBei(wand(2), 13.5, 181, 0, 0, -1, 4)).toHaveLength(0)
  expect(fensterBei(wand(), 13.5, 181, 0, 0, -1, 8).length).toBeGreaterThan(f.length)
})
test('Je schneller der Aufprall, desto schwerer der Schaden', () => { const s = [3, 6, 12].map(stufe); expect(s).toEqual([1, 2, 3]) })
test('Neue Autohäuser haben ein eigenes Sortiment aus vorhandenen Wagen', () => { for (const k of ['kristall', 'arena']) { const L = sortiment(k as any); expect(L.length, k).toBeGreaterThan(3); for (const m of L) expect(byId(m.id)).toBe(m) } })
test('Alle Vorbauten und Luxusorte stehen auf echten Plätzen', () => { for (const v of VORBAU) expect(PLACES[v.place], v.id).toBeTruthy(); for (const id of ['s_kristall', 's_arena', 'heli1', 'heli2', 's_bau2', 's_bau3', 's_bau4', 'resort', 'couture', 'lederhaus', 'juwel', 'duft', 'schneider', 'grandhotel', 'suite']) { const D = SITES.find(s => s.id === id); expect(D, id).toBeTruthy(); expect((P as any)[D!.place], id).toBeTruthy() } })
test('Ware: eindeutig, bezahlbar mit dem Startkapital, Stil steigt mit jedem Kauf', () => { const A = Object.values(WARE).flatMap(w => w.L); expect(new Set(A.map(w => w.id)).size).toBe(A.length); const s = S.newState('T'); let v = stil(s); const n0 = stilName(v); for (const w of A) { expect(w.p, w.id).toBeGreaterThan(0); expect(w.p, w.id).toBeLessThan(1e7); (s.lux ??= []).push(w.id); const n = stil(s); expect(n, w.id).toBeGreaterThanOrEqual(v); v = n } expect(stilName(v)).not.toBe(n0) })
test('Käufe und Schäden überstehen Speichern und Laden, alte Stände bleiben gültig', () => { S.setStore(S.memory); const s = S.newState('T'); S.save(2, s); expect(S.load(2)).toBeTruthy(); s.lux = ['a']; s.schaden = [{ x: 1, y: 2, z: 3, nx: 1, nz: 0, e: 8, bis: 40, k: 'wand', s: 5 }] as any; S.save(2, s); const r = S.load(2)!; expect(r.lux).toEqual(['a']); expect(r.schaden).toEqual(s.schaden) })
