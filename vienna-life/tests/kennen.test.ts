import { describe, expect, it } from 'vitest'
import * as K from '../src/game/kennen'
import * as M from '../src/game/liebe'
import * as S from '../src/game/state'
const AV = ['Female_Adult_01', 'Female_Adult_13', 'Male_Adult_05', 'Business_Female_01', 'Male_Adult_20']
const u = (o: Partial<K.Umstand> = {}): K.Umstand => ({ lage: 'idle', laune: .6, regen: 0, h: 15, ruf: 10, stil: 20, ...o })
describe('Kennenlernen unterwegs', () => {
  it('erfindet nur Erwachsene, immer gleich für denselben Schlüssel', () => { for (let i = 0; i < 400; i++) { const av = AV[i % 5], a = K.mensch('k' + i, av), b = K.mensch('k' + i, av); expect(a).toEqual(b); expect(a.alter).toBeGreaterThanOrEqual(22); expect(a.w).toBe(av.includes('Female')); expect(new Set([...a.mag, a.nicht]).size).toBe(4); expect(a.beruf && a.bezirk && a.satz && a.traum).toBeTruthy(); expect(M.GESCHENKE.some(g => g.id === a.gesch)).toBe(true) } })
  it('kennt auch ein Nein', () => { const n = { offen: 0, vergeben: 0, eilig: 0, nein: 0 }; for (let i = 0; i < 1000; i++) n[K.offenheit(K.mensch('p' + i, AV[0]), u({ lage: 'walk', laune: i % 10 / 10 })).art]++; expect(n.vergeben).toBeGreaterThan(120); expect(n.nein).toBeGreaterThan(20); expect(n.eilig).toBeGreaterThan(20); expect(n.offen).toBeGreaterThan(450) })
  it('Geld spielt für die Schwelle keine Rolle', () => { const p = K.mensch('x', AV[0]); expect(K.schwelle.length).toBe(1); expect(K.schwelle(p)).toBeGreaterThan(2) })
  it('speichert Bekanntschaften und findet sie nach dem Laden wieder', () => { const s = S.newState('Test'), p = K.mensch('neu', AV[0]), b = M.kennengelernt(s, p, 25, 'Graben')!; expect(b.sym).toBe(25); const t = JSON.parse(JSON.stringify(s)) as S.State; M.liebe(S.newState('Leer')); expect(M.person(p.id)).toBeUndefined(); M.liebe(t); expect(M.person(p.id).n).toBe(p.n); expect(M.bez(t, p.id)!.erin![0].t).toContain('Graben'); expect(M.verabreden(t, M.bez(t, p.id)!, 'cafe', 12)).toBeNull() })
  it('bleibt beim anderen Geschlecht und respektiert eine Beziehung', () => { const s = S.newState('Test'); expect(M.kennengelernt(s, K.mensch('m', 'Male_Adult_05'), 30, 'x')).toBeNull(); const b = M.kennengelernt(s, K.mensch('f', AV[0]), 30, 'x')!; b.st = 'paar'; expect(M.kennengelernt(s, K.mensch('g', AV[1]), 30, 'x')).toBeNull() })
  it('Erlebnisse zählen pro Ort einmal am Tag', () => { const s = S.newState('Test'), b = M.kennengelernt(s, K.mensch('f', AV[0]), 30, 'x')!; expect(M.erlebt(s, b, 'Hütte', 'Kakao')).toBe(4); expect(M.erlebt(s, b, 'Hütte', 'Suppe')).toBe(0); expect(b.sym).toBe(34) })
})
