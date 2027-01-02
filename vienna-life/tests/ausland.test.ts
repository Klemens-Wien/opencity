import { describe, expect, it } from 'vitest'
import * as S from '../src/game/state'
import * as I from '../src/game/imperium'
const neu = () => { const s = S.newState('T'); s.bank = 1e10; return s }
describe('Häuser im Ausland', () => {
  it('bietet jeden Tag in allen Auslandsorten Häuser an und behält gültige Angebote', () => {
    const s = neu(); expect(I.fernmarkt(s)).toBe(true); expect(I.fernmarkt(s)).toBe(false); const F = I.imp(s).fern!; for (const w of Object.keys(I.LAENDER)) { const L = F.filter(m => m.q.welt === w); expect(L.length).toBe(8); expect(new Set(L.map(m => m.id)).size).toBe(8) }
    s.day++; I.fernmarkt(s); expect(Object.keys(I.LAENDER).length).toBe(11); expect(I.imp(s).fern!.length).toBe(88)
  })
  it('kauft, vermietet und verkauft ein Haus in Monaco von Wien aus', () => {
    const s = neu(); I.fernmarkt(s); const m = I.imp(s).fern!.find(q => q.q.welt === 'riviera')!, o = I.kaufe(s, m, m.f); expect(typeof o).toBe('object'); if (typeof o === 'string') return
    expect(o.welt).toBe('riviera'); expect(I.landO(o)).toBe('riviera'); expect(I.imp(s).fern!.some(q => q.id === m.id)).toBe(false); o.verm = o.einh; expect(I.netto(o)).toBeGreaterThan(0); for (let i = 0; i < 20; i++) { s.day++; const r = I.impNacht(s); for (const [, a] of r.lines) expect(Number.isFinite(a)).toBe(true) } expect(o.verm).toBeGreaterThan(0); expect(I.verkaufe(s, o.id)).toBeNull(); expect(I.imp(s).obj.length).toBe(0)
  })
  it('hat in guten Lagen stimmige Preise', () => { expect(I.qm(0, 0, 'riviera')).toBeGreaterThan(40000); expect(I.qm(-13000, 4600, 'riviera')).toBeLessThan(16000); expect(I.qm(0, 0, 'engadin')).toBeGreaterThan(I.qm(6000, 0, 'engadin')); expect(I.lage(-13700, 9400, 'dubai')).toBe('Palm Jumeirah'); expect(I.lage(0, 0)).toBe('Innere Stadt') })
  it('rechnet die eigene Villa im Ausland nach ihrem Kaufpreis', () => {
    const s = neu(); expect(S.buyProp(s, 'rv_villa')).toBeNull(); const P = S.prop('rv_villa'); expect(I.wohnungVermieten(s, 'rv_villa', { adr: 'Cap Ferrat', name: 'Villa', x: -7000, z: 6000 })).toBeNull(); const o = I.imp(s).obj[0]; expect(I.landO(o)).toBe('riviera'); expect(I.wert(o) / P.price).toBeGreaterThan(.95); expect(I.wert(o) / P.price).toBeLessThan(1.05); o.verm = 1; expect(I.netto(o)).toBeGreaterThan(0)
  })
  it('lässt Häuser in Wien unverändert', () => { const q = { x: 300, z: 200, adr: 'Testgasse 3', name: '', zeit: 1898, stock: 5 }, o = I.schaetze(q); expect(o.welt).toBeUndefined(); expect(o.id).toBe('g300_200'); expect(I.qmO(o)).toBe(I.qm(300, 200)) })
})
