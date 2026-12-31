import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import * as S from '../src/game/state'
import { BEUTE, beute, ertrag } from '../src/game/raub'
import { bewerber } from '../src/game/personal'
import { FUEHRUNG, GERICHTE, REGELN } from '../src/game/berufe'
import { richtung } from '../src/game/ansprache'
import { CRIMES } from '../src/game/wanted'
import { SITES, siteDef } from '../src/interior/sites'
const neu = (o: Partial<S.State> = {}) => Object.assign(S.newState('Test'), o)
describe('Startgeld', () => {
  afterEach(() => { S.besitz.on = false })
  it('gibt Gästen zweihundertfünfzig Millionen, auch in alten Spielständen, aber nur einmal', () => { const s = neu(); S.fund(s); expect(S.money(s)).toBe(250_000_000); expect(s.chef).toBeUndefined(); const t = neu({ cash: 0, bank: 3e6 }); expect(S.fund(t)).toBe(247e6); t.bank = 3e7; expect(S.fund(t)).toBe(0); t.bank = 5e6; S.fund(t); expect(S.money(t)).toBe(250_000_000) })
  it('gibt der Besitzerin oder dem Besitzer einmalig fünfhundert Millionen', () => { S.besitz.on = true; const s = neu({ bank: 9e7, chef: true }); S.fund(s); expect(S.money(s)).toBe(500_000_000); s.bank = 6e7; expect(S.fund(s)).toBe(0); s.bank = 1e6; s.cash = 0; S.fund(s); expect(S.money(s)).toBe(500_000_000) })
  it('nimmt niemandem etwas weg, der schon mehr hat', () => { S.besitz.on = true; const s = neu({ bank: 5e8 }); expect(S.fund(s)).toBe(0); expect(s.bank).toBe(5e8) })
  it('verrät im Quelltext nur die Prüfsumme des Codes', () => { const t = readFileSync('src/game/besitz.ts', 'utf8'); expect(t).toMatch(/SUMME = '[0-9a-f]{64}'/); expect(t).not.toMatch(/WIEN-[A-Z0-9]{4}-/); expect(readFileSync('index.html', 'utf8')).not.toContain('vl-besitz') })
})
describe('Hauspersonal', () => {
  it('stellt ein, zahlt Löhne und wirkt über Nacht', () => { const s = neu({ bank: 1e6, own: ['villa1'], food: .2, energy: .5 }); for (const d of S.PERSONAL) expect(S.einstellen(s, { ...bewerber(d.id, 3)[0] })).toBeNull(); expect(S.einstellen(s, bewerber('koch', 3)[1])).toBeTruthy(); const L = S.nextDay(s); expect(L.lines.find(l => l[0] === 'Löhne Hauspersonal')?.[1]).toBe(-S.persLohn(s)); expect(s.food).toBeGreaterThan(.7); expect(s.inv.schutz).toBe(100); S.entlassen(s, 'koch'); expect(S.pers(s, 'koch')).toBeUndefined(); expect(s.pers).toHaveLength(6) })
  it('senkt mit Gartenpflege die Betriebskosten', () => { const k = (g: boolean) => { const s = neu({ bank: 1e6, own: ['villa1'] }); if (g) S.einstellen(s, bewerber('garten', 1)[0]); return S.nextDay(s).lines.find(l => /Betriebskosten/.test(l[0]))![1] }; expect(k(true)).toBeGreaterThan(k(false)) })
  it('bietet täglich drei verschiedene, erwachsene Bewerbungen', () => { for (const d of S.PERSONAL) for (let t = 1; t < 20; t++) { const B = bewerber(d.id, t); expect(B).toHaveLength(3); expect(new Set(B.map(b => b.n)).size).toBe(3); expect(B).toEqual(bewerber(d.id, t)); for (const b of B) { expect(b.av).not.toMatch(/Child/); expect(b.lohn).toBeGreaterThan(50) } } })
  it('übersteht Speichern und Laden', () => { const s = neu({ bank: 1e6 }); S.einstellen(s, bewerber('butler', 1)[0]); s.raub = { bank: 1 }; expect(JSON.parse(JSON.stringify(s)).pers[0].id).toBe('butler') })
})
describe('Überfälle', () => {
  it('lassen Spital, Polizei, Kirchen und Wohnungen in Ruhe', () => { for (const id of ['spital', 'polizei', 'lm_steph', 'kaserne', 'feuerwache', 'penthouse', 'villa1', 'hbf']) if (siteDef(id)) expect(beute(siteDef(id)), id).toBeNull() })
  it('gehen in Banken, Autohäusern und Geschäften', () => { for (const id of ['bank', 'bank2', 'bank3', 's_premium', 's_nero', 's_markt', 'juwel', 'boutique', 'supermarkt', 'casino', 'tank1']) expect(beute(siteDef(id)), id).toBeTruthy(); expect(SITES.filter(D => beute(D)).length).toBeGreaterThan(20) })
  it('bringen mit der Zeit mehr, aber nie mehr als das Höchste', () => { for (const b of Object.values(BEUTE)) { expect(CRIMES[b.tat]).toBeTruthy(); let v = -1; for (let t = 0; t <= b.sek; t++) { const e = ertrag(b, t, 1); expect(e).toBeGreaterThanOrEqual(v); v = e } expect(ertrag(b, 0, 1)).toBe(0); expect(v).toBeLessThanOrEqual(b.max * 1.11) } })
})
describe('Berufe und Gespräche', () => {
  it('hat einundzwanzig Berufe mit gültigem Arbeitsort', () => { expect(S.JOBS).toHaveLength(21); expect(new Set(S.JOBS.map(j => j.id)).size).toBe(21); for (const j of S.JOBS) { expect(j.ranks).toHaveLength(5); if (!j.at && !['taxi', 'unternehmer'].includes(j.id)) expect(siteDef(j.site), j.id).toBeTruthy() } })
  it('stellt lösbare Aufgaben', () => { for (const g of GERICHTE) expect(new Set(g.z).size).toBe(4); for (const [, O, r] of Object.values(FUEHRUNG)) expect(O[r]).toBeTruthy(); const G = { n: 'x', alter: 30, kleid: 'Festlich', liste: true, av: '' }; for (const r of REGELN) expect(r.ok(G)).toBe(true) })
  it('kennt die Himmelsrichtungen', () => { expect(richtung(10, 0)).toBe('Osten'); expect(richtung(0, -10)).toBe('Norden'); expect(richtung(-10, 10)).toBe('Südwesten'); expect(richtung(-10, -.1)).toBe('Westen') })
  it('berechnet den Taxipreis nach Strecke', () => { expect(S.taxiPreis(0)).toBe(4); expect(S.taxiPreis(10000)).toBe(28) })
})
