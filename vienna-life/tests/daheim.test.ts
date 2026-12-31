import { expect, test } from 'vitest'
import { leinwand } from './leinwand'
import { makeSite, siteDef } from '../src/interior/sites'
import '../src/interior/heime'
import * as S from '../src/game/state'
import * as M from '../src/game/liebe'
import { heime, sofa, stelle, zeigbar } from '../src/game/daheim'
leinwand()
test('Jedes Zuhause eignet sich für einen Abend zu zweit', () => { for (const p of S.PROPS) { const D = siteDef(p.id); expect(D, p.id).toBeTruthy(); const s = makeSite(D), m = s.marks.in, E = stelle(s, m.x + Math.sin(m.yaw) * 1.3, m.z + Math.cos(m.yaw) * 1.3, m.y ?? 0) ?? stelle(s, m.x, m.z, m.y ?? 0); expect(E, p.id + ' Eingang').toBeTruthy(); const C = sofa(s)!; expect(C, p.id + ' Sofa').toBeTruthy(); const d = Math.hypot(C.A[0] - C.B[0], C.A[1] - C.B[1]); expect(d).toBeGreaterThan(.6); expect(d).toBeLessThan(1.5); const u = s.uses.find(q => q.act === 'eat' && q.y < 2); expect(u, p.id + ' Küche').toBeTruthy(); const R = zeigbar(s); expect(R.length, p.id).toBeGreaterThan(1); for (const r of R) expect(M.RAUM[r.name], r.name).toBeTruthy(); expect(R.filter(r => stelle(s, r.x, r.z, r.y, 1.05)).length, p.id + ' Räume').toBeGreaterThan(R.length * .7) } })
test('Das Hauptzuhause steht zuerst, fremde Häuser fehlen', () => { const s = S.newState('T'); expect(heime(s)).toEqual([s.home]); s.own = ['graben', 'villa1']; s.home = 'villa1'; s.rented = null; expect(heime(s)).toEqual(['villa1', 'graben']) })
