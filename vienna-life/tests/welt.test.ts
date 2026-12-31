import { describe, expect, it } from 'vitest'
import { DINGE, ding, laden, leer, treffer, verbinden, wirkung } from '../src/game/ausruestung'
import { MISSIONEN, gerede, offen } from '../src/story/missionen'
import { JOBS, load, newState, save } from '../src/game/state'
import { CRIMES } from '../src/game/wanted'
import { SITES } from '../src/interior/sites'
import '../src/interior/orte'
describe('Ausrüstung', () => {
  it('Schutz fängt zwei Drittel ab und ist danach verbraucht', () => { const v = leer(); v.n.weste = 1; v.an = true; v.schutz = 20; treffer(v, 30); expect(v.schutz).toBeCloseTo(.2); expect(v.hp).toBeCloseTo(89.8); treffer(v, 500); expect(v.hp).toBe(0) })
  it('Laden nimmt höchstens den Vorrat', () => { const v = leer(); v.zellen = 5; const d = ding('impuls'); expect(laden(v, d)).toBe(5); expect(v.zellen).toBe(0); expect(v.mag.impuls).toBe(5); expect(laden(v, d)).toBe(0) })
  it('Verbandstasche heilt nur Verletzte', () => { const v = leer(); expect(verbinden(v)).toBe(false); v.hp = 30; expect(verbinden(v)).toBe(true); expect(v.hp).toBe(80); expect(verbinden(v)).toBe(false) })
  it('Wirkung nimmt mit der Entfernung ab', () => { for (const d of DINGE.filter(d => d.range > 5)) expect(wirkung(d, d.range)).toBeLessThan(wirkung(d, 1)) })
})
describe('Aufträge', () => {
  it('Kette der Hauptgeschichte ist lückenlos erreichbar', () => { const s = newState('T'); const H = MISSIONEN.filter(m => m.art === 'haupt'); for (const m of H) { expect(offen(s, m)).toBe(true); for (const q of H) if (q !== m && !s.story.done[q.id]) expect(offen(s, q)).toBe(false); s.story.done[m.id] = 'x' } })
  it('Nebenaufträge sind wiederholbar, IDs eindeutig, Orte endlich', () => { const s = newState('T'); expect(new Set(MISSIONEN.map(m => m.id)).size).toBe(MISSIONEN.length); for (const m of MISSIONEN) { expect(m.at().every(Number.isFinite)).toBe(true); if (m.art === 'neben') { s.story.done.m1 = 'x'; s.story.done[m.id] = 'x'; expect(offen(s, m)).toBe(true) } } })
  it('Leute reden über deine Entscheidungen', () => { const s = newState('T'); for (const e of ['zeitung', 'haft', 'geld']) { s.story.done.m6 = 'x'; s.story.wahl.ende = e; expect(gerede(s).length).toBeGreaterThan(0) } })
})
describe('Spielstand und Orte', () => {
  it('alte Spielstände bekommen Inventar und Geschichte', () => { const s: any = newState('Alt'); delete s.inv; delete s.story; save(9, s); const l = load(9)!; expect(l.inv.hp).toBe(100); expect(l.story.done).toEqual({}) })
  it('neue Berufe haben einen Arbeitsort', () => { for (const id of ['polizei', 'feuerwehr', 'rettung', 'heer']) { const j = JOBS.find(q => q.id === id)!; expect(SITES.some(s => s.id === j.site)).toBe(true) } })
  it('neue Vergehen haben Grenzen', () => { for (const k of ['drohen', 'angriff', 'beamte', 'heer'] as const) expect(CRIMES[k].cap).toBeLessThanOrEqual(5) })
})
