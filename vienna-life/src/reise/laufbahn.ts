import * as S from '../game/state'
import { landVon } from '../game/houseid'
import { craft } from '../air/data'
import { byId } from '../vehicles/data'
/** Internationale Laufbahn: langfristige Ziele, die aus dem Besitz im Spielstand folgen */
export interface Ziel { id: string; t: string; s: string; soll: number; geld?: boolean; ist: (s: S.State) => number }
const laender = (s: S.State) => (s.reisen?.war ?? []).filter(w => w !== 'wien').length, heime = (s: S.State) => s.own.length, art = (i: string) => landVon(i)
const autos = (s: S.State) => S.autos(s).filter(c => !c.leih && !c.stolen && !c.fuer), super_ = (s: S.State) => autos(s).filter(c => byId(c.id).price >= 250000).length, jets = (s: S.State) => S.flieger(s).filter(o => craft(o.id).kind === 'jet'), yachten = (s: S.State) => (s.yacht ?? []).filter(y => !y.bis)
export const ZIELE: Ziel[] = [
  { id: 'r1', t: 'Erste Auslandsreise', s: 'Flieg in ein anderes Land', soll: 1, ist: laender }, { id: 'r2', t: 'Weltenbummler', s: 'Besuche zwei Reiseziele', soll: 2, ist: laender }, { id: 'r3', t: 'Vielflieger', s: 'Unternimm zehn Flüge', soll: 10, ist: s => s.reisen?.n ?? 0 }, { id: 'r4', t: 'Einmal um den Erdball', s: 'Sammle 40 000 Flugkilometer', soll: 40000, ist: s => Math.round(s.reisen?.km ?? 0) },
  { id: 'h1', t: 'Zweitwohnsitz', s: 'Besitze zwei Immobilien', soll: 2, ist: heime }, { id: 'h2', t: 'In zwei Ländern daheim', s: 'Immobilien in zwei Ländern', soll: 2, ist: s => new Set(s.own.map(art)).size }, { id: 'h3', t: 'In drei Ländern daheim', s: 'Immobilien in drei Ländern', soll: 3, ist: s => new Set(s.own.map(art)).size }, { id: 'h4', t: 'Sammlung der Residenzen', s: 'Besitze acht Immobilien', soll: 8, ist: heime },
  { id: 'a1', t: 'Supersportwagen', s: 'Ein Auto über 250 000 €', soll: 1, ist: super_ }, { id: 'a2', t: 'Fuhrpark', s: 'Zehn Autos in aller Welt', soll: 10, ist: s => autos(s).length }, { id: 'a3', t: 'Sammlung von Weltrang', s: 'Zwölf Autos über 250 000 €', soll: 12, ist: super_ }, { id: 'a4', t: 'Garagen in zwei Ländern', s: 'Autos in zwei Ländern', soll: 2, ist: s => new Set([s.cars.some(c => !c.leih) ? s.welt ?? 'wien' : '', ...Object.entries(s.fern ?? {}).map(([w, f]) => f.cars.some(c => !c.leih) ? w : '')].filter(Boolean)).size },
  { id: 'f1', t: 'Eigener Jet', s: 'Kauf einen Privatjet', soll: 1, ist: s => jets(s).length }, { id: 'f2', t: 'Langstrecke', s: 'Ein Jet über 60 Millionen Euro', soll: 1, ist: s => jets(s).filter(o => craft(o.id).price > 6e7).length }, { id: 'f3', t: 'Eigene Flotte', s: 'Vier Maschinen', soll: 4, ist: s => S.flieger(s).length },
  { id: 'y1', t: 'Leinen los', s: 'Kauf ein Boot oder eine Yacht', soll: 1, ist: s => yachten(s).length }, { id: 'y2', t: 'Superyacht', s: 'Eine Yacht über 20 Millionen Euro', soll: 1, ist: s => yachten(s).filter(y => (S.WERT.boot[y.id] ?? 0) > 2e7).length },
  { id: 'w1', t: 'Unternehmer:in', s: 'Fünf Firmen oder Zinshäuser', soll: 5, ist: s => s.biz.length + (s.imp?.obj.length ?? 0) }, { id: 'w2', t: 'Milliardär:in', s: 'Gesamtvermögen', soll: 1e9, geld: true, ist: s => S.wealth(s) }, { id: 'w3', t: 'Ganz oben', s: 'Gesamtvermögen', soll: 5e9, geld: true, ist: s => S.wealth(s) }]
export const STUFEN = ['Gast', 'Reisende:r', 'Jetset', 'Weltbürger:in', 'Legende']
export const stufe = (s: S.State) => Math.min(4, Math.floor((s.ziele?.length ?? 0) / 5))
/** Neu erreichte Ziele */
export const pruefe = (s: S.State) => { const N = ZIELE.filter(z => !(s.ziele ?? []).includes(z.id) && z.ist(s) >= z.soll); if (N.length) s.ziele = [...(s.ziele ?? []), ...N.map(z => z.id)]; return N }
