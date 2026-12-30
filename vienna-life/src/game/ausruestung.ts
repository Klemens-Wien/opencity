import * as THREE from 'three'
import { std } from '../render/materials'
/** Ausrüstung: frei erfundene Spielgegenstände der ebenfalls erfundenen Marke „Falkner“. Wirkung ist ein abstrakter Wert, keine Nachbildung. */
export interface Ding { id: string; name: string; art: 'hand' | 'kurz' | 'lang' | 'hilfe' | 'schutz'; price: number; text: string; /** Wirkung, Sekunden zwischen zwei Auslösungen, Reichweite, Streuung in rad, Ladungen */ dmg: number; cd: number; range: number; spread: number; mag: number; auto?: boolean; n?: number; heer?: boolean }
const D = (id: string, name: string, art: Ding['art'], price: number, text: string, o: Partial<Ding> = {}): Ding => ({ id, name, art, price, text, dmg: 0, cd: .5, range: 0, spread: 0, mag: 0, ...o })
export const DINGE: Ding[] = [
  D('stab', 'Falkner Stab', 'hand', 90, 'Leichter Schlagstab für kurze Distanz.', { dmg: 34, cd: .62, range: 2.1 }),
  D('impuls', 'Falkner P1 Impuls', 'kurz', 1450, 'Handliches Impulsgerät, genau und leise.', { dmg: 26, cd: .3, range: 55, spread: .012, mag: 14 }),
  D('kompakt', 'Falkner K4 Kompakt', 'lang', 4200, 'Schnelle Folge, streut auf Entfernung.', { dmg: 15, cd: .095, range: 45, spread: .034, mag: 32, auto: true }),
  D('breit', 'Falkner B8 Breitband', 'lang', 5200, 'Breiter Impuls, stark aus der Nähe.', { dmg: 12, cd: .85, range: 22, spread: .075, mag: 6, n: 7 }),
  D('horizont', 'Falkner H7 Horizont', 'lang', 11800, 'Standardausrüstung des Heeres im Spiel. Nur mit Dienstgrad im Bundesheer erhältlich.', { dmg: 27, cd: .125, range: 95, spread: .015, mag: 30, auto: true, heer: true }),
  D('fern', 'Falkner F1 Fernblick', 'lang', 16500, 'Für große Entfernung, mit Zoom. Nur mit Dienstgrad im Bundesheer erhältlich.', { dmg: 88, cd: 1.4, range: 220, spread: .002, mag: 5, heer: true }),
  D('ladung', 'Energiezelle', 'hilfe', 60, 'Füllt alle Geräte wieder auf (60 Ladungen).'),
  D('verband', 'Verbandstasche', 'hilfe', 45, 'Stellt 50 Punkte Gesundheit her. Auch für Erste Hilfe an anderen.'),
  D('loescher', 'Feuerlöscher', 'hilfe', 70, 'Hilft bei kleinen Bränden in der Stadt.'),
  D('weste', 'Schutzweste', 'schutz', 900, 'Fängt bis zu 100 Punkte ab, danach ist sie verbraucht.')
]
export const ding = (id: string) => DINGE.find(d => d.id === id)!
export interface Inventar { /** Stückzahl je Gegenstand */ n: Record<string, number>; /** Vorrat an Ladungen und eingelegte Ladungen */ zellen: number; mag: Record<string, number>; hand: string | null; hp: number; schutz: number }
export const leer = (): Inventar => ({ n: { verband: 1 }, zellen: 40, mag: {}, hand: null, hp: 100, schutz: 0 })
export const geraete = (v: Inventar) => DINGE.filter(d => (d.art === 'hand' || d.art === 'kurz' || d.art === 'lang') && v.n[d.id])
/** Abstrakter Treffer: Entfernung mindert, Schutz fängt zwei Drittel ab */
export const wirkung = (d: Ding, dist: number) => d.dmg * (d.art === 'hand' ? 1 : Math.max(.35, 1 - Math.max(0, dist / d.range - .4)))
export function treffer(v: Inventar, a: number) { const s = Math.min(v.schutz, a * .66); v.schutz -= s; v.hp = Math.max(0, v.hp - (a - s)); return v.hp }
/** Nachladen: füllt aus dem Vorrat, liefert Zahl der neuen Ladungen */
export function laden(v: Inventar, d: Ding) { const k = Math.min(d.mag - (v.mag[d.id] ?? 0), v.zellen); v.mag[d.id] = (v.mag[d.id] ?? 0) + k; v.zellen -= k; return k }
export function verbinden(v: Inventar) { if (!v.n.verband || v.hp >= 100) return false; v.n.verband--; v.hp = Math.min(100, v.hp + 50); return true }
/** 3D-Modelle in Handlage: Griff im Ursprung, Vorderseite +Z */
export function modell(id: string): THREE.Group {
  const G = new THREE.Group(), dk = std({ color: 0x1b1e22, roughness: .5, metalness: .35 }), md = std({ color: 0x3b4148, roughness: .42, metalness: .5 }), ol = std({ color: 0x4a5238, roughness: .7 }), gl = new THREE.MeshBasicMaterial({ color: 0x4fd6ff }), or = std({ color: 0xd9782a, roughness: .5 })
  const b = (x: number, y: number, z: number, m: THREE.Material, px: number, py: number, pz: number, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m); o.position.set(px, py, pz); o.rotation.x = rx; G.add(o); return o }, c = (r0: number, r1: number, l: number, m: THREE.Material, py: number, pz: number) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 16), m); o.rotation.x = Math.PI / 2; o.position.set(0, py, pz); G.add(o); return o }
  let nose = .3
  if (id === 'stab') { c(.014, .016, .46, dk, 0, .2); c(.02, .02, .15, md, 0, -.02); c(.0165, .0165, .02, gl, 0, .4); nose = .44 }
  else if (id === 'impuls') { b(.03, .105, .044, dk, 0, -.03, -.005, .22); b(.034, .046, .19, md, 0, .046, .055); b(.022, .02, .16, dk, 0, .017, .07); b(.036, .008, .11, gl, 0, .046, .06); c(.012, .015, .03, dk, .046, .16); nose = .18 }
  else if (id === 'loescher') { const o = new THREE.Mesh(new THREE.CapsuleGeometry(.075, .3, 6, 18), std({ color: 0xc01418, roughness: .35 })); o.position.set(0, -.2, .05); G.add(o); b(.03, .05, .14, dk, 0, .02, .04); c(.012, .02, .16, dk, 0, .2) }
  else {
    const m = id === 'horizont' ? ol : id === 'fern' ? ol : md, L = ({ kompakt: .3, breit: .5, horizont: .46, fern: .78 } as Record<string, number>)[id]; b(.03, .11, .045, dk, 0, -.035, 0, .25); b(.05, .075, .3, m, 0, .05, .06); b(.042, .05, id === 'kompakt' ? .14 : .2, m, 0, .035, id === 'kompakt' ? -.15 : -.19); b(.038, .11, .035, dk, 0, .015, id === 'kompakt' ? -.225 : -.29); b(.046, .055, L * .5, dk, 0, .045, .2 + L * .25); c(.013, .013, L, dk, .055, .2 + L / 2); c(.021, .021, .06, md, .055, .2 + L); b(.053, .007, .16, id === 'breit' ? or : gl, 0, .062, .08)
    if (id !== 'breit') b(.026, .13, .05, dk, 0, -.035, .12, -.14); else for (const z of [.3, .4, .5]) b(.056, .012, .05, md, 0, .02, z); b(.02, .03, .09, dk, 0, .1, .04); if (id === 'fern') { c(.026, .026, .2, dk, .135, .05); c(.032, .026, .05, dk, .135, .17); const g = new THREE.Mesh(new THREE.CircleGeometry(.028, 18), gl); g.position.set(0, .135, .197); G.add(g) } nose = .24 + L
  }
  G.userData.nose = nose; return G
}
